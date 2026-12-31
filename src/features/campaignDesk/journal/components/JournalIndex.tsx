import { chapterOrder, moveTab, icon, parentId, tabKind, tabKinds } from "../lib/chapters";
import { useState, type KeyboardEvent } from "react";
import { kinds, matchingEntries, type EntryKind, type JournalEntry } from "../lib/entries";
import { Inkwell, Mark } from "./JournalArt";
import { Sigil } from "./Sigil";

interface StartProps {
  start: (kind: EntryKind,parent?:string) => void;
  onImport: () => void;
  onRecovery: () => void;
  busy: boolean;
}

export function JournalWelcome({ start, onImport, onRecovery, busy }: StartProps) {
  return (
    <div className="cj-welcome">
      <div className="cj-front">
        <Inkwell />
        <h1 className="page-title">Campaign journal</h1>
        <p>Keep your notes private. Use Controls to present a handout.</p>
        <div className="cj-first-actions">
          <button className="cj-link" onClick={onRecovery}>Backup &amp; Recovery</button>
          <button type="button" className="btn btn-primary" disabled={busy} onClick={() => start("note")}>
            <Mark name="plus" /> New entry
          </button>
          <button type="button" className="cj-link" disabled={busy} onClick={onImport}>
            <Mark name="import" /> {busy ? "Importing…" : "Import"}
          </button>
        </div>
      </div>
      <div className="cj-starters">
        <h2>Quick starts</h2>
        {tabKinds.map(kind => (
          <button type="button" className="cj-row" key={kind} disabled={busy} onClick={() => start(kind)}>
            <Mark name={kind} />
            <span><strong>{kinds[kind].name}</strong><small>{kinds[kind].hint}</small></span>
            <Mark name="next" />
          </button>
        ))}
      </div>
    </div>
  );
}

interface IndexProps extends StartProps {
  move:(entry:JournalEntry,notes:string)=>void;
  entries: JournalEntry[];
  active: JournalEntry;
  drafts: ReadonlyMap<string, unknown>;
  query: string;
  setQuery: (value: string) => void;
  foldKey: string;
  open: (id: string) => void;
  onExport: () => void;
  canExport: boolean;
  importing: boolean;
}

const date = new Intl.DateTimeFormat(undefined, { day: "numeric", month: "short" });

