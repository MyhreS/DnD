import {tabKinds,tabKind,icons,icon,meta} from "../lib/chapters";
import { ChapterTools } from "./ChapterTools";
import { useShelf } from "../../reference/model";
import { formatted } from "../lib/format";
import { JournalReader } from "./JournalReader";
import "../reader.css";
import { BoardButton } from "../../board/Board";
import { useRef, useState, type ClipboardEvent } from "react";
import { kinds, limits, validEntry, type EntryKind, type JournalEntry } from "../lib/entries";
import type { Journal } from "../store/journal";
import { Mark } from "./JournalArt";
import { RealmSelect } from "@/components/RealmSelect";

interface EditorProps {
  start:(kind:EntryKind,parent?:string)=>void;
  notesOnly?: boolean;
  entry: JournalEntry;
  journal: Journal;
  draft: boolean;
  conflict: boolean;
  preview: boolean;
  busy: "save" | "delete" | "import" | null;
  onRemove: () => void;
  onPrepare?: (id: string) => void;
  saved: boolean;
  audience: string;
  onPresent: (text: string) => void;
}

// Keep the preference usable even when the browser blocks local storage.
const modes = new WeakMap<Journal, Map<string, boolean>>();

export function JournalEditor({
  start, notesOnly, entry, journal, draft, conflict, preview, busy, onRemove, audience, onPresent, saved, onPrepare,
}: EditorProps) {
  const { scope } = useShelf();
  const modeKey = "cs.journal.mode." + JSON.stringify([scope.uid, scope.worldId, preview, entry.id]);
  const [read, displayRead] = useState(() => {
    const remembered = modes.get(journal)?.get(entry.id);
    if (remembered !== undefined) return remembered;
    try {
      const mode = localStorage.getItem(modeKey);
      if (mode === "read" || mode === "edit") return mode === "read";
    } catch { /* Storage is optional. */ }
    return !draft && formatted(entry.notes);
  });
  function setRead(next: boolean) {
    displayRead(next);
    const cache = modes.get(journal) ?? new Map<string, boolean>();
    cache.set(entry.id, next);
    modes.set(journal, cache);
    try {
      localStorage.setItem(modeKey, next ? "read" : "edit");
    } catch { /* The in-memory choice survives tab switches. */ }
  }
  const [publicPage, setPublicPage] = useState(false);
  const notes = useRef<HTMLTextAreaElement>(null);
  const [pasteLimit, setPasteLimit] = useState<"notes" | "handout" | null>(null);
  const [paste, setPaste] = useState<{
    before: string; after: string; start: number; end: number; scrollTop: number;
  }>();
  const allowed = validEntry(entry);
  const [size,setSize]=useState(17);
  const [focus,expand]=useState(false);
  const [custom,customize]=useState(false);
  const [speaker,nameSpeaker]=useState("");
  const kindChoices:EntryKind[]=notesOnly?["note"]:[...tabKinds];
  function format(tag:string,block=false) {
    const area=notes.current;
    if (!area || busy) return;
    const a=area.selectionStart,b=area.selectionEnd;
    const left=block?prose.lastIndexOf("\n",a-1)+1:a;
    const end=prose.indexOf("\n",Math.max(a,b-1));
    const right=block?(end<0?prose.length:end):b;
    const part=prose.slice(left,right);
    const next=block?part.split("\n").map(l=>{
      if(!l.trim() && part.length)return l;
      const plain=l.replace(/^(?:(?:Read aloud|Scene|Dialogue|Option|GM note|GM|Lore note|Handout|P-option|(?:NPC speak|NPC answer|NPC knows) [^:]+):\s*|#{1,4}\s+)/i,"");
      return tag?(tag==="##"?"## ":tag+": ")+plain:plain;
    }).join("\n"):part.split("\n").map(x=>{
      if(!x.trim()&&part.length)return x;
      const before=tag==="**"?tag:"["+tag+"]",after=tag==="**"?tag:"[/"+tag+"]";
      if(!tag)return x.replace(/\[\/?(?:mark|red|gold|blue|green|purple|large|small)\]|\*\*/g,"");
      return before+(x||"Text")+after;
    }).join("\n");
    if(prose.length+next.length-part.length>capacity){setPasteLimit("notes");return;}
    setPaste(undefined);setPasteLimit(null);
    journal.edit(entry,{notes:prose.slice(0,left)+next+prose.slice(right)+suffix});
    const offset=part||block||!tag?0:next.indexOf("Text");
    area.focus();
    requestAnimationFrame(()=>area.setSelectionRange(left+offset,left+(offset?offset+4:next.length)));
  }
  const raw=entry.notes;
  const suffix=raw.match(/(?:\n\n|^)(?:@(?:material|parent|icon|rank) [^\n]+\n?)+$/)?.[0]??"";
  const prose=raw.slice(0,raw.length-suffix.length);
  const capacity=limits.notes-suffix.length;
  const canSave = draft && allowed && !busy;
  const status = busy === "save" ? "Saving…" : busy === "delete" ? "Deleting…" : busy === "import" ? "Importing…"
    : !entry.title.trim() ? "Add a title" : !allowed ? "Check the text" : conflict ? "Original changed"
    : draft ? "Unsaved" : preview ? "Saved in preview" : "Saved";

  function jump(end: boolean) {
    const field = notes.current;
    if (!field) return;
    const offset = end ? field.value.length : 0;
    field.focus({ preventScroll: true });
    field.setSelectionRange(offset, offset);
    field.scrollTop = end ? field.scrollHeight : 0;
  }

  function pasteText(event: ClipboardEvent<HTMLTextAreaElement>, field: "notes" | "handout") {
    const area = event.currentTarget;
    if (area.readOnly) return;
    const text = event.clipboardData.getData("text/plain").replace(/\r\n?/g, "\n");
    const { selectionStart: start, selectionEnd: end, scrollTop, value: before } = area;
    if (before.length + text.length - (end - start) > (field==="notes"?capacity:limits[field])) {
      event.preventDefault(); // Never silently truncate a plan or a public handout.
      setPasteLimit(field);
      return;
    }
    setPasteLimit(null);
    // A browser can spend seconds inserting thousands of lines one by one.
    // Replace one range instead and keep a single undo step for this paste.
    if (field === "notes" && text.length >= 16_000) {
      event.preventDefault();
      area.setRangeText(text, start, end, "end");
      if (end === before.length) area.scrollTop = area.scrollHeight;
      setPaste({ before, after: area.value, start, end, scrollTop });
      journal.edit(entry, { notes: area.value+suffix });
    }
  }

  const canUndo = paste && paste.after === prose && !busy;
  function undoPaste() {
    if (!paste || !canUndo || !notes.current) return;
    const area = notes.current;
    journal.edit(entry, { notes: paste.before+suffix });
    area.focus({ preventScroll: true });
    area.setRangeText(paste.before, 0, area.value.length);
    area.setSelectionRange(paste.start, paste.end);
    area.scrollTop = paste.scrollTop;
    setPaste(undefined);
    setPasteLimit(null);
  }

  return (
    <article className="cj-editor" data-focus={focus} aria-label="Journal entry" onKeyDown={event => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "s") {
        event.preventDefault();
        if (canSave) void journal.save(entry.id);
      }
    }}>
      <button type="button" className="cj-link cj-back" disabled={!!busy} onClick={() => journal.open(null)}>
        <Mark name="back" /> All entries
      </button>
      <header className="cj-heading">
        <input className="cj-title" autoComplete="off" aria-label="Entry title" placeholder="Entry title"
          autoFocus={draft && !entry.title} maxLength={limits.title} required value={entry.title}
          readOnly={!!busy} onChange={e => journal.edit(entry, { title: e.currentTarget.value })} />
        <BoardButton tile={{journal:true,id:"journal:"+entry.id,title:entry.title || "Journal",
          text:[entry.notes,entry.handout && "Handout\n"+entry.handout].filter(Boolean).join("\n\n") || "No notes yet."}}/>
        <button type="button" className="cj-link cj-pin" disabled={!!busy}
          onClick={() => journal.pin(entry)} aria-pressed={entry.pinned}>
          <Mark name="pin" /> {entry.pinned ? "Unpin" : "Pin"}
        </button>
      </header>
      <div className="cj-meta">
        {!notesOnly && <div className="cj-create">
          <button type="button" disabled={!!busy} onClick={()=>start("scene")}>+ Tab</button>
          <button type="button" disabled={!!busy||draft} title={draft?"Save this tab first":"Create under this tab"} onClick={()=>start("scene",entry.id)}>+ Subtab</button>
        </div>}
        {!notesOnly&&<select className="folio-icon" data-type={tabKind(entry)} aria-label="Tab icon" disabled={!!busy} value={icon(entry)} onChange={e=>journal.edit(entry,{notes:meta(raw,"icon",e.target.value)})}>{icons.map(x=><option key={x}>{x}</option>)}</select>}
        <label className="cj-type">
          <Mark name={entry.kind} />
          <span>Type</span>
          <RealmSelect aria-label="Entry type" value={tabKind(entry)} disabled={!!busy}
            onChange={e => {
              const kind = kindChoices.find(choice => choice === e.currentTarget.value);
              if (kind) journal.edit(entry, { kind });
            }}>
            {kindChoices.map(kind => <option key={kind} value={kind}>{kinds[kind].name}</option>)}
          </RealmSelect>
        </label>
      </div>
      {!notesOnly && !publicPage && <ChapterTools key={entry.id} entry={entry}
        change={busy ? undefined : notes=>journal.edit(entry,{notes})}/>}
      <div className="cj-sheet">
        <div className="cj-tabs" role="group" aria-label="Entry pages">
          <button type="button" aria-label={focus?"Exit focus":"Focus on text"} aria-pressed={focus} onClick={()=>expand(!focus)}>{focus?"↙":"⛶"}</button>
          <button type="button" aria-pressed={!publicPage && !read} onClick={() => {setPublicPage(false);setRead(false);}}>
            <Mark name="lock" /> {read ? "Edit notes" : "Private notes"}
          </button>
          <button type="button" aria-pressed={!publicPage && read}
            onClick={()=>{setPublicPage(false);setRead(true);}}>Read</button>
          {!notesOnly && <button type="button" aria-pressed={publicPage} onClick={() => setPublicPage(true)}>
            <Mark name="handout" /> Player handout
            {entry.handout.trim() && <span className="cj-dot" aria-label="Has text" role="img" />}
          </button>}
        </div>
        {read && !publicPage && <JournalReader notes={entry.notes}/>}
        <div className="cj-writing" hidden={publicPage || read}>
          <div className="jr-format" role="toolbar" aria-label="Format private text">
            <select aria-label="Paragraph style" value="" onChange={e=>{
              let tag=e.target.value;
              if(tag.startsWith("NPC ")){
                const who=window.prompt("Who is speaking or knows this?",speaker)?.replace(/[:\r\n]/g," ").trim();
                if(!who)return;
                nameSpeaker(who);tag+=" "+who;
              }
              format(tag==="plain"?"":tag,true)
            }}>
              <option value="" disabled>Paragraph…</option><option value="plain">Plain text</option><option value="##">Heading</option>
              {["Read aloud","GM note","Lore note","Handout"].map(t=><option key={t}>{t}</option>)}
              <option value="NPC speak">Read aloud · NPC speech</option>
              <optgroup label="Dialogue tree"><option value="P-option">P-option · player question</option><option value="NPC answer">NPC answer</option><option value="NPC knows">NPC knowledge</option></optgroup>
            </select>
            <button type="button" onClick={()=>format("Read aloud",true)}>Read aloud</button>
            <button type="button" onClick={()=>format("GM note",true)}>GM note</button>
            <button type="button" aria-expanded={custom} onClick={()=>customize(!custom)}>Custom ▾</button>
            {custom&&<><button type="button" aria-label="Bold" onClick={()=>format("**")}><b>B</b></button>
            <button type="button" onClick={()=>format("mark")}>Highlight</button>
            <select aria-label="Text colour" value="" onChange={e=>format(e.target.value)}>
              <option value="" disabled>Colour…</option>
              {["red","gold","green","blue","purple"].map(c=><option key={c} value={c}>{c}</option>)}
            </select>
            <button type="button" onClick={()=>format("small")}>Small</button>
            <button type="button" onClick={()=>format("large")}>Large</button>
            <button type="button" onClick={()=>format("")}>Clear style</button>
            <select aria-label="Editor font size" value={size} onChange={e=>setSize(Number(e.target.value))}>
              {[14,16,17,18,20,22,24,28,32].map(n=><option key={n} value={n}>{n} px</option>)}
            </select></>}
          </div>
          <textarea ref={notes} style={{fontSize:size}} aria-label="Private notes" placeholder={notesOnly ? kinds[entry.kind].prompt : "# Chapter\n## Scene\nRead aloud: …\nNPC speak Name: …\nLore note: …\nHandout: …\nGM note: …"}
            maxLength={capacity} value={prose} readOnly={!!busy} autoComplete="off"
            onPaste={e => pasteText(e, "notes")}
            onKeyDown={e => {
              if (canUndo && (e.ctrlKey || e.metaKey) && !e.shiftKey && e.key.toLowerCase() === "z") {
                e.preventDefault();
                undoPaste();
              }
            }}
            onChange={e => {
              // setRangeText also sends a change event on blur, before the
              // Undo button receives its click.
              if (e.currentTarget.value === prose) return;
              setPaste(undefined);
              setPasteLimit(null);
              journal.edit(entry, { notes: e.currentTarget.value+suffix });
            }} />
          <div className="cj-margin">
            {pasteLimit === "notes" ? <small role="alert">Paste too long. Split it into shorter notes.</small>
              : canUndo ? <button className="cj-link" type="button" onClick={undoPaste}>Undo paste</button>
              : <small>GM only · {entry.notes.length.toLocaleString()} / {limits.notes.toLocaleString()}</small>}
            {!!entry.notes && (
              <div>
                <button type="button" className="cj-link" aria-label="Beginning of notes" onClick={() => jump(false)}>↑ Start</button>
                <button type="button" className="cj-link" aria-label="End of notes" onClick={() => jump(true)}>↓ End</button>
              </div>
            )}
          </div>
        </div>
        <div className="cj-writing cj-handout" hidden={!publicPage}>
          <textarea aria-label="Player handout" placeholder="Write only what the players should see."
            maxLength={limits.handout} value={entry.handout} readOnly={!!busy} autoComplete="off"
            onPaste={e => pasteText(e, "handout")}
            onChange={e => {
              setPasteLimit(null);
              journal.edit(entry, { handout: e.currentTarget.value });
            }} />
          <div className="cj-margin">
            {pasteLimit === "handout" ? <small role="alert">Paste too long. Handouts hold 2,000 characters.</small>
              : <small>Only this text · {audience} <span>{entry.handout.length} / {limits.handout}</span>
                </small>}
            <div className="cj-present">
              <button type="button" className="cj-link" disabled={!!busy || !entry.handout.trim()}
                aria-description={audience}
                onClick={() => onPresent(entry.handout)}>
                <Mark name="screen" /> Present handout
              </button>
            </div>
          </div>
        </div>
      </div>
      <footer className="cj-editor-actions">
        <button type="button" className="cj-link cj-remove" disabled={!!busy} onClick={onRemove}>
          {draft ? "Discard" : "Delete"}
        </button>
        <span role="status">{status}</span>
        {(onPrepare || saved) && !draft && <button type="button" className="cj-link cj-session-save" disabled={!!busy || saved}
          onClick={() => onPrepare?.(entry.id)}>{saved ? "Saved to session" : "Save to session"}</button>}
        <button type="button" className="btn btn-primary" aria-keyshortcuts="Control+S Meta+S"
          disabled={!canSave} onClick={() => void journal.save(entry.id)}>
          {conflict ? "Save copy" : "Save"}
        </button>
      </footer>
    </article>
  );
}
