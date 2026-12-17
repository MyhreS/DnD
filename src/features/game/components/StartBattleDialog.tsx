import { useState } from "react";
import { useCombatStore } from "@/features/play/store/combatStore";
import type { Combatant, EnemyTemplate } from "@/types";
import "@/features/campaignDesk/battles/battle-picker.css";

function showPicker(dialog: HTMLDialogElement | null) {
  if (!dialog) return;
  dialog.showModal();
  return () => dialog.close();
}

export function StartBattleDialog({
  templates,
  prepared,
  hunterCount,
  replacing,
  busy,
  disabled,
  onStart,
  onClose,
}: {
  templates: EnemyTemplate[];
  prepared: Combatant[];
  hunterCount: number;
  replacing: boolean;
  busy: boolean;
  disabled: boolean;
  onStart: (selected: EnemyTemplate[]) => Promise<boolean>;
  onClose: () => void;
}) {
  const available = templates.filter(template => !template.archived);
  const included = new Set(prepared.map(row => row.enemyTemplateId));
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const selected = available.filter(t => selectedIds.includes(t.id) && !included.has(t.id));
  const canStart = hunterCount + prepared.length + selected.length > 0;
  const enemyCount = prepared.filter(row => row.kind === "monster").length + selected.length;

  function toggle(id: string) {
    setSelectedIds(current => current.includes(id) ? current.filter(item => item !== id) : [...current, id]);
  }

  async function start() {
    setError(null);
    if (!await onStart(selected)) {
      setError(useCombatStore.getState().error ?? "Check the party and try again.");
    }
  }

  return (
    <dialog ref={showPicker} className="game-dialog-backdrop cs-battle-picker" aria-modal="true"
      aria-labelledby="start-battle-title" aria-describedby="start-battle-description" aria-busy={busy}
      onCancel={event => { event.preventDefault(); if (!busy) onClose(); }}
      onMouseDown={event => { if (!busy && event.target === event.currentTarget) onClose(); }}>
      <section className="game-dialog game-start-battle">
        <header>
          <div>
            <p className="eyebrow">Battle</p>
            <h2 id="start-battle-title">{replacing ? "Start a new battle" : "Choose enemies"}</h2>
          </div>
          <button className="game-dialog-close" type="button" onClick={onClose} disabled={busy} aria-label="Close">×</button>
        </header>
        <p id="start-battle-description" className="muted">
          {replacing ? "The saved battle moves to history and can no longer be resumed."
            : "The party and prepared enemies are included. Choose any other enemies to join them."}
        </p>
        <p className="cs-battle-picker-count" aria-live="polite">
          {hunterCount} Hunter{hunterCount === 1 ? "" : "s"} · {enemyCount} {enemyCount === 1 ? "enemy" : "enemies"}
        </p>
        {available.length === 0 ? (
          <p className="game-dialog-note">{canStart
            ? "No saved enemies. You can add enemies during battle."
            : "Add a Hunter to the session or save an enemy in the bestiary first."}</p>
        ) : (
          <div className="game-battle-picker desktop-list">
            {available.map(template => (
              <label key={template.id}>
                <input data-haptic type="checkbox" checked={included.has(template.id) || selectedIds.includes(template.id)}
                  disabled={busy || included.has(template.id)} onChange={() => toggle(template.id)} />
                <span>
                  <strong>{template.name}{included.has(template.id) ? " · Prepared" : ""}</strong>
                  <small>{template.maxHp ?? "?"} HP · Initiative {template.initiative} · AC {template.ac ?? "—"}</small>
                </span>
              </label>
            ))}
          </div>
        )}
        {error && <p role="alert">{error}</p>}
        <footer>
          <button className="btn btn-ghost" type="button" disabled={busy} onClick={onClose}>Cancel</button>
          <button className="btn btn-primary" type="button" disabled={disabled || !canStart} data-haptic="success" onClick={() => void start()}>
            {busy ? "Starting…" : replacing ? "Start new battle" : "Start battle"}
          </button>
        </footer>
      </section>
    </dialog>
  );
}
