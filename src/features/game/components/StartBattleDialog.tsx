import { useState } from "react";
import { useCombatStore } from "@/features/play/store/combatStore";
import type { Combatant, EnemyTemplate, GameParticipant } from "@/types";
import { resolveMatchups, type EncounterPlan, type Opponent } from "@/features/campaignDesk/battles/lib/encounters";
import "@/features/campaignDesk/battles/battle-picker.css";

function showPicker(dialog: HTMLDialogElement | null) {
  if (!dialog) return;
  dialog.showModal();
  return () => dialog.close();
}

export function StartBattleDialog({
  templates,
  plans,
  initialPlan,
  participants,
  prepared,
  hunterCount,
  replacing,
  busy,
  disabled,
  onStart,
  onClose,
}: {
  templates: EnemyTemplate[];
  plans: EncounterPlan[];
  initialPlan: string | null;
  participants: GameParticipant[];
  prepared: Combatant[];
  hunterCount: number;
  replacing: boolean;
  busy: boolean;
  disabled: boolean;
  onStart: (selected: EnemyTemplate[], opponents: Opponent[]) => Promise<boolean>;
  onClose: () => void;
}) {
  const available = templates.filter(template => !template.archived);
  const [planId, setPlanId] = useState(initialPlan ?? "");
  const plan = plans.find(entry => entry.id === planId);
  const rows = resolveMatchups(plan?.slots ?? [], templates, participants);
  const included = new Set([...prepared.map(row => row.enemyTemplateId), ...rows.map(row => row.enemy?.id)]);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const selected = available.filter(t => selectedIds.includes(t.id) && !included.has(t.id));
  const invalid = (planId && !plan) || rows.some(row => !row.enemy);
  const canStart = !invalid && hunterCount + prepared.length + selected.length + rows.length > 0;
  const enemyCount = prepared.filter(row => row.kind === "monster").length + selected.length + rows.length;

  function toggle(id: string) {
    setSelectedIds(current => current.includes(id) ? current.filter(item => item !== id) : [...current, id]);
  }

  async function start() {
    if (!canStart || busy || disabled) return;
    setError(null);
    if (!await onStart(selected, rows.map(row => ({ template: row.enemy!, targetId: row.target ? row.targetId : null })))) {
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
        {(!!plans.length || planId) && <label className="cs-encounter-choice">Prepared encounter
          <select className="input" value={planId} disabled={busy}
            onChange={event => { setPlanId(event.target.value); setSelectedIds([]); setError(null); }}>
            <option value="">Choose enemies individually</option>
            {plans.map(plan => <option key={plan.id} value={plan.id}>{plan.title}</option>)}
          </select>
        </label>}
        {invalid && <p role="alert">This encounter or one of its enemies is unavailable. Check the plan in Battles.</p>}
        {rows.some(row => row.targetId && !row.target) &&
          <p role="status">An assigned Hunter is absent. Their enemies will face the whole party.</p>}
        <p className="cs-battle-picker-count" aria-live="polite">
          {hunterCount} Hunter{hunterCount === 1 ? "" : "s"} · {enemyCount} {enemyCount === 1 ? "enemy" : "enemies"}
        </p>
        {available.length === 0 ? (
          <p className="game-dialog-note">{canStart
            ? "No saved enemies. You can add enemies during battle."
            : "Add a Hunter to the session or save an enemy in the bestiary first."}</p>
        ) : (
          <div className="game-battle-picker desktop-list">
            {plan && <div className="cs-plan-review">
              {rows.map((row, i) => <p key={i}>{i + 1}. {row.enemy?.name ?? "Unavailable"} · vs. {row.target ?? "Whole party"}</p>)}
              {plan.notes && <p>DM only · {plan.notes}</p>}
            </div>}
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
