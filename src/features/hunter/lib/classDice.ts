// The class features a hunter spends in a fight (dice, uses, bonuses), at their current level: the die
// (from the class Features table, which grows with level), how many uses
// they have and how they come back, and every way they can spend it
// (CLASS_DIE_RULES via classDieUses). Uses come from classResources(), so the
// counters on Resources and the numbers here are the same.
import { abilityModifier, formatModifier } from "@/data/abilities";
import type { ClassDieKey } from "@/data/classDieUses";
import { getClass } from "@/data/classes";
import type { HunterCard } from "@/types";
import type { Breakdown } from "./calculationBreakdowns";
import { classBreakdownFor } from "./classBreakdowns";
import { classResources, type ClassResource } from "./characterAutomation";
import { classDieUses, type ClassDieUses } from "./classDieUses";

export interface ClassDie {
  key: ClassDieKey;
  label: string;
  /** What to roll or add, e.g. "+3d6", "1d8", "+2" or "3" — not always a die. */
  roll: string;
  /** What `roll` is: "Die", "Extra damage", "Damage bonus", "Strain Level"… */
  caption: string;
  /** "9 per Short or Long Rest", "Once per turn"… */
  uses: string;
  /** How the count is worked out, e.g. "Wisdom +3 × 3". */
  usesDetail?: string;
  detail: string;
  breakdown: Breakdown | null;
  /** Every way to spend the die at this level, and how it comes back. */
  actions: ClassDieUses;
}

const levelOf = (card: HunterCard) => Math.max(1, Math.min(20, card.level || 1));

function tableBreakdown(title: string, level: number, column: string, value: string, page: number, note: string, extra: Breakdown["lines"] = []): Breakdown {
  return { title, lines: [{ label: "Your level", value: String(level) }, { label: `${column} column ([page ${page}])`, value }, ...extra], total: value, totalLabel: "Roll", note };
}

export function classDice(card: HunterCard): ClassDie[] {
  const klass = getClass(card.classId);
  if (!klass) return [];
  const level = levelOf(card);
  const extras = klass.progression.find((row) => row.level === level)?.extras ?? {};
  const resources = classResources(card);
  const usesOf = (key: string) => resources.find((entry) => entry.key === key);
  const resourceBreakdown = (key: string) => classBreakdownFor(card, `resource:${key}`) ?? null;
  const dice: ClassDie[] = [];
  const add = (key: ClassDieKey, { count, resource, ...die }: Omit<ClassDie, "key" | "actions" | "uses"> & { count?: number | string; resource?: ClassResource }) => {
    const actions = classDieUses(card, key);
    const total = count ?? resource?.max;
    const uses = actions.per === "turn" ? "Once per turn" : total === undefined ? "—" : `${total} per ${actions.per}`;
    dice.push({ ...die, key, uses, usesDetail: die.usesDetail ?? resource?.reason, actions });
  };
  if (klass.id === "scout") {
    // Hunter's Mark [page 56]: +1d6 on every hit against the quarry; d10 at 20.
    const die = level >= 20 ? "1d10" : "1d6";
    const marks = extras["Hunter's Mark"] ?? "4";
    add("hunters-mark", { label: "Hunter's Mark", roll: `+${die}`, caption: "Extra damage", count: `${marks} marks`, usesDetail: `${klass.title} table, level ${level}`, detail: "Bonus Action. Extra damage whenever you hit the marked creature with an attack roll.",
      breakdown: tableBreakdown("Hunter's Mark", level, "Hunter Scout Features table, Hunter's Mark", `${marks} marks`, 56, "Each hit against your quarry deals an extra 1d6 (1d10 from level 20).", [{ label: "Damage die", value: die }]) });
    const tireless = usesOf("tireless");
    if (tireless) add("tireless", { label: "Tireless", caption: "Temporary HP", roll: `1d8 ${formatModifier(abilityModifier(card.abilities.wis))}`, resource: tireless, detail: "Gain that many Temporary Hit Points.", breakdown: resourceBreakdown("tireless") });
  }
  if (klass.id === "stalker") {
    const sneak = extras["Sneak Attack"] ?? "1d6";
    add("sneak-attack", { label: "Sneak Attack", caption: "Extra damage", roll: `+${sneak}`, detail: "With a Finesse or Ranged weapon when you have Advantage, or an ally is next to the target.",
      breakdown: tableBreakdown("Sneak Attack", level, "Hunter Stalker Features table, Sneak Attack", sneak, 63, "Add the dice to one weapon hit per turn when its conditions are met.") });
  }
  if (klass.id === "bloodbound") {
    const bonus = extras["Blood Frenzy Damage"] ?? "2";
    const frenzy = usesOf("frenzy");
    add("blood-frenzy", { label: "Blood Frenzy", roll: `+${bonus}`, caption: "Damage bonus", resource: frenzy, detail: "While active: +damage on Strength hits, Resistance to Bludgeoning, Piercing and Slashing.",
      breakdown: tableBreakdown("Blood Frenzy damage", level, "Hunter Bloodbound Features table, Blood Frenzy Damage", `+${bonus}`, 80, "Add it to each Strength weapon or Unarmed Strike hit while Blood Frenzy is active.", frenzy ? [{ label: "Uses", value: String(frenzy.max) }] : []) });
  }
  if (klass.id === "warden") {
    const die = (extras["Bands Directive Die"] ?? "D6").replace(/^D/, "1d");
    const bands = usesOf("bands");
    const wis = abilityModifier(card.abilities.wis);
    const factor = level >= 11 ? 4 : level >= 5 ? 3 : 2;
    add("bands", { label: "Bands Directive", roll: die, caption: "Directive die", resource: bands, usesDetail: `Wisdom ${formatModifier(wis)} × ${factor}${wis * factor < 1 ? ", minimum 1" : ""}`, detail: "Your Directive die: give it to allies or spend it on your own features.",
      breakdown: tableBreakdown("Bands Directive die", level, "Hunter Warden Features table, Bands Directive Die", die, 87, bands?.note ?? "", bands ? bands.lines.map((line) => ({ ...line, label: `Uses: ${line.label}` })) : []) });
  }
  if (klass.id === "brute") {
    const refuse = usesOf("refuse");
    if (refuse) add("refuse", { label: "Refuse the Bleeding", caption: "Damage reduced", roll: `1d10 + ${level}`, resource: refuse, detail: "Reaction. Reduce the damage you take by the roll.", breakdown: resourceBreakdown("refuse") });
    const superiority = usesOf("superiority");
    if (superiority) add("superiority", { label: "Superiority Die", caption: "Die", roll: superiority.label.match(/d\d+/)?.[0].replace(/^/, "1") ?? "1d8", resource: superiority, usesDetail: "Combat Superiority", detail: "Spend it on a maneuver you know; many add it to an attack's damage.", breakdown: resourceBreakdown("superiority") });
  }
  if (klass.id === "deepcaller") {
    const strains = extras.Strains ?? "—";
    const strainLevel = extras["Strain Level"] ?? "—";
    add("strains", { label: "Strains", roll: String(strainLevel), caption: "Strain Level", count: strains, usesDetail: `${klass.title} table, level ${level}: Strain Level ${strainLevel}`, detail: "Each Strain you spend works at your Strain Level.", breakdown: classBreakdownFor(card, "strainMax") ?? null });
  }
  return dice;
}
