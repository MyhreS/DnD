import { useState, type FormEvent } from "react";
import { useCombatStore } from "@/features/play/store/combatStore";
import type { Combatant } from "@/types";
import { SessionDialog } from "./SessionDialog";
import { RealmSelect } from "@/components/RealmSelect";

/** A private adjustment to this opponent only. The saved encounter and
 * bestiary stay intact if the fight develops differently than planned. */
export function BattleEnemyPlan({ gameId, enemy, combatants, disabled, onClose }: {
  gameId: string;
  enemy: Combatant;
  combatants: Combatant[];
  disabled: boolean;
  onClose: () => void;
}) {
  const patch = useCombatStore(state => state.patch);
  const [original] = useState({ targetId: enemy.targetId, note: enemy.note });
  const [targetId, setTargetId] = useState(enemy.targetId ?? "");
  const [note, setNote] = useState(enemy.note ?? "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const hunters = combatants.filter(row => row.kind === "pc" && row.characterId);
  const absent = targetId && !hunters.some(row => row.characterId === targetId);
  const changed = !saving && (enemy.targetId !== original.targetId || enemy.note !== original.note);
  const blocked = disabled || saving || changed;

  async function save(event: FormEvent) {
    event.preventDefault();
    if (blocked) return;
    setSaving(true);
    const ok = await patch(gameId, enemy.id, { targetId: absent ? null : targetId || null, note: note.trim() || null });
    if (ok) onClose();
    else {
      setSaving(false);
      setError(useCombatStore.getState().error ?? "Couldn’t save this opponent. Try again.");
    }
  }

  return (
    <SessionDialog className="battle-modal" titleId="battle-plan-title" onClose={onClose} busy={saving}>
      <form className="game-dialog battle-plan" onSubmit={save}>
        <header>
          <div><p className="eyebrow">DM only · This battle</p><h2 id="battle-plan-title">{enemy.name}</h2></div>
          <button className="game-dialog-close" type="button" aria-label="Close" disabled={saving} onClick={onClose}>×</button>
        </header>
        <div className="battle-dialog-body">
          <div className="game-field">
            <label htmlFor="battle-opponent">Opponent</label>
            <RealmSelect id="battle-opponent" className="input" value={absent ? "" : targetId} disabled={blocked}
              onChange={event => setTargetId(event.target.value)}>
              <option value="">Whole party</option>
              {hunters.map(row => <option key={row.id} value={row.characterId!}>{row.name}</option>)}
            </RealmSelect>
          </div>
          {absent && <p>This Hunter has left the battle. Choose another or face the whole party.</p>}
          <div className="game-field">
            <label htmlFor="battle-private-notes">Private notes</label>
            <textarea id="battle-private-notes" className="input" rows={4} maxLength={240} value={note} disabled={blocked}
              onChange={event => setNote(event.target.value)} placeholder="Attacks, damage or reminders" />
          </div>
          {(changed || error) && <p role="alert">{changed ? "Updated elsewhere. Reopen these notes before editing." : error}</p>}
        </div>
        <footer>
          <button type="button" className="btn btn-ghost" disabled={saving} onClick={onClose}>Cancel</button>
          <button type="submit" className="btn btn-primary" disabled={blocked}>{saving ? "Saving…" : "Save changes"}</button>
        </footer>
      </form>
    </SessionDialog>
  );
}