export function JournalIndex({
  move, entries, active, drafts, query, setQuery, foldKey, open, start, busy, onImport, onRecovery, onExport, canExport, importing,
}: IndexProps) {
  const notes = active.kind === "note";
  const [fold,setFold]=useState(() => {
    try { return new Set<string>(JSON.parse(localStorage.getItem("cs.fold."+foldKey) ?? "[]")); }
    catch { return new Set<string>(); }
  });
  function collapse(next:Set<string>){
    setFold(next);
    try { localStorage.setItem("cs.fold."+foldKey,JSON.stringify([...next])); } catch { /* Session only */ }
  }
  const [drag,setDrag]=useState("");
  const [hint,show]=useState("");
  const manual=!query&&!busy;
  const parents=new Set(entries.map(e=>parentId(e.notes)).filter(Boolean));
  const {depth}=chapterOrder(entries,true);
  const matches=matchingEntries(entries,query);
  let hidden=Infinity;
  const results=matches.filter(e=>{
    if(query||notes)return true;
    const level=depth.get(e.id)??0;
    if(level>hidden)return false;
    hidden=fold.has(e.id)?level:Infinity;
    return true;
  });
  function navigate(event:KeyboardEvent<HTMLDivElement>){
    if(busy||event.altKey||event.metaKey||event.ctrlKey||event.shiftKey)return;
    const row=event.target as HTMLElement;
    if(!row.matches(".cj-row,.cj-list"))return;
    const index=matches.findIndex(e=>e.id===(row.dataset.entry??active.id));
    const keys:Record<string,number>={ArrowUp:index-1,ArrowDown:index+1,ArrowLeft:index-1,ArrowRight:index+1,Home:0,End:matches.length-1};
    if(!Object.hasOwn(keys,event.key))return;
    event.preventDefault();
    const next=matches[keys[event.key]];
    if(!next)return;
    const list=event.currentTarget;
    (list.querySelector<HTMLElement>('[data-entry="'+CSS.escape(next.id)+'"]')??list).focus();
    open(next.id);
  }
  return (
    <aside className="cj-index" aria-label="Journal index">
      <header>
        <h1>{active.kind==="note"?"Notes":"Journal"}</h1>
        <button type="button" className="btn btn-ghost" disabled={busy} onClick={() => start("note")}>
          <Mark name="plus" /> {active.kind==="note"?"New note":"New tab"}
        </button>
      </header>
      <div className="cj-find">
        <label className="cj-search">
          <Mark name="search" />
          <input type="search" aria-label="Search journal" placeholder="Search entries"
            value={query} autoComplete="off" maxLength={120}
            onChange={event => setQuery(event.currentTarget.value)} />
        </label>
        {!notes && parents.size>0 && <button className="cj-link" type="button" onClick={()=>collapse(fold.size?new Set():parents)}>{fold.size?"Expand all":"Collapse all"}</button>}
      </div>
      <div tabIndex={-1} className="cj-list desktop-list" role="group" aria-label="Journal entries" onKeyDown={navigate}>
        {!results.length && (
          <div className="cj-no-match">
            <p>No matching entries.</p>
            <button type="button" className="cj-link" onClick={() => { setQuery("");  }}>
              Clear search
            </button>
          </div>
        )}
        {results.map(entry => (
              <div key={entry.id} className="folio-row" style={{paddingInlineStart:Math.min(8,depth.get(entry.id)??0)*16}} draggable={manual} data-drop={hint.split("|")[0]===entry.id?hint.split("|")[1]:""}
                onDragStart={e=>{setDrag(entry.id);e.dataTransfer.setData("text/plain",entry.id);e.dataTransfer.effectAllowed="move"}}
                onDragEnd={()=>{show("");setDrag("")}}
                onDragOver={e=>{if(!manual||!drag||drag===entry.id)return;e.preventDefault();const rect=e.currentTarget.getBoundingClientRect(),y=(e.clientY-rect.top)/rect.height;show(entry.id+"|"+(notes?(y<.5?"before":"after"):y<.25?"before":y>.75?"after":"inside"))}}
                onDrop={e=>{e.preventDefault();if(!manual||!hint.startsWith(entry.id+"|"))return;const result=moveTab(entries,drag,entry,hint.split("|")[1]);show("");setDrag("");if(result){move(result.entry,result.notes)}}}>
                {!notes&&!query&&parents.has(entry.id)&&<button type="button" className="fold" aria-label={(fold.has(entry.id)?"Expand ":"Collapse ")+entry.title} aria-expanded={!fold.has(entry.id)} onClick={()=>{const s=new Set(fold);if(!s.delete(entry.id))s.add(entry.id);collapse(s)}}>{fold.has(entry.id)?"▸":"▾"}</button>}
              <button type="button" className="cj-row" data-entry={entry.id} onClick={e => {e.currentTarget.focus(); open(entry.id)}}
                disabled={busy} aria-current={entry.id === active.id ? "page" : undefined}>
                {entry.kind==="note"?<Mark name="note"/>:<i className="folio-icon" data-type={tabKind(entry)}><Sigil value={icon(entry)}/></i>}
                <span>
                  <strong>{(depth.get(entry.id)??0)>1 ? "↳↳ " : depth.get(entry.id) ? "↳ " : ""}{entry.title.trim() || "Untitled entry"}</strong>
                  <small>
                    {!notes && kinds[tabKind(entry)].name+" · "}{drafts.has(entry.id) ? "Unsaved" : date.format(entry.updatedAt)}
                  </small>
                </span>
                {entry.pinned && <span className="cj-pinned" aria-label="Pinned" role="img"><Mark name="pin" /></span>}
              </button></div>
            ))}
      </div>
      <footer className="cj-files">
        <button className="cj-link" onClick={onRecovery} title="Backup &amp; Recovery">Backups</button>
        <button type="button" className="cj-link" disabled={busy} onClick={onImport}>
          <Mark name="import" /> {importing ? "Importing…" : "Import"}
        </button>
        <button type="button" className="cj-link" disabled={busy || !canExport} onClick={onExport}>
          <Mark name="export" /> Export
        </button>
      </footer>
    </aside>
  );
}
