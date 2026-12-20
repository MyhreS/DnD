import { useMemo, useState } from "react";
import { useEnemyLibrary } from "@/features/game/hooks/useEnemyLibrary";
import type { CampaignScope } from "../../types";
import { indexEnemies, type EnemyLibrary } from "../lib/enemies";
import { EnemySearch, EnemySummary } from "./EnemyIndex";
import { LibraryStatus } from "./LibraryStatus";

function focusTitle(title: HTMLHeadingElement | null) {
  title?.focus();
}

export function CopyEnemies({ scope, library, onCancel, onCopied }: {
  scope: CampaignScope;
  library: EnemyLibrary;
  onCancel: () => void;
  onCopied: (ids: string[]) => void;
}) {
  // The personal collection is read only while this picker is open.
  const personal = useEnemyLibrary(scope.uid, scope.preview);
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<string[]>([]);
  const [attempted, setAttempted] = useState(false);
  const search = useMemo(() => indexEnemies(personal.templates, personal.tactics), [personal.templates, personal.tactics]);
  const matches = search(query);
  const selectedIds = new Set(selected);
  const chosen = personal.templates.filter((item) => selectedIds.has(item.id));
  const busy = library.busy;
  const canCopy = !busy && !library.failed && !library.loading && chosen.length > 0;

  async function copy() {
    if (!canCopy) return;
    setAttempted(true);
    const ids = await library.copy(chosen, personal.tactics);
    if (ids) onCopied(ids);
  }

  return (
    <section className="desk-panel bestiary-copy" aria-labelledby="bestiary-copy">
      <header>
        <h2 id="bestiary-copy" tabIndex={-1} ref={focusTitle}>Copy from personal library</h2>
        <p>Copies become active here and keep their player visibility settings. Your personal entries stay unchanged.</p>
      </header>
      <EnemySearch query={query} onQuery={setQuery} />
      <div className="bestiary-list desktop-list">
        {personal.loading ? <p role="status">Loading personal enemies…</p>
          : personal.failed ? (
            <p role="alert">{personal.error} <button type="button" className="game-text-button" onClick={personal.retry}>Try again</button></p>
          ) : !personal.templates.length ? <p>Your personal library is empty.</p>
          : !matches.length ? <p>No matching enemies.</p>
          : matches.map((item) => {
            const checked = selectedIds.has(item.id);
            return (
              <label key={item.id} className="realm-check">
                <input type="checkbox" checked={checked} disabled={busy || (!checked && chosen.length >= 500)}
                  onChange={() => setSelected(checked ? selected.filter((id) => id !== item.id) : [...selected, item.id])} />
                <EnemySummary enemy={item} />
                {item.archived && <em>Archived</em>}
              </label>
            );
          })}
      </div>
      <footer className="bestiary-actions">
        <LibraryStatus library={library} attempted={attempted}>
          {chosen.length >= 500 && <p role="status">Copy up to 500 at a time.</p>}
        </LibraryStatus>
        <button type="button" className="game-text-button" disabled={busy} onClick={onCancel}>Cancel</button>
        <button type="button" className="btn btn-primary" disabled={!canCopy} onClick={copy}>
          {busy ? "Copying…" : `Copy selected (${chosen.length})`}
        </button>
      </footer>
    </section>
  );
}
