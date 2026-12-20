import { useState } from "react";
import { BeastMark } from "@/features/campaignDesk/bestiary/components/BeastMark";
import { useCombatStore } from "@/features/play/store/combatStore";
import type { EnemyTemplate } from "@/types";
import { SessionDialog } from "./SessionDialog";
import { RealmCheckbox } from "@/components/RealmCheckbox";

export function EnemyLibraryDialog({ templates, busy, canAddToBattle, onAdd, onEdit, onArchive, onNew, onClose }: {
  templates: EnemyTemplate[];
  busy: boolean;
  canAddToBattle: boolean;
  onAdd: (template: EnemyTemplate) => Promise<void>;
  onEdit: (template: EnemyTemplate) => void;
  onArchive: (template: EnemyTemplate, archived: boolean) => Promise<void>;
  onNew: () => void;
  onClose: () => void;
}) {
  const [showArchived, setShowArchived] = useState(false);
  const [query, setQuery] = useState("");
  const [notice, setNotice] = useState("");
  const error = useCombatStore(state => state.error);
  const visible = templates.filter(template => (showArchived || !template.archived)
    && template.name.toLowerCase().includes(query.trim().toLowerCase()));

  async function add(template: EnemyTemplate) {
    setNotice("");
    await onAdd(template);
    if (!useCombatStore.getState().error) setNotice(template.name + " added to battle.");
  }

  return (
    <SessionDialog className="battle-modal" titleId="enemy-library-title" onClose={onClose} busy={busy}>
      <section className="game-dialog battle-library">
        <header>
          <div><p className="eyebrow">Bestiary · DM only</p><h2 id="enemy-library-title">Manage enemies</h2></div>
          <button className="game-dialog-close" type="button" disabled={busy} onClick={onClose} aria-label="Close">×</button>
        </header>
        <div className="battle-library-tools">
          <input type="search" className="input" aria-label="Find an enemy" placeholder="Find an enemy…"
            value={query} onChange={event => setQuery(event.target.value)} />
          <button className="btn btn-primary" type="button" disabled={busy} onClick={onNew}>New enemy</button>
          <RealmCheckbox className="game-check" checked={showArchived} onChange={event => setShowArchived(event.target.checked)}>
            Show archived
          </RealmCheckbox>
        </div>
        <div className="battle-dialog-body">
          {!visible.length && <div className="battle-library-empty">
            <BeastMark />
            <p>{query ? "No enemies match your search." : "No enemies here yet."}</p>
            {canAddToBattle && !query && <p>Use New enemy to add a foe just for this battle or save it for later.</p>}
          </div>}
          {visible.map(template => (
            <article key={template.id}>
              <div>
                <strong>{template.name}</strong>
                <p>{template.maxHp ?? "?"} HP · {template.ac ?? "—"} AC · {template.initiative} initiative</p>
                {template.note && <details><summary>DM note</summary><p>{template.note}</p></details>}
              </div>
              <div>
                <button className="game-text-button" type="button" disabled={busy} onClick={() => onEdit(template)}>Edit</button>
                <button className="game-text-button" type="button" disabled={busy}
                  onClick={() => void onArchive(template, !template.archived)}>{template.archived ? "Restore" : "Archive"}</button>
                {canAddToBattle && !template.archived && <button data-haptic="light" className="btn btn-ghost" type="button"
                  disabled={busy} onClick={() => void add(template)}>Add to battle</button>}
              </div>
            </article>
          ))}
        </div>
        <footer>
          {error ? <span role="alert">{error}</span> : <span role="status">{notice}</span>}
          <button className="btn btn-ghost" type="button" disabled={busy} onClick={onClose}>Done</button>
        </footer>
      </section>
    </SessionDialog>
  );
}
