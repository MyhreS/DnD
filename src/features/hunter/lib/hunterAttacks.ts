// The Attacks page: every weapon a hunter carries, read as a roll guide —
// "To hit 1d20 + 5", "Damage 1d10 + 3 Piercing" — each with the breakdown of
// how it was worked out. The numbers come from the same helpers the sheet
// uses (weaponAttackParts, weaponBreakdown, weaponDamageBreakdown), so this
// page cannot disagree with the item page or the paper sheet.
import { abilityModifier, formatModifier } from "@/data/abilities";
import { getClass } from "@/data/classes";
import { WEAPON_FACTS, WEAPON_MASTERY_DESCRIPTIONS, WEAPON_PROPERTY_DESCRIPTIONS, type WeaponFacts } from "@/data/weapons";
import { featsOf, weaponAttackParts, withClassAbilityBonuses } from "@/lib/character";
import { resolvePack } from "@/lib/inventory";
import { computeSlots } from "@/lib/slots";
import type { AmmoDamage, HunterCard, HunterClass } from "@/types";
import { ammoDamageText, ammoSupply, isThrowable, loadedStack, thrownCount, type AmmoSupply } from "./attackSupplies";
import { weaponBreakdown, type Breakdown } from "./calculationBreakdowns";
import { weaponDamageBreakdown } from "./classBreakdowns";
import { isTrainedWeapon, weaponFactsFor } from "./trainedWeapons";
import { weaponDamageBonuses } from "./weaponDamageBonuses";
import { weaponBadgeBreakdown } from "./weaponTraining";
import { weaponMasteryStatus, type MasteryStatus } from "./weaponMastery";

export interface Roll {
  /** What to roll, e.g. "1d20 + 5" or "1d10 + 3". */
  text: string;
  breakdown: Breakdown | null;
}

export interface Rider {
  label: string;
  value: string;
  breakdown: Breakdown;
}

export interface WeaponAttack {
  /** Inventory line id (opens the item page), or "unarmed-strike". */
  id: string;
  name: string;
  qty: number;
  held: boolean;
  kind: string;
  proficient: boolean;
  /** Why the weapon is (or is not) trained, for its badge. A found weapon
   * with recorded numbers has none: the table already wrote its bonus. */
  training?: Breakdown;
  /** The ability the attack uses, abbreviated ("DEX"). */
  ability: string;
  toHit: Roll;
  damage: Roll;
  damageType: string;
  /** Versatile weapons held in two hands. */
  twoHanded?: string;
  /** Critical hit: the weapon dice twice, the modifier once ([page 43]). */
  critical?: string;
  /** "Range 100/400 ft" or "Reach 5 ft". */
  range: string;
  properties: string[];
  /** Only when the hunter has mastered this weapon. */
  mastery?: { name: string; effect: string };
  /** Mastery spelled out either way: the property, whether it is theirs, why. */
  masteryStatus?: MasteryStatus;
  ammo?: Array<{ name: string; count: number }>;
  /** Ammunition weapons: what it fires and the matching stacks (to Fire). */
  supply?: AmmoSupply;
  /** The loaded round's extra damage (Silver Bullets), when it has any. */
  ammoDamage?: { ammo: string; text: string; against?: string; againstShort?: string };
  /** Thrown weapons can be thrown from the card and picked up again. */
  throwable: boolean;
  /** How many of this weapon lie thrown, waiting to be picked up. */
  thrown: number;
  riders: Rider[];
  /** Heavy weapon below Strength / Dexterity 13: attacks at Disadvantage. */
  heavy: boolean;
  /** Numbers the DM recorded on a found weapon instead of the table. */
  recorded: boolean;
}

/** "1d10" + 3 → "1d10 + 3"; −1 → "1d10 − 1"; 0 → "1d10". */
export function withModifier(dice: string, mod: number): string {
  if (!mod) return dice;
  return `${dice} ${mod > 0 ? "+" : "−"} ${Math.abs(mod)}`;
}

