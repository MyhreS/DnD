import { conditionName } from "@/data/conditions";
import { combatVitals, encounterCombatants, hunterMadness } from "@/features/game/lib/combatPresentation";
import { portraitLook } from "@/features/hunter/lib/papersheet";
import { isBloodied } from "@/lib/character";
import type { Combatant, Game, HunterCard } from "@/types";
import { hunterArt } from "@/world/hunterArt";
import { initiativeOrder, playerRow } from "../battles/lib/battle";
import type { PublicBattle, PublicFighter, PublicWound } from "../types";

/** A word for the HP the table can already see. Hidden HP gives no word. */
export function publicWound(health: PublicFighter["health"], defeated: boolean): PublicWound | undefined {
  if (defeated) return "down";
  if (!health) return undefined;
  const { current, max, damage } = health;
  if (current !== null && max !== null && max > 0) {
    if (current <= 0) return "down";
    if (current >= max) return "unhurt";
    if (current <= Math.floor(max / 4)) return "near-death";
    return isBloodied(current, max) ? "bloodied" : "hurt";
  }
  if (damage !== null) return damage > 0 ? "hurt" : "unhurt";
  return undefined;
}

/** The session screen never receives a private combatant, a character sheet
 * or a DM note. Every row first passes through the sanitized `playerRow`. */
export function publicBattle(game: Game | null, combatants: Combatant[], characters: HunterCard[]): PublicBattle | null {
  if (game?.status !== "active" || !game.combat?.active) return null;
  const combat = game.combat;
  const visible = initiativeOrder(encounterCombatants(combatants, combat).map(playerRow), combat);
  if (!visible.length || (combat.turnId && !visible.some((row) => row.id === combat.turnId))) return null;
  return {
    title: game.title,
    round: combat.round,
    activeIndex: Math.max(0, visible.findIndex((row) => row.id === combat.turnId)),
    rows: visible.map((row): PublicFighter => {
      const { currentHp, maxHp, tempHp, damageTaken, ac } = combatVitals(row, characters);
      const card = row.kind === "pc" ? characters.find(character => character.id === row.characterId) : undefined;
      const showHealth = (row.kind === "pc" || row.revealHp)
        && (currentHp !== null || damageTaken !== null || tempHp > 0);
      const health = showHealth ? { current: currentHp, max: maxHp, damage: damageTaken, temp: tempHp } : undefined;
      const defeated = row.defeated === true;
      const wound = publicWound(health, defeated);
      const look = card && hunterArt(portraitLook(card)?.id);
      return {
        id: row.id,
        kind: row.kind,
        name: row.name,
        initiative: row.initiative,
        conditions: row.conditions.map(id => {
          const since = row.conditionSince?.[id];
          return { name: conditionName(id), rounds: since ? Math.max(1, combat.round - since + 1) : null };
        }),
        defeated,
        ...(look && { look }),
        ...(health && { health }),
        ...(wound && { wound }),
        ...(card && { characterId: card.id, madness: hunterMadness(card), notTonight: card.notTonight === true }),
        ...(ac !== null && (row.kind === "pc" || row.revealStats) && { ac }),
      };
    }),
  };
}
