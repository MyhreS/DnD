import { useCombatStore } from "@/features/play/store/combatStore";
import type { Combatant, Game, HunterCard } from "@/types";
import { combatVitals } from "../lib/combatPresentation";
import { enemyHealthChange, type EnemyHealthAction } from "../lib/enemyHealth";

/** Players keep their own HP on the Hunter sheet. The DM manages enemies. */
export function useBattleRowHealth({ combatant, characters, game }: {
  combatant: Combatant;
  characters: HunterCard[];
  game: Game;
}) {
  const patch = useCombatStore((state) => state.patch);
  const vitals = combatVitals(combatant, characters);

  function apply(action: EnemyHealthAction, amount: number) {
    if (combatant.kind !== "monster") return;
    const change = enemyHealthChange(vitals, action, amount);
    if (change) void patch(game.id, combatant.id, change);
  }

  return {
    vitals,
    damageBy: (amount: number) => apply("damage", amount),
    healBy: (amount: number) => apply("heal", amount),
    setTemp: (amount: number) => apply("temporary", amount),
  };
}
