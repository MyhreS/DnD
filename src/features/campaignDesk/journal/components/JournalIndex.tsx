import { chapterOrder, moveTab, icon, parentId, tabKind, tabKinds } from "../lib/chapters";
import { Fragment, useState, type KeyboardEvent } from "react";
import { kinds, matchingEntries, type EntryKind, type JournalEntry } from "../lib/entries";
import { Inkwell, Mark } from "./JournalArt";
import { RealmSelect } from "@/components/RealmSelect";

interface StartProps {
  start: (kind: EntryKind,parent?:string) => void;
  onImport: () => void;
  busy: boolean;
}

export function JournalWelcome({ start, onImport, busy }: StartProps) {
  return (
    <div className="cj-welcome">
      <div className="cj-front">
        <Inkwell />
        <h1 className="page-title">Campaign journal</h1>
        <p>Keep your notes private. Use Controls to present a handout.</p>
        <div className="cj-first-actions">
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
  filter: EntryKind | undefined;
  setFilter: (kind: EntryKind | undefined) => void;
  open: (id: string) => void;
  onExport: () => void;
  canExport: boolean;
  importing: boolean;
}

function navigate(event: KeyboardEvent<HTMLDivElement>) {
  const rows = [...event.currentTarget.querySelectorAll("button.cj-row")];
  const index = rows.indexOf(event.target as Element);
  if (index === -1) return;
  const next = { ArrowUp: index - 1, ArrowDown: index + 1, Home: 0, End: rows.length - 1 };
  if (Object.hasOwn(next, event.key)) {
    event.preventDefault();
    const target = rows[next[event.key as keyof typeof next]];
    if (target instanceof HTMLButtonElement) target.focus();
  }
}

const date = new Intl.DateTimeFormat(undefined, { day: "numeric", month: "short" });

export function JournalIndex({
  move, entries, active, drafts, query, setQuery, filter, setFilter, open, start, busy, onImport, onExport, canExport, importing,
}: IndexProps) {
  const [grouped, setGrouped] = useState(false);
  const [tree, toggleTree] = useState(true);
  const [fold,collapse]=useState<Set<string>>(new Set());
  const [drag,setDrag]=useState("");
  const [hint,show]=useState("");
  const manual=tree&&!grouped&&!filter&&!query&&!busy&&active.kind!=="note";
  const parents=new Set(entries.map(e=>parentId(e.notes)));
  const kindChoices: EntryKind[]=active.kind==="note"?["note"]:[...tabKinds];
  const matches = matchingEntries(filter ? entries.filter(entry => tabKind(entry) === filter) : entries, query);
  const {results,depth}=chapterOrder(matches,tree && !grouped);
  if(tree&&!grouped&&!filter&&!query){
    let hidden=Infinity;
    for(let j=0;j<results.length;){
      const e=results[j],level=depth.get(e.id)??0;
      if(level>hidden){results.splice(j,1);continue}
      hidden=fold.has(e.id)?level:Infinity;j++;
    }
  }
  // Keep pins first, then most recently edited, within each type.
  const groups = grouped
    ? kindChoices.map(kind => ({ kind, items: results.filter(entry => tabKind(entry) === kind) }))
    : [{ kind: null, items: results }];
  return (
    <aside className="cj-index" aria-label="Journal index">
      <header>
        <h1>{active.kind==="note"?"Notes":"Journal"}</h1>
        <button type="button" className="btn btn-ghost" disabled={busy} onClick={() => start(filter ?? "note")}>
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
        <RealmSelect className="input" aria-label="Filter by entry type" value={filter ?? ""}
          onChange={event => setFilter(kindChoices.find(kind => kind === event.currentTarget.value))}>
          <option value="">All types</option>
          {kindChoices.map(kind => <option key={kind} value={kind}>{kinds[kind].group}</option>)}
        </RealmSelect>
        <div className="cj-order" role="group" aria-label="Sort journal entries">
          <button type="button" aria-pressed={!grouped && !tree} onClick={() => {setGrouped(false);toggleTree(false);}}>Recent</button>
          <button type="button" aria-pressed={tree && !grouped} onClick={()=>{toggleTree(true);setGrouped(false);}}>Chapters</button>
          <button type="button" aria-pressed={grouped} onClick={() => setGrouped(true)}>By type</button>
        </div>
      </div>
      <div key={filter ?? "all"} className="cj-list desktop-list" role="group" aria-label="Journal entries" onKeyDown={navigate}>
        {!results.length && (
          <div className="cj-no-match">
            <p>No matching entries.</p>
            <button type="button" className="cj-link" onClick={() => { setQuery(""); setFilter(undefined); }}>
              {filter ? "Clear filters" : "Clear search"}
            </button>
          </div>
        )}
        {groups.map(({ kind, items }) => !!items.length && (
          <Fragment key={kind ?? "all"}>
            {kind && <h2>{kinds[kind].group} <span>{items.length}</span></h2>}
            {items.map(entry => (
              <div key={entry.id} className="folio-row" draggable={manual} data-drop={hint.split("|")[0]===entry.id?hint.split("|")[1]:""}
                onDragStart={e=>{setDrag(entry.id);e.dataTransfer.setData("text/plain",entry.id);e.dataTransfer.effectAllowed="move"}}
                onDragEnd={()=>{show("");setDrag("")}}
                onDragOver={e=>{if(!manual||!drag||drag===entry.id)return;e.preventDefault();const rect=e.currentTarget.getBoundingClientRect(),y=(e.clientY-rect.top)/rect.height;show(entry.id+"|"+(y<.25?"before":y>.75?"after":"inside"))}}
                onDrop={e=>{e.preventDefault();if(!manual||!hint.startsWith(entry.id+"|"))return;const result=moveTab(entries,drag,entry,hint.split("|")[1]);show("");setDrag("");if(result){collapse(new Set());move(result.entry,result.notes)}}}>
                {tree&&!grouped&&!query&&!filter&&parents.has(entry.id)&&<button type="button" className="fold" aria-label={(fold.has(entry.id)?"Expand ":"Collapse ")+entry.title} aria-expanded={!fold.has(entry.id)} onClick={()=>{const s=new Set(fold);if(!s.delete(entry.id))s.add(entry.id);collapse(s)}}>{fold.has(entry.id)?"▸":"▾"}</button>}
              <button type="button" className="cj-row" style={{paddingInlineStart:10+Math.min(5,depth.get(entry.id)??0)*14}} onClick={() => open(entry.id)}
                disabled={busy} aria-current={entry.id === active.id ? "page" : undefined}>
                {entry.kind==="note"?<Mark name="note"/>:<i className="folio-icon" data-type={tabKind(entry)}>{icon(entry)}</i>}
                <span>
                  <strong>{depth.get(entry.id) ? "↳ " : ""}{entry.title.trim() || "Untitled entry"}</strong>
                  <small>
                    {kinds[tabKind(entry)].name} · {drafts.has(entry.id) ? "Unsaved" : date.format(entry.updatedAt)}
                  </small>
                </span>
                {entry.pinned && <span className="cj-pinned" aria-label="Pinned" role="img"><Mark name="pin" /></span>}
              </button></div>
            ))}
          </Fragment>
        ))}
      </div>
      <footer className="cj-files">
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
