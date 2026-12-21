// Weapon Mastery, spelled out: how many kinds of weapon this hunter may
// master (class feature + Weapon Master feat), which they chose, and for
// any one weapon whether its mastery property is theirs to use — with the
// reasons, so the Attacks page never leaves it silent.
import { getClass } from "@/data/classes";
import { ITEMS } from "@/data/items";
import { WEAPON_FACTS, WEAPON_MASTERY_DESCRIPTIONS, type WeaponFacts } from "@/data/weapons";
import { featsOf, isWeaponProficient } from "@/lib/character";
import type { HunterCard, Item, LevelFeature } from "@/types";
import type { Breakdown } from "./calculationBreakdowns";

const WORDS: Record<string, number> = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6 };

export interface MasteryAllowance {
  /** The class's Weapon Mastery feature, once the hunter has reached it. */
  feature?: LevelFeature;
  /** The level the class gains Weapon Mastery (even if not yet reached). */
  classLevel?: number;
  className?: string;
  classCount: number;
  /** +1 from the Weapon Master feat (feats: "one kind of Simple or Martial weapon"). */
  featCount: number;
  count: number;
  /** Weapon names chosen (sheetAutomation.weaponMasteries). */
  chosen: string[];
  /** Weapons the hunter may choose from. */
  weapons: Item[];
}

/** core-rulebook.txt [page 63]: mastery over "weapons of your choice with
 * which you have proficiency"; the count is the class table's Weapon
 * Mastery column, or the number written in the feature. A "Melee weapons"
 * feature narrows the choice ([page 87]). */
export function masteryAllowance(card: HunterCard): MasteryAllowance {
  const klass = getClass(card.classId);
  const classFeature = klass?.features?.find((feature) => feature.name === "Weapon Mastery");
  const feature = classFeature && classFeature.level <= card.level ? classFeature : undefined;
  const word = feature?.text.match(/mastery properties of (two|three|four|five|six)/i)?.[1]?.toLowerCase();
  const fromTable = Number(klass?.progression.find((row) => row.level === card.level)?.extras["Weapon Mastery"] ?? 0);
  const classCount = feature ? fromTable || (word ? WORDS[word] ?? 0 : 0) : 0;
  const featCount = featsOf({ backgroundId: card.backgroundId, feats: card.feats ?? [] }).includes("Weapon Master") ? 1 : 0;
  const weapons = ITEMS.filter((item) => {
    if (item.category !== "Weapon") return false;
    const facts = WEAPON_FACTS[item.id];
    if (!facts) return false;
    if (klass && !isWeaponProficient(klass.weaponProficiencies, facts)) return false;
    if (/Melee weapons/i.test(feature?.text ?? "")) return facts.attack === "Melee";
    return true;
  });
  return {
    feature,
    classLevel: classFeature?.level,
    className: klass?.name,
    classCount,
    featCount,
    count: classCount + featCount,
    chosen: card.sheetAutomation?.weaponMasteries ?? [],
    weapons,
  };
}

const masteryOf = (name: string) => WEAPON_FACTS[ITEMS.find((item) => item.name === name)?.id ?? ""]?.mastery;

/** "Hunter Rifle (Slow), Longsword (Sap) · 2 of 2", or why there is none. */
export function masterySummary(card: HunterCard): { text: string; open: number; allowance: MasteryAllowance } {
  const allowance = masteryAllowance(card);
  const { chosen, count } = allowance;
  const open = Math.max(0, count - chosen.length);
  if (!count) {
    const text = allowance.classLevel
      ? `${allowance.className} gains Weapon Mastery at level ${allowance.classLevel}`
      : "Your class has no Weapon Mastery";
    return { text, open, allowance };
  }
  const list = chosen.map((name) => {
    const property = masteryOf(name);
    return property && property !== "—" ? `${name} (${property})` : name;
  });
  return { text: `${list.length ? list.join(", ") : "None chosen yet"} · ${chosen.length} of ${count}`, open, allowance };
}

/** The badge beside "Proficient ✓": "Mastery: Slow ✓" or "No mastery". */
export function masteryBadge(mastered: boolean, property: string | null): string {
  return mastered && property ? `Mastery: ${property} ✓` : "No mastery";
}

/** Mastered or not, for a weapon on an item row or page (by catalog id or name). */
export function weaponMasteryTag(card: HunterCard, name: string, facts: Pick<WeaponFacts, "mastery">): { mastered: boolean; property: string | null; label: string } {
  const property = facts.mastery && facts.mastery !== "—" ? facts.mastery : null;
  const mastered = !!property && (card.sheetAutomation?.weaponMasteries ?? []).includes(name);
  return { mastered, property, label: masteryBadge(mastered, property) };
}

export interface MasteryStatus {
  /** The weapon's mastery property ("Slow"), or null when it has none. */
  property: string | null;
  mastered: boolean;
  effect: string;
  breakdown: Breakdown;
}

/** Whether this weapon's mastery property is the hunter's to use, and why. */
export function weaponMasteryStatus(card: HunterCard, name: string, facts: Pick<WeaponFacts, "mastery">): MasteryStatus {
  const allowance = masteryAllowance(card);
  const property = facts.mastery && facts.mastery !== "—" ? facts.mastery : null;
  const mastered = !!property && allowance.chosen.includes(name);
  const effect = property ? WEAPON_MASTERY_DESCRIPTIONS[property] ?? "" : "";
  const lines: Breakdown["lines"] = [
    { label: `${name}'s mastery property (weapons table, page 111)`, value: property ?? "None" },
  ];
  if (allowance.feature) lines.push({ label: `${allowance.className} Weapon Mastery (level ${allowance.feature.level})`, value: `${allowance.classCount} kinds` });
  else if (allowance.classLevel) lines.push({ label: `${allowance.className} gains Weapon Mastery at level ${allowance.classLevel}`, value: "Not yet" });
  else lines.push({ label: `${allowance.className ?? "Your class"} has no Weapon Mastery feature`, value: "—" });
  if (allowance.featCount) lines.push({ label: "Weapon Master feat", value: "+1 kind" });
  if (allowance.count) lines.push({ label: `Chosen: ${allowance.chosen.join(", ") || "none yet"}`, value: `${allowance.chosen.length} of ${allowance.count}` });
  const elite = card.subclassId === "marksman" && card.level >= 7 && /Rifle/.test(name) && !mastered;
  const why = !property ? "This weapon has no mastery property."
    : mastered ? `You chose ${name}, so you can use its ${property} property: ${effect}`
    : allowance.count ? `${name} is not one of your chosen weapons, so its ${property} property is not yours to use. You can change your choices after a Long Rest.`
    : "You need a Weapon Mastery feature (or the Weapon Master feat) to use mastery properties.";
  return {
    property,
    mastered,
    effect,
    breakdown: {
      title: `${name} mastery`,
      lines,
      total: mastered ? `${property} ✓` : "No mastery",
      totalLabel: "Mastery",
      note: elite ? `${why} Elite Rifleman: before an attack with your Trained Hunter's Rifle you may spend 1 Hunter's Mark to gain its mastery for that attack.` : why,
    },
  };
}