/** "2d6" → "4d6": a critical hit rolls the weapon's damage dice twice. */
export function doubledDice(dice: string): string {
  return dice.replace(/(\d+)d(\d+)/g, (_, count: string, size: string) => `${Number(count) * 2}d${size}`);
}

/** "Ammunition (100/400; Bullet), Two-Handed" → ["Ammunition", "Two-Handed", "Range"],
 * the names the property glossary knows. */
export function propertyNames(properties: string): string[] {
  const names = Object.keys(WEAPON_PROPERTY_DESCRIPTIONS).filter((name) => name !== "Range" && new RegExp(`\\b${name}\\b`).test(properties));
  return /\(\d+\/\d+/.test(properties) ? [...names, "Range"] : names;
}

/** "Range 100/400 ft", "Reach 5 ft · Thrown 20/60 ft" — for the Attacks card. */
export function rangeLabel(facts: WeaponFacts): string {
  const range = /\((\d+)\/(\d+)/.exec(facts.properties);
  if (range && facts.attack === "Ranged") return `Range ${range[1]}/${range[2]} ft`;
  const reach = `Reach ${/\bReach\b/.test(facts.properties) ? 10 : 5} ft`;
  return range ? `${reach} · Thrown ${range[1]}/${range[2]} ft` : reach;
}

export function weaponRange(facts: WeaponFacts): { value: string; caption: string } {
  const range = /\((\d+)\/(\d+)/.exec(facts.properties);
  if (range && facts.attack === "Ranged") return { value: `${range[1]} ft`, caption: `Long range ${range[2]} ft` };
  const reach = /\bReach\b/.test(facts.properties) ? "10 ft" : "5 ft";
  return { value: reach, caption: range ? `Thrown ${range[1]}/${range[2]} ft` : "Melee reach" };
}

/** The class, subclass and feat damage riders that apply to this weapon,
 * from weaponDamageBonuses — Strength-only riders are dropped for ranged
 * weapons, Light / Heavy riders for weapons without those properties. */
export function weaponRiders(card: HunterCard, klass: HunterClass | undefined, facts: WeaponFacts) {
  if (!klass) return [];
  const light = /\bLight\b/.test(facts.properties);
  return weaponDamageBonuses(card, klass).filter((bonus) =>
    bonus.label !== "Ability modifier"
    && !(facts.attack === "Ranged" && /Blood-Tensed|Brutal Strike|Frenzy|Charger/.test(bonus.label))
    && !(bonus.label === "Off-hand Attack" && (!light || facts.attack === "Ranged"))
    && !(bonus.label === "Sharpshooter" && facts.attack !== "Ranged")
    && !(bonus.label === "Great Weapon Master" && !/Heavy/.test(facts.properties)));
}

function toHitRoll(card: HunterCard, name: string, facts: WeaponFacts): Roll {
  const parts = weaponAttackParts(card, facts);
  const base = weaponBreakdown(card, name, facts);
  const text = withModifier("1d20", parts.total);
  return { text, breakdown: { ...base, lines: [{ label: "Roll a d20", value: "1d20" }, ...base.lines], total: text, totalLabel: "Roll" } };
}

function damageRoll(card: HunterCard, name: string, facts: WeaponFacts): Roll {
  if (facts.category === "Unarmed") {
    // core-rulebook.txt: an Unarmed Strike deals 1 + Strength modifier
    // Bludgeoning damage, minimum 1.
    const str = abilityModifier(withStr(card));
    // Tavern Brawler (feats): 1d4 + Strength modifier instead, rerolling 1s.
    if (featsOf(card).includes("Tavern Brawler")) {
      const text = withModifier("1d4", str);
      return { text, breakdown: { title: `${name} damage`, lines: [{ label: "Tavern Brawler: Enhanced Unarmed Strike", value: "1d4" }, { label: "Strength modifier", value: formatModifier(str) }, { label: "Damage Rerolls: reroll a 1 on the d4", value: "" }], total: text, totalLabel: "Damage", note: "Tavern Brawler: deal 1d4 + your Strength modifier Bludgeoning damage instead of the normal Unarmed Strike damage. Once per turn on an Attack action hit you can also push the target 5 feet." } };
    }
    const total = String(Math.max(1, 1 + str));
    return { text: total, breakdown: { title: `${name} damage`, lines: [{ label: "Unarmed Strike", value: "1" }, { label: "Strength modifier", value: formatModifier(str) }, { label: "Minimum", value: "1" }], total, totalLabel: "Damage", note: "An Unarmed Strike deals 1 + your Strength modifier Bludgeoning damage, at least 1." } };
  }
  const parts = weaponAttackParts(card, facts);
  const text = withModifier(facts.damage, parts.abilityMod);
  const base = weaponDamageBreakdown(card, name, facts);
  const critical = withModifier(doubledDice(facts.damage), parts.abilityMod);
  return {
    text,
    breakdown: base && { ...base, lines: [...base.lines, { label: "Critical hit: weapon dice twice, modifier once", value: critical }], total: text },
  };
}

const withStr = (card: HunterCard) => withClassAbilityBonuses(card).abilities?.str ?? 10;
const withDex = (card: HunterCard) => withClassAbilityBonuses(card).abilities?.dex ?? 10;

function riderBreakdown(name: string, bonus: { label: string; value: string; detail: string }): Breakdown {
  return { title: bonus.label, lines: [{ label: `Adds to ${name}`, value: bonus.value }], total: bonus.value, totalLabel: "Adds", note: bonus.detail };
}

function attackFor(card: HunterCard, id: string, name: string, qty: number, held: boolean, facts: WeaponFacts): WeaponAttack {
  const klass = getClass(card.classId);
  const parts = weaponAttackParts(card, facts);
  const custom = (card.customItems ?? []).find((entry) => entry.id === id);
  const toHit = toHitRoll(card, name, facts);
  const damage = damageRoll(card, name, facts);
  const versatile = /Versatile \((\w+)\)/.exec(facts.properties)?.[1];
  const masteryStatus = weaponMasteryStatus(card, name, facts);
  const mastered = masteryStatus.mastered;
  const unarmed = facts.category === "Unarmed";
  const supply = ammoSupply(card, facts);
  const loaded = supply && loadedStack(card, id, supply);
  const baseDamage = custom?.damage ? { text: custom.damage, breakdown: recorded(name, "damage", custom.damage) } : damage;
  return {
    id, name, qty, held,
    kind: unarmed ? "Unarmed" : `${facts.category} ${facts.attack}`,
    proficient: parts.proficient,
    training: weaponBadgeBreakdown(card, name, facts),
    ability: parts.ability.slice(0, 3).toUpperCase(),
    toHit: custom?.attackBonus ? { text: custom.attackBonus, breakdown: recorded(name, "attack bonus", custom.attackBonus) } : toHit,
    damage: loaded?.damage ? withAmmoDamage(baseDamage, loaded.name, loaded.damage) : baseDamage,
    ammoDamage: loaded?.damage && { ammo: loaded.name, text: ammoDamageText(loaded.damage), against: loaded.damage.against, againstShort: loaded.damage.againstShort },
    damageType: facts.damageType,
    twoHanded: versatile ? withModifier(versatile, parts.abilityMod) : undefined,
    critical: unarmed ? undefined : withModifier(doubledDice(facts.damage), parts.abilityMod),
    range: rangeLabel(facts),
    properties: unarmed ? [] : [...(isTrainedWeapon(card, id) ? ["Deadly Rifleman upgrade"] : []), ...propertyNames(facts.properties)],
    mastery: mastered ? { name: facts.mastery, effect: WEAPON_MASTERY_DESCRIPTIONS[facts.mastery] ?? "" } : undefined,
    masteryStatus: unarmed ? undefined : masteryStatus,
    ammo: supply?.stacks.map(({ name, count }) => ({ name, count })),
    supply,
    throwable: isThrowable(facts),
    thrown: thrownCount(card, id),
    riders: unarmed ? [] : weaponRiders(card, klass, facts).map((bonus) => ({ label: bonus.label, value: bonus.value, breakdown: riderBreakdown(name, bonus) })),
    heavy: /Heavy/.test(facts.properties) && (facts.attack === "Melee" ? withStr(card) < 13 : withDex(card) < 13),
    recorded: !!(custom?.attackBonus || custom?.damage),
  };
}

/** The loaded round's extra damage joins the damage breakdown, with its rule. */
function withAmmoDamage(roll: Roll, ammo: string, extra: AmmoDamage): Roll {
  if (!roll.breakdown) return roll;
  const when = extra.against ? ` against ${extra.against}` : "";
  const line = { label: `${ammo}${when}${extra.note ? `, ${extra.note}` : ""} (${extra.source})`, value: ammoDamageText(extra) };
  return { ...roll, breakdown: { ...roll.breakdown, lines: [...roll.breakdown.lines, line] } };
}

/** "1d10 + 2 Piercing · vs Dreadblood / silver-weak: +4d6 Acid" — the damage
 * line as read across the table, with the loaded round's extra. */
export function damageSummary(attack: Pick<WeaponAttack, "damage" | "damageType" | "ammoDamage">): string {
  const base = [attack.damage.text, attack.damageType].filter(Boolean).join(" ");
  if (!attack.ammoDamage) return base;
  const target = attack.ammoDamage.againstShort ?? attack.ammoDamage.against;
  return `${base} · ${target ? `vs ${target}: ` : ""}${attack.ammoDamage.text}`;
}

function recorded(name: string, what: string, value: string): Breakdown {
  return { title: `${name} ${what}`, lines: [{ label: "Recorded when the weapon was found", value }], total: value, note: "This weapon's numbers were written down by the table, so the sheet uses them as they are." };
}

/** Average of the dice in "1d10 + 3" (the dice only), for ordering. */
function averageDamage(attack: WeaponAttack): number {
  return [...attack.damage.text.matchAll(/(\d+)d(\d+)/g)].reduce((sum, [, count, size]) => sum + Number(count) * (Number(size) + 1) / 2, 0);
}

/** A found weapon outside the weapons table: only the numbers the table wrote down. */
function recordedAttack(id: string, name: string, qty: number, held: boolean, custom: { attackBonus?: string; damage?: string; weaponNotes?: string }): WeaponAttack {
  return {
    id, name, qty, held, kind: "Found weapon", proficient: true, ability: "",
    toHit: { text: custom.attackBonus || "—", breakdown: custom.attackBonus ? recorded(name, "attack bonus", custom.attackBonus) : null },
    damage: { text: custom.damage || "—", breakdown: custom.damage ? recorded(name, "damage", custom.damage) : null },
    damageType: "", range: custom.weaponNotes ?? "", properties: [], riders: [], heavy: false, recorded: true, throwable: false, thrown: 0,
  };
}

/** Every weapon the hunter carries — weapons in hand first — and then the
 * Unarmed Strike every hunter can make. */
export function weaponAttacks(card: HunterCard): WeaponAttack[] {
  const placements = computeSlots(card).placements;
  const attacks = resolvePack(card).flatMap(({ item, qty }) => {
    const facts = weaponFactsFor(card, item.id);
    const held = (placements[item.id] ?? []).some(({ label }) => /^Hand/.test(label));
    if (facts && facts.category !== "Unarmed") return [attackFor(card, item.id, item.name, qty, held, facts)];
    const custom = (card.customItems ?? []).find((entry) => entry.id === item.id);
    return item.category === "Weapon" && (custom?.attackBonus || custom?.damage) ? [recordedAttack(item.id, item.name, qty, held, custom)] : [];
  });
  // In hand first, then the hardest-hitting: the first row is the weapon the
  // Vitals page shows.
  attacks.sort((a, b) => Number(b.held) - Number(a.held) || averageDamage(b) - averageDamage(a));
  return [...attacks, attackFor(card, "unarmed-strike", "Unarmed Strike", 1, false, WEAPON_FACTS["unarmed-strike"])];
}
