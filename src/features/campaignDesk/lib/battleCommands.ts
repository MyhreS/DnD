import { initiativeOrder } from "@/features/campaignDesk/battles/lib/battle";
import { combatVitals, encounterCombatants, hunterMadness } from "@/features/game/lib/combatPresentation";
import { enemyHealthChange } from "@/features/game/lib/enemyHealth";
import { useCombatStore } from "@/features/play/store/combatStore";
import type { Combatant, Game, HunterCard } from "@/types";
import { validBattleAction, type BattleAction } from "../../../../functions/src/battleVitals";

/** Private desk actions are bound to a single row and turn, never a list
 * position. A re-sort or a late write cannot transfer an edit to someone else. */
export function battleCommands(
  game: Game | null, uid: string, combatants: Combatant[], busy: boolean, cards: HunterCard[], end?: () => void,
) {
  if (!game || game.dmUid !== uid || game.status !== "active" || !game.combat?.active) return null;
  const gameId = game.id;
  const combat = game.combat;
  const rows = initiativeOrder(encounterCombatants(combatants, combat), combat);
  const row = combat.turnId ? rows.find(c => c.id === combat.turnId) : rows[0];
  if (!row) return null;
  const key = row.id;
  const monster = row.kind === "monster";
  const card = monster ? undefined : cards.find(c => c.id === row.characterId);

  function findTarget() {
    const store = useCombatStore.getState();
    if (busy || store.busy || store._publicView || store._gameId !== gameId) return;
    return store.combatants.find(c => c.id === key && (c.encounterId ?? 0) === combat.encounterId);
  }

  return {
    busy,
    /** Asks to end the battle; the caller confirms before anything is saved. */
    end,
    previous: async () => !busy && useCombatStore.getState().previousTurn(gameId, game, rows),
    next: async () => !busy && useCombatStore.getState().nextTurn(gameId, game, rows),
    target: {
      key, name: row.name, monster, conditions: row.conditions, conditionSince: row.conditionSince ?? {}, defeated: !!row.defeated,
      hpHidden: monster && row.hideHp === true,
      vitals: combatVitals(row, cards),
      madness: card && hunterMadness(card),
      notTonight: card?.notTonight === true,
      toggle: async (condition: string) => {
        const current = findTarget();
        return !!current && useCombatStore.getState().toggleCondition(gameId, current, condition, combat.round, combat);
      },
      adjust: async (action: BattleAction, points: number) => {
        const current = findTarget();
        if (!current || !validBattleAction(action, points)) return false;
        const store = useCombatStore.getState();
        if (current.kind === "pc") {
          return !!card && store.adjustHunter(gameId, combat, current, card, action, points);
        }
        if (action === "addMadness" || action === "removeMadness") return false;
        const vitals = combatVitals(current, []);
        if (action !== "heal" && points && (current.defeated || (vitals.currentHp ?? 1) <= 0)) return false;
        const change = enemyHealthChange(vitals, action, points);
        return !!change && store.patch(gameId, key, change, combat);
      },
    },
  };
}

export type BattleCommands = NonNullable<ReturnType<typeof battleCommands>>;
