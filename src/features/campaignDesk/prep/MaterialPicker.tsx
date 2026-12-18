import { useState } from "react";
import { SessionDialog } from "@/features/game/components/SessionDialog";
import { Mark } from "../journal/components/JournalArt";
import { prepLimits, type Material } from "./lib/materials";
import { itemKey, sourceNames, type Resource, type Source } from "./lib/resources";
import { MaterialArt } from "./MaterialArt";

interface Props {
  source: Source;
  all: Map<string, Resource>;
  items: Material[];
  loading: boolean;
  error?: string;
  retry: () => void;
  saveError: string;
  busy: boolean;
  add: (items: Material[]) => void;
  close: () => void;
  browse: () => void;
}

export function MaterialPicker({ source, all, items, loading, error, retry, saveError, busy, add, close, browse }: Props) {
  const [query, setQuery] = useState("");
  const [chosen, setChosen] = useState(new Set<string>());
  const term = query.trim().toLocaleLowerCase();
  const existing = new Set(items.map(itemKey));
  const choices = [...all.values()].filter(row => row.item.kind === source && [row.title, row.detail, row.caption]
    .join(" ").toLocaleLowerCase().includes(term));
  const additions = [...chosen].flatMap(key => {
    const row = all.get(key);
    return row && !existing.has(key) ? [row.item] : [];
  });
  const full = additions.length + items.length >= prepLimits.items;
  return (
    <SessionDialog titleId="prep-pick" className="prep-dialog" busy={busy} onClose={close}>
      <section className="prep-modal">
        <header>
          <h2 id="prep-pick">{sourceNames[source]}</h2>
          <button className="game-text-button" type="button" disabled={busy} onClick={close}>Cancel</button>
        </header>
        <input className="input" type="search" autoFocus value={query} onChange={event => setQuery(event.target.value)}
          aria-label="Find material" placeholder="Search by name…" />
        <div className="prep-choices">
          {error ? <p role="alert">{error} <button className="game-text-button" onClick={retry}>Retry</button></p>
            : loading ? <p role="status">Loading…</p>
            : !choices.length ? <p>{term ? "No matches." : "Nothing saved here yet."}</p>
            : choices.map(row => {
              const key = itemKey(row.item);
              const saved = existing.has(key);
              const picked = chosen.has(key);
              return (
                <button type="button" key={key} disabled={busy || saved || (full && !picked)}
                  aria-pressed={picked || saved} aria-label={row.title} onClick={() => {
                    const next = new Set(chosen);
                    if (picked) next.delete(key);
                    else next.add(key);
                    setChosen(next);
                  }}>
                  <MaterialArt row={row} />
                  <span><strong>{row.title}</strong><small>{row.caption} · {row.detail}</small></span>
                  {saved ? <small>Saved</small> : picked ? <span aria-hidden="true">✓</span> : <Mark name="plus" />}
                </button>
              );
            })}
        </div>
        {full && <p role="status">A session holds up to {prepLimits.items} materials.</p>}
        {saveError && <p role="alert">{saveError}</p>}
        <footer>
          <button className="game-text-button" type="button" onClick={browse} disabled={busy || !!additions.length}>
            Open {sourceNames[source]} ›
          </button>
          <button type="button" className="btn btn-primary" disabled={busy || !additions.length || !!error}
            onClick={() => add(additions)}>Add to session{additions.length ? " (" + additions.length + ")" : ""}</button>
        </footer>
      </section>
    </SessionDialog>
  );
}
