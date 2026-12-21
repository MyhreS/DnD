// Which weapons a hunter is trained (proficient) with, and where that comes
// from: the class table ([page 31]), plus Martial weapons from the Hunter
// Zealot's Zealot Training or the Martial Weapon Training feat. The attack
// maths (weaponAttackParts) reads the same proficiency text, so the badge on a
// weapon and its to-hit bonus cannot disagree.
import { getClass, isZealot } from "@/data/classes";
import { featsOf, isWeaponProficient, proficiencyBonus, weaponProficienciesOf } from "@/lib/character";
import type { HunterCard } from "@/types";
import type { Breakdown } from "./calculationBreakdowns";

export interface WeaponTraining {
  /** "Simple and Martial weapons". */
  summary: string;
  sources: Array<{ source: string; grants: string }>;
}

export function weaponTraining(card: HunterCard): WeaponTraining {
  const klass = getClass(card.classId);
  if (!klass) return { summary: "Choose a class", sources: [] };
  const sources = [{ source: `${klass.title} class`, grants: klass.weaponProficiencies }];
  if (isZealot(card)) sources.push({ source: "Hunter Zealot: Zealot Training", grants: "Martial weapons" });
  if (featsOf(card).includes("Martial Weapon Training")) sources.push({ source: "Martial Weapon Training feat", grants: "Martial weapons" });
  return { summary: weaponProficienciesOf(card), sources };
}

/** Whether this hunter is proficient with one weapon, and why: the class
 * table, Zealot Training, the Martial Weapon Training feat — or which line of
 * the class table leaves it out. */
export function weaponProficiency(card: HunterCard, facts: { category?: string; properties: string }): { proficient: boolean; why: string } {
  if (facts.category === "Unarmed") return { proficient: true, why: "Every hunter" };
  const klass = getClass(card.classId);
  if (!klass) return { proficient: true, why: "Choose a class" };
  if (isWeaponProficient(klass.weaponProficiencies, facts)) return { proficient: true, why: `${klass.name} class` };
  if (isWeaponProficient(weaponProficienciesOf(card), facts)) {
    return { proficient: true, why: isZealot(card) ? "Zealot Training (Hunter Zealot)" : "Martial Weapon Training feat" };
  }
  const restriction = /martial weapons with the ([^.]+?) propert/i.exec(klass.weaponProficiencies)?.[1];
  return { proficient: false, why: restriction ? `${klass.name}: Martial only if ${restriction}` : `${klass.name}: ${klass.weaponProficiencies} only` };
}

/** "Martial Ranged", "Simple Melee", "Unarmed". */
export function weaponKind(facts: { category?: string; attack: string }): string {
  return facts.category === "Unarmed" ? "Unarmed" : `${facts.category} ${facts.attack}`;
}

/** The whole training, for the Attacks page's "Weapon training" line. */
export function weaponTrainingBreakdown(card: HunterCard): Breakdown {
  const training = weaponTraining(card);
  return {
    title: "Weapon proficiency",
    lines: training.sources.map(({ source, grants }) => ({ label: source, value: grants })),
    total: training.summary,
    totalLabel: "Proficient with",
    note: "Proficient weapons add your Proficiency Bonus to attack rolls. Anyone can use any weapon; without proficiency you just leave the bonus off ([page 12]).",
  };
}

/** One weapon's Proficient / Not proficient badge, explained. */
export function weaponBadgeBreakdown(card: HunterCard, name: string, facts: { category?: string; attack: string; properties: string }): Breakdown {
  const { proficient, why } = weaponProficiency(card, facts);
  const prof = proficiencyBonus(card.level || 1);
  return {
    title: `${name}: ${proficient ? "proficient" : "not proficient"}`,
    lines: [
      { label: "This weapon", value: weaponKind(facts) },
      { label: "You are proficient with", value: weaponProficienciesOf(card) || "—" },
      { label: proficient ? "From" : "Why not", value: why },
      { label: "Proficiency Bonus to hit", value: proficient ? `+${prof}` : "+0" },
    ],
    total: proficient ? "Proficient" : "Not proficient",
    totalLabel: "You are",
    note: proficient
      ? "You are proficient with this weapon, so your Proficiency Bonus is added to its attack rolls ([page 12])."
      : "You are not proficient with this weapon. You can still attack with it, but you do not add your Proficiency Bonus to hit ([page 12]).",
  };
}
