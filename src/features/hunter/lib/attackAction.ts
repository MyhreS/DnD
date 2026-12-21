// How many attacks one Attack action makes for this hunter: Extra Attack
// (Scout, Bloodbound 5, Warbringer 6) or the Zealot's Rite and Blade (5).
import { getClass } from "@/data/classes";
import type { HunterCard } from "@/types";
import { classAbilitiesThroughLevel } from "./classAbilityChoices";

const EXTRA_ATTACK = /^(Extra Attack|Rite and Blade)$/;

export function attackAction(card: HunterCard): { attacks: number; source: string } {
  const klass = getClass(card.classId);
  if (!klass) return { attacks: 1, source: "" };
  const feature = classAbilitiesThroughLevel(klass, card.subclassId, card.level || 1).find((entry) => EXTRA_ATTACK.test(entry.name));
  return feature ? { attacks: 2, source: `${feature.name}, level ${feature.level}` } : { attacks: 1, source: "" };
}
