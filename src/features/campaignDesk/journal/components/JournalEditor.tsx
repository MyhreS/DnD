import { ChapterTools } from "./ChapterTools";
import { formatted } from "../lib/format";
import { JournalReader } from "./JournalReader";
import "../reader.css";
import { BoardButton } from "../../board/Board";
import { useRef, useState, type ClipboardEvent } from "react";
import { kindChoices, kinds, limits, validEntry, type JournalEntry } from "../lib/entries";
import type { Journal } from "../store/journal";
import { Mark } from "./JournalArt";
import { RealmSelect } from "@/components/RealmSelect";

interface EditorProps {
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

export function JournalEditor({
  notesOnly, entry, journal, draft, conflict, preview, busy, onRemove, audience, onPresent, saved, onPrepare,
}: EditorProps) {
  const [read, setRead] = useState(() => !draft && formatted(entry.notes));
  const [publicPage, setPublicPage] = useState(false);
  const notes = useRef<HTMLTextAreaElement>(null);
  const [pasteLimit, setPasteLimit] = useState<"notes" | "handout" | null>(null);
  const [paste, setPaste] = useState<{
    before: string; after: string; start: number; end: number; scrollTop: number;
  }>();
  const allowed = validEntry(entry);
  const raw=entry.notes;
  const suffix=raw.match(/(?:\n\n|^)(?:@(?:material|parent) [^\n]+\n?)+$/)?.[0]??"";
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
    <article className="cj-editor" aria-label="Journal entry" onKeyDown={event => {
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
        <label className="cj-type">
          <Mark name={entry.kind} />
          <span>Type</span>
          <RealmSelect aria-label="Entry type" value={entry.kind} disabled={!!busy}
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
          <textarea ref={notes} aria-label="Private notes" placeholder={notesOnly ? kinds[entry.kind].prompt : "# Chapter\n## Scene\nRead aloud: …\nScene: …\nDialogue: …\nOption: …\nGM note: …"}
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
