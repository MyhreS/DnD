import { conditionName } from "@/data/conditions";
import { combatVitals, encounterCombatants } from "@/features/game/lib/combatPresentation";
import type { Combatant, Game, HunterCard } from "@/types";
import { initiativeOrder, playerRow } from "../battles/lib/battle";
import type { PublicBattle } from "../types";

/** The TV never receives a private combatant, a character sheet or a DM note. */
export function publicBattle(game: Game | null, combatants: Combatant[], characters: HunterCard[]): PublicBattle | null {
  if (game?.status !== "active" || !game.combat?.active) return null;
  const combat = game.combat;
  const visible = initiativeOrder(encounterCombatants(combatants, combat).map(playerRow));
  if (!visible.length || (combat.turnId && !visible.some((row) => row.id === combat.turnId))) return null;
  return {
    title: game.title,
    round: combat.round,
    activeIndex: Math.max(0, visible.findIndex((row) => row.id === combat.turnId)),
    rows: visible.map((row) => {
      const { currentHp, maxHp, tempHp, damageTaken, ac } = combatVitals(row, characters);
      const hp = currentHp !== null && maxHp !== null ? currentHp + " / " + maxHp + (tempHp ? " +" + tempHp : "")
        : damageTaken !== null ? damageTaken + " damage" : undefined;
      return {
        name: row.name,
        initiative: row.initiative,
        conditions: [...row.conditions.map(conditionName), ...(row.defeated ? ["Defeated"] : [])],
        ...(hp !== undefined && (row.kind === "pc" || row.revealHp) && { hp }),
        ...(ac !== null && (row.kind === "pc" || row.revealStats) && { ac }),
      };
    }),
  };
}
