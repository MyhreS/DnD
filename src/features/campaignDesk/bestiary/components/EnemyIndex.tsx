import { useRef, type ReactNode, type KeyboardEvent } from "react";
import type { EnemyTemplate } from "@/types";

export function EnemySearch({ query, onQuery, onEnter }: {
  query: string;
  onQuery: (query: string) => void;
  onEnter?: () => void;
}) {
  return (
    <label className="bestiary-search">
      <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7">
        <circle cx="10" cy="10" r="6.5" /><path d="m15 15 6 6" />
      </svg>
      <input className="input" type="search" aria-label="Search enemies" value={query} autoComplete="off"
        placeholder="Names, notes or tactics" onChange={(event) => onQuery(event.target.value)}
        onKeyDown={(event) => { if (event.key === "Enter") onEnter?.(); }} />
    </label>
  );
}

export function EnemySummary({ enemy }: { enemy: EnemyTemplate }) {
  return (
    <span>
      <strong>{enemy.name}</strong>
      <small>{enemy.maxHp == null ? "HP unknown" : `${enemy.maxHp} HP`} · AC {enemy.ac ?? "—"} · Initiative {enemy.initiative}</small>
    </span>
  );
}

export function EnemyIndex({ filters, matches, active, archived, showArchived, selected, query, onSelect, onFilter, onQuery, onNew, onCopy }: {
  filters?: ReactNode;
  matches: EnemyTemplate[];
  active: number;
  archived: number;
  showArchived: boolean;
  selected?: EnemyTemplate;
  query: string;
  onSelect: (id: string) => void;
  onFilter: (showArchived: boolean) => void;
  onQuery: (query: string) => void;
  onNew: () => void;
  onCopy?: () => void;
}) {
  const list = useRef<HTMLDivElement>(null);

  function choose(index: number) {
    const button = list.current?.children.item(index);
    if (button instanceof HTMLButtonElement) {
      button.focus();
      button.click();
    }
  }

  function move(event: KeyboardEvent, index: number) {
    if (event.altKey || event.metaKey || event.ctrlKey || event.shiftKey || !window.matchMedia("(min-width: 980px)").matches) return;
    if (event.key === "ArrowDown" || event.key === "ArrowRight") choose(Math.min(index + 1, matches.length - 1));
    else if (event.key === "ArrowUp" || event.key === "ArrowLeft") choose(Math.max(index - 1, 0));
    else if (event.key === "Home") choose(0);
    else if (event.key === "End") choose(matches.length - 1);
    else return;
    event.preventDefault();
  }

  return (
    <section className="bestiary-index" aria-label="Enemy list">
      <header className="bestiary-title">
        <h1>Bestiary</h1>
        <button type="button" className="btn btn-primary" onClick={onNew}>New enemy</button>
      </header>
      <EnemySearch query={query} onQuery={onQuery} onEnter={() => choose(0)} />
      {filters}
      <div className="bestiary-filters" role="group" aria-label="Enemy status">
        <button type="button" aria-pressed={!showArchived} onClick={() => onFilter(false)}>Active <span>{active}</span></button>
        <button type="button" aria-pressed={showArchived} onClick={() => onFilter(true)}>Archived <span>{archived}</span></button>
      </div>
      <div className="bestiary-list desktop-list" ref={list}>
        {matches.map((enemy, index) => (
          <button type="button" key={enemy.id} aria-current={enemy.id === selected?.id ? "true" : undefined}
            onKeyDown={(event) => move(event, index)} onClick={e => {e.currentTarget.focus();onSelect(enemy.id)}}>
            <EnemySummary enemy={enemy} />
          </button>
        ))}
        {!matches.length && (
          <p>{query.trim() ? "No matching enemies." : showArchived ? "No archived enemies." : "No active enemies."}
            {query.trim() && <button type="button" className="game-text-button" onClick={() => onQuery("")}>Clear search</button>}
          </p>
        )}
      </div>
      {onCopy && <button type="button" className="game-text-button bestiary-copy-link" onClick={onCopy}>Copy from personal library</button>}
    </section>
  );
}
