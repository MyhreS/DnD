import type { KeyboardEvent } from "react";
import { kindChoices, kinds, matchingEntries, type EntryKind, type JournalEntry } from "../lib/entries";
import { Inkwell, Mark } from "./JournalArt";

interface StartProps {
  start: (kind: EntryKind) => void;
  onImport: () => void;
  busy: boolean;
}

export function JournalWelcome({ start, onImport, busy }: StartProps) {
  return (
    <div className="cj-welcome">
      <div className="cj-front">
        <Inkwell />
        <h1 className="page-title">Campaign journal</h1>
        <p>Keep your notes private. Prepare a separate handout whenever you want to share something with the table.</p>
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
  entries, active, drafts, query, setQuery, open, start, busy, onImport, onExport, canExport, importing,
}: IndexProps) {
  const results = matchingEntries(entries, query);
  return (
    <aside className="cj-index" aria-label="Journal index">
      <header>
        <h1>Journal</h1>
        <button type="button" className="btn btn-ghost" disabled={busy} onClick={() => start("note")}>
          <Mark name="plus" /> New entry
        </button>
      </header>
      <label className="cj-search">
        <Mark name="search" />
        <input type="search" aria-label="Search journal" placeholder="Search all entries"
          value={query} autoComplete="off" maxLength={120}
          onChange={event => setQuery(event.currentTarget.value)} />
      </label>
      <div className="cj-list desktop-list" role="group" aria-label="Journal entries" onKeyDown={navigate}>
        {!results.length && (
          <div className="cj-no-match">
            <p>No matching entries.</p>
            <button type="button" className="cj-link" onClick={() => setQuery("")}>Clear search</button>
          </div>
        )}
        {results.map(entry => (
          <button key={entry.id} type="button" className="cj-row" onClick={() => open(entry.id)}
            disabled={busy} aria-current={entry.id === active.id ? "page" : undefined}>
            <Mark name={entry.kind} />
            <span>
              <strong>{entry.title.trim() || "Untitled entry"}</strong>
              <small>
                {kinds[entry.kind].name} · {drafts.has(entry.id) ? "Unsaved" : date.format(entry.updatedAt)}
              </small>
            </span>
            {entry.pinned && <span className="cj-pinned" aria-label="Pinned" role="img"><Mark name="pin" /></span>}
          </button>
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
