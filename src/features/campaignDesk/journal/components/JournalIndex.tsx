import { chapterOrder } from "../lib/chapters";
import { Fragment, useState, type KeyboardEvent } from "react";
import { kindChoices, kinds, matchingEntries, type EntryKind, type JournalEntry } from "../lib/entries";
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
        {kindChoices.filter(kind => kind !== "note").map(kind => (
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
  entries, active, drafts, query, setQuery, filter, setFilter, open, start, busy, onImport, onExport, canExport, importing,
}: IndexProps) {
  const [grouped, setGrouped] = useState(false);
  const [tree, toggleTree] = useState(true);
  const matches = matchingEntries(filter ? entries.filter(entry => entry.kind === filter) : entries, query);
  const {results,depth}=chapterOrder(matches,tree && !grouped);
  // Keep pins first, then most recently edited, within each type.
  const groups = grouped
    ? kindChoices.map(kind => ({ kind, items: results.filter(entry => entry.kind === kind) }))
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
              <button key={entry.id} type="button" className="cj-row" style={{paddingInlineStart:10+Math.min(5,depth.get(entry.id)??0)*14}} onClick={() => open(entry.id)}
                disabled={busy} aria-current={entry.id === active.id ? "page" : undefined}>
                <Mark name={entry.kind} />
                <span>
                  <strong>{depth.get(entry.id) ? "↳ " : ""}{entry.title.trim() || "Untitled entry"}</strong>
                  <small>
                    {kinds[entry.kind].name} · {drafts.has(entry.id) ? "Unsaved" : date.format(entry.updatedAt)}
                  </small>
                </span>
                {entry.pinned && <span className="cj-pinned" aria-label="Pinned" role="img"><Mark name="pin" /></span>}
              </button>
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
