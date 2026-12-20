import { SessionDialog } from "./SessionDialog";
import { useState, type FormEvent } from "react";
import type { EnemyStats, EnemyTemplate } from "@/types";

export function EnemyEditorDialog({
  template,
  busy,
  canAddToBattle,
  onSave,
  onClose,
}: {
  template: EnemyTemplate | null;
  busy: boolean;
  canAddToBattle: boolean;
  /** `saveToLibrary` false adds a one-off enemy to the battle without keeping it. */
  onSave: (stats: EnemyStats, addToBattle: boolean, saveToLibrary: boolean) => Promise<void>;
  onClose: () => void;
}) {
  const [name, setName] = useState(template?.name ?? "");
  // Blank means unknown: the battle then tallies damage instead of HP.
  const [maxHp, setMaxHp] = useState(template ? (template.maxHp == null ? "" : String(template.maxHp)) : "");
  const [initiative, setInitiative] = useState(String(template?.initiative ?? 10));
  const [ac, setAc] = useState(template?.ac == null ? "" : String(template.ac));
  const [note, setNote] = useState(template?.note ?? "");
  const [hideHp, setHideHp] = useState(template?.revealHp !== true);
  const [revealStats, setRevealStats] = useState(template?.revealStats ?? false);
  const [addToBattle, setAddToBattle] = useState(false);

  function stats(): EnemyStats | null {
    const cleanName = name.trim().slice(0, 80);
    if (!cleanName) return null;
    const hp = Number.parseInt(maxHp, 10);
    return {
      name: cleanName,
      maxHp: Number.isFinite(hp) && hp > 0 ? Math.min(9999, hp) : null,
      initiative: Math.min(99, Math.max(-99, Number.parseInt(initiative, 10) || 0)),
      ac: ac.trim() ? Math.min(99, Math.max(0, Number.parseInt(ac, 10) || 0)) : null,
      note: note.trim().slice(0, 240) || null,
      revealHp: !hideHp,
      revealStats,
    };
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    const next = stats();
    if (next) await onSave(next, addToBattle, true);
  }

  async function addOnce(button: HTMLButtonElement) {
    if (!button.form?.reportValidity()) return;
    const next = stats();
    if (next) await onSave(next, true, false);
  }

  return (
    <SessionDialog className="battle-modal" titleId="enemy-editor-title" onClose={onClose} busy={busy}>
      <form className="game-dialog battle-editor" onSubmit={submit}>
        <header><div><p className="eyebrow">Bestiary · DM only</p><h2 id="enemy-editor-title">{template ? "Edit enemy" : "New enemy"}</h2></div><button className="game-dialog-close" type="button" disabled={busy} onClick={onClose} aria-label="Close">×</button></header>
        <div className="battle-dialog-body">
          <p className="game-note">Leave Max HP blank to tally damage. You can set it later without losing the tally.</p>
          <div className="battle-enemy-fields">
            <label className="game-field"><span>Name</span><input className="input" value={name} maxLength={80} onChange={(event) => setName(event.target.value)} autoFocus /></label>
            <label className="game-field"><span>Max HP</span><input className="input" type="number" min="1" max="9999" value={maxHp} onChange={(event) => setMaxHp(event.target.value)} placeholder="Unknown" /></label>
            <label className="game-field"><span>Initiative</span><input className="input" type="number" min="-99" max="99" value={initiative} onChange={(event) => setInitiative(event.target.value)} /></label>
            <label className="game-field"><span>AC</span><input className="input" type="number" min="0" max="99" value={ac} onChange={(event) => setAc(event.target.value)} placeholder="—" /></label>
            <label className="game-field"><span>Private notes</span><textarea className="input" rows={2} value={note} maxLength={240} onChange={(event) => setNote(event.target.value)} placeholder="Attacks, damage, or reminders" /></label>
          </div>
          <fieldset>
            <legend>Player visibility</legend>
            <label className="game-check"><input type="checkbox" checked={hideHp} onChange={(event) => setHideHp(event.target.checked)} /><span>Hide exact HP from players</span></label>
            <label className="game-check"><input type="checkbox" checked={revealStats} onChange={(event) => setRevealStats(event.target.checked)} /><span>Show AC to players</span></label>
          </fieldset>
          {canAddToBattle && <label className="game-check"><input type="checkbox" checked={addToBattle} onChange={(event) => setAddToBattle(event.target.checked)} /><span>Add to the current battle after saving</span></label>}
        </div>
        <footer>
          <button className="btn btn-ghost" type="button" disabled={busy} onClick={onClose}>Cancel</button>
          {canAddToBattle && !template && <button className="btn btn-ghost" type="button" disabled={busy || !name.trim()}
            onClick={event => void addOnce(event.currentTarget)}>Add to battle only</button>}
          <button className="btn btn-primary" type="submit" disabled={busy || !name.trim()}>Save enemy</button>
        </footer>
      </form>
    </SessionDialog>
  );
}
