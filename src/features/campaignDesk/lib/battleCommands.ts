import { initiativeOrder } from "@/features/campaignDesk/battles/lib/battle";
import { combatVitals, encounterCombatants } from "@/features/game/lib/combatPresentation";
import { enemyHealthChange, type EnemyHealthAction } from "@/features/game/lib/enemyHealth";
import { useCombatStore } from "@/features/play/store/combatStore";
import type { Combatant, Game } from "@/types";

/** The local DM window gets actions in the same order as the public projection.
 * It never needs a sheet, an enemy's private stats, a note or a write endpoint. */
export function battleCommands(game: Game | null, uid: string, combatants: Combatant[], busy: boolean) {
  if (!game || game.dmUid !== uid || game.status !== "active" || !game.combat?.active) return null;
  const gameId = game.id;
  const combat = game.combat;
  const rows = initiativeOrder(encounterCombatants(combatants, combat));
  if (!rows.length) return null;

  function findTarget(id: string) {
    const store = useCombatStore.getState();
    if (busy || store.busy || store._publicView || store._gameId !== gameId) return;
    return store.combatants.find(row => row.id === id && (row.encounterId ?? 0) === combat.encounterId);
  }

  return {
    busy,
    previous: async () => !busy && useCombatStore.getState().previousTurn(gameId, game, rows),
    next: async () => !busy && useCombatStore.getState().nextTurn(gameId, game, rows),
    targets: rows.map(row => ({
      key: row.id,
      conditions: row.conditions,
      toggle: async (condition: string) => {
        const current = findTarget(row.id);
        return !!current && useCombatStore.getState().toggleCondition(gameId, current, condition, combat.round);
      },
      health: row.kind === "monster" ? async (action: EnemyHealthAction, amount: number) => {
        const current = findTarget(row.id);
        if (current?.kind !== "monster" || !Number.isSafeInteger(amount) || amount <= 0) return false;
        const vitals = combatVitals(current, []);
        if (action !== "heal" && (current.defeated || (vitals.currentHp ?? 1) <= 0)) return false;
        const change = enemyHealthChange(vitals, action, amount);
        return !!change && useCombatStore.getState().patch(gameId, current.id, change);
      } : undefined,
    })),
  };
}

export type BattleCommands = NonNullable<ReturnType<typeof battleCommands>>;
