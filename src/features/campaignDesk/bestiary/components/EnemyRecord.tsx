import type { EnemyTemplate } from "@/types";
import { visibleStats } from "../lib/enemies";
import { useNotePages } from "../hooks/useNotePages";
import { BeastMark } from "./BeastMark";

function VitalStats({ enemy }: { enemy: EnemyTemplate }) {
  return (
    <dl className="bestiary-vitals">
      <div>
        <dt>
          <svg viewBox="0 0 32 32" aria-hidden="true">
            <path d="M16 2C12 10 6 15 6 21a10 10 0 0 0 20 0C26 15 20 10 16 2Z" fill="var(--blood)" />
            <path d="M11 18q-3 5 3 8" />
          </svg>
          Max HP
        </dt>
        <dd>{enemy.maxHp ?? "?"}</dd>
      </div>
      <div>
        <dt>
          <svg viewBox="0 0 32 32" aria-hidden="true">
            <path d="M16 2q6 4 12 4v9q0 9-12 15Q4 24 4 15V6q6 0 12-4ZM16 6l8 3v6q0 6-8 11Q8 21 8 15V9ZM16 6v20" />
          </svg>
          AC
        </dt>
        <dd>{enemy.ac ?? "—"}</dd>
      </div>
      <div>
        <dt>
          <svg viewBox="0 0 32 32" aria-hidden="true">
            <path d="M5 3h22M5 29h22M8 4q0 9 8 12-8 3-8 12m16-24q0 9-8 12 8 3 8 12M11 10h10m-10 16 5-4 5 4Z" />
          </svg>
          Initiative
        </dt>
        <dd>{enemy.initiative}</dd>
      </div>
    </dl>
  );
}

function EnemyNotes({ note, tactics }: { note: string | null; tactics?: string }) {
  const { body, pages, index, setIndex } = useNotePages(note, tactics);
  return (
    <div className="bestiary-notes">
      <div className="bestiary-leaf">
        <div ref={body} className="bestiary-prose" style={{ transform: `translateX(-${index * 100}%)` }}>
          <h3>Battle note <span>DM only</span></h3>
          <p>{note || "No battle note."}</p>
          <h3>DM tactics <span>Bestiary only</span></h3>
          <p>{tactics || "No tactics recorded."}</p>
        </div>
      </div>
      {pages > 1 && (
        <nav className="bestiary-pages" aria-label="Enemy note pages">
          <button type="button" className="game-text-button" disabled={!index} onClick={() => setIndex(index - 1)}>‹ Previous</button>
          <span aria-live="polite">Page {index + 1} of {pages}</span>
          <button type="button" className="game-text-button" disabled={index + 1 >= pages} onClick={() => setIndex(index + 1)}>Next ›</button>
        </nav>
      )}
    </div>
  );
}

export function EnemyRecord({ enemy, tactics, busy, adding, onBack, onEdit, onDuplicate, onArchive, onAdd }: {
  enemy: EnemyTemplate;
  tactics?: string;
  busy: boolean;
  adding: boolean;
  onBack: () => void;
  onEdit: () => void;
  onDuplicate: () => void;
  onArchive: () => void;
  onAdd?: () => void;
}) {
  return (
    <article className="bestiary-record" aria-labelledby="bestiary-name">
      <button className="game-text-button bestiary-back" type="button" onClick={onBack}>‹ Back to enemies</button>
      <header>
        <BeastMark />
        <h2 id="bestiary-name" className={enemy.name.length > 30 ? "bestiary-long-name" : undefined}>{enemy.name}</h2>
      </header>
      <VitalStats enemy={enemy} />
      <p className="bestiary-visibility">{enemy.archived ? "Archived. Restore to use in new battles." : visibleStats(enemy)}</p>
      <EnemyNotes note={enemy.note} tactics={tactics} />
      <footer className="bestiary-actions">
        <button className="game-text-button" type="button" onClick={onArchive} disabled={busy}>{enemy.archived ? "Restore" : "Archive"}</button>
        <button className="game-text-button" type="button" onClick={onDuplicate} disabled={busy}>Duplicate</button>
        <button className={onAdd ? "btn btn-ghost" : "btn btn-primary"} type="button" onClick={onEdit} disabled={busy}>Edit enemy</button>
        {onAdd && <button className="btn btn-primary" type="button" onClick={onAdd} disabled={busy}>{adding ? "Adding…" : "Add to battle"}</button>}
      </footer>
    </article>
  );
}
