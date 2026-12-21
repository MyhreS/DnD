import { useState } from "react";
import { useCombatStore } from "@/features/play/store/combatStore";
import { useCharactersStore } from "@/features/play/store/charactersStore";
import type { Combatant, Game, HunterCard } from "@/types";
import type { CombatVitals } from "../lib/combatPresentation";
import { HunterDeathDialog } from "./HunterDeathDialog";
import { BattleEnemyPlan } from "./BattleEnemyPlan";
import { BattleMenu } from "./BattleMenu";

export function BattleRowMenu({
  combatant, game, vitals, hunterCard, dead, disabled, encounterCombatants, onAddDamage,
}: {
  combatant: Combatant;
  game: Game;
  vitals: CombatVitals;
  hunterCard?: HunterCard;
  dead: boolean;
  disabled: boolean;
  encounterCombatants: Combatant[];
  onAddDamage: (amount: number) => void;
}) {
  const patch = useCombatStore(state => state.patch);
  const remove = useCombatStore(state => state.remove);
  const reset = useCombatStore(state => state.resetMonster);
  const kill = useCharactersStore(state => state.killCharacter);
  const [dialog, setDialog] = useState<"death" | "plan" | null>(null);
  const [maxHpDraft, setMaxHpDraft] = useState("");
  const { name, id } = combatant;
  const hideHp = combatant.hideHp === true;
  const hideStats = combatant.hideStats === true;
  const monster = combatant.kind === "monster";
  const unknown = vitals.maxHp === null;

  async function confirmDeath(spendFavor: boolean) {
    if (!hunterCard || disabled) return;
    setDialog(null);
    if (await kill(hunterCard, game.id, spendFavor)) await patch(game.id, id, { defeated: true });
  }

  function setMaxHp(maxHp: number) {
    const damage = vitals.damageTaken ?? 0;
    setMaxHpDraft("");
    void patch(game.id, id, {
      maxHp, currentHp: maxHp - damage, damageTaken: null, defeated: damage >= maxHp,
      ...(combatant.baseStats ? { baseStats: { ...combatant.baseStats, maxHp } } : {}),
    });
  }

  return (
    <div className="battle-row-actions">
      <BattleMenu className="battle-row-menu" label={`More options for ${name}`} trigger={<span aria-hidden="true">•••</span>}>
        {close => <>
          <strong>{name}</strong>
          {monster && <>
            {unknown && <form onSubmit={event => {
              event.preventDefault();
              if (disabled || !maxHpDraft) return;
              close();
              setMaxHp(Number(maxHpDraft));
            }}>
              <input type="number" inputMode="numeric" required min="1" max="9999" placeholder="Max HP"
                aria-label={`Max HP for ${name}`} value={maxHpDraft} disabled={disabled}
                onChange={event => setMaxHpDraft(event.target.value)} />
              <button type="submit" disabled={disabled || !maxHpDraft}>Set</button>
            </form>}
            <button type="button" disabled={disabled || dead} onClick={() => { close(); onAddDamage(5); }}>Add 5 damage</button>
            <button type="button" disabled={disabled} aria-label={`Opponent and notes for ${name}`}
              onClick={() => { close(); setDialog("plan"); }}>Opponent &amp; notes…</button>
            <button type="button" disabled={disabled} aria-pressed={hideHp}
              onClick={() => { close(); void patch(game.id, id, { hideHp: !hideHp }); }}>{hideHp ? "Show HP" : "Hide HP"}</button>
            <button type="button" disabled={disabled} aria-pressed={hideStats}
              onClick={() => { close(); void patch(game.id, id, { hideStats: !hideStats }); }}>{hideStats ? "Show AC" : "Hide AC"}</button>
            <button type="button" disabled={disabled} onClick={() => { close(); void reset(game.id, id); }}>Reset stats</button>
            <button data-haptic="warning" type="button" className="battle-danger"
              aria-label={dead ? `Revive ${name}` : `Kill ${name}`} disabled={disabled}
              onClick={() => {
                close();
                void patch(game.id, id, unknown ? { defeated: !dead } : { currentHp: dead ? 1 : 0, defeated: !dead });
              }}>{dead ? "Revive" : "Kill enemy"}</button>
          </>}
          {hunterCard && !dead && <>
            {combatant.ac != null && <button type="button" disabled={disabled}
              onClick={() => { close(); void patch(game.id, id, { ac: null }); }}>Use sheet AC</button>}
            <button type="button" className="battle-danger" aria-label={`Mark ${name} dead`} disabled={disabled}
              onClick={() => { close(); setDialog("death"); }}>Mark dead…</button>
          </>}
          <button data-haptic="warning" className="battle-danger" type="button" disabled={disabled}
            onClick={() => { close(); void remove(game.id, id, game, encounterCombatants); }}>
            Remove {monster ? "enemy" : "Hunter"}
          </button>
        </>}
      </BattleMenu>
      {dialog === "plan" && monster && <BattleEnemyPlan gameId={game.id} enemy={combatant}
        combatants={encounterCombatants} disabled={disabled} onClose={() => setDialog(null)} />}
      {dialog === "death" && hunterCard && <HunterDeathDialog card={hunterCard} busy={disabled}
        onConfirm={spendFavor => void confirmDeath(spendFavor)} onClose={() => setDialog(null)} />}
    </div>
  );
}
