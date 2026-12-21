// The class dice a hunter rolls in a fight, at their current level: the die
// (from the class Features table, which grows with level) and how many uses
// they have. Uses come from classResources(), so the counters on Resources and
// the numbers here are the same.
import { abilityModifier, formatModifier } from "@/data/abilities";
import { getClass } from "@/data/classes";
import type { HunterCard } from "@/types";
import type { Breakdown } from "./calculationBreakdowns";
import { classBreakdownFor } from "./classBreakdowns";
import { classResources } from "./characterAutomation";

export interface ClassDie {
  label: string;
  /** What to roll or add, e.g. "+3d6" or "1d8". */
  roll: string;
  /** "4 per Long Rest", "Once per turn"… */
  uses: string;
  detail: string;
  breakdown: Breakdown | null;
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
  if (klass.id === "scout") {
    // Hunter's Mark [page 56]: +1d6 on every hit against the quarry; d10 at 20.
    const die = level >= 20 ? "1d10" : "1d6";
    const marks = extras["Hunter's Mark"] ?? "4";
    dice.push({ label: "Hunter's Mark", roll: `+${die}`, uses: `${marks} marks per Long Rest`, detail: "Bonus Action. Extra damage whenever you hit the marked creature with an attack roll.",
      breakdown: tableBreakdown("Hunter's Mark", level, "Hunter Scout Features table, Hunter's Mark", `${marks} marks`, 56, "Each hit against your quarry deals an extra 1d6 (1d10 from level 20).", [{ label: "Damage die", value: die }]) });
    const tireless = usesOf("tireless");
    if (tireless) dice.push({ label: "Tireless", roll: `1d8 ${formatModifier(abilityModifier(card.abilities.wis))}`, uses: `${tireless.max} per Long Rest`, detail: "Gain that many Temporary Hit Points.", breakdown: resourceBreakdown("tireless") });
  }
  if (klass.id === "stalker") {
    const sneak = extras["Sneak Attack"] ?? "1d6";
    dice.push({ label: "Sneak Attack", roll: `+${sneak}`, uses: "Once per turn", detail: "With a Finesse or Ranged weapon when you have Advantage, or an ally is next to the target.",
      breakdown: tableBreakdown("Sneak Attack", level, "Hunter Stalker Features table, Sneak Attack", sneak, 63, "Add the dice to one weapon hit per turn when its conditions are met.") });
  }
  if (klass.id === "bloodbound") {
    const bonus = extras["Blood Frenzy Damage"] ?? "2";
    const frenzy = usesOf("frenzy");
    dice.push({ label: "Blood Frenzy", roll: `+${bonus} damage`, uses: frenzy ? `${frenzy.max} per Long Rest` : "—", detail: "While active: +damage on Strength hits, Resistance to Bludgeoning, Piercing and Slashing.",
      breakdown: tableBreakdown("Blood Frenzy damage", level, "Hunter Bloodbound Features table, Blood Frenzy Damage", `+${bonus}`, 80, "Add it to each Strength weapon or Unarmed Strike hit while Blood Frenzy is active.", frenzy ? [{ label: "Uses", value: String(frenzy.max) }] : []) });
  }
  if (klass.id === "warden") {
    const die = (extras["Bands Directive Die"] ?? "D6").replace(/^D/, "1d");
    const bands = usesOf("bands");
    dice.push({ label: "Bands Directive", roll: die, uses: bands ? `${bands.max} per Long Rest` : "—", detail: "Bonus Action. An ally gains the die and can add it to a failed d20 Test.",
      breakdown: tableBreakdown("Bands Directive die", level, "Hunter Warden Features table, Bands Directive Die", die, 87, bands?.note ?? "", bands ? bands.lines.map((line) => ({ ...line, label: `Uses: ${line.label}` })) : []) });
  }
  if (klass.id === "brute") {
    const refuse = usesOf("refuse");
    if (refuse) dice.push({ label: "Refuse the Bleeding", roll: `1d10 + ${level}`, uses: `${refuse.max} per Long Rest`, detail: "Reaction. Reduce the damage you take by the roll.", breakdown: resourceBreakdown("refuse") });
    const superiority = usesOf("superiority");
    if (superiority) dice.push({ label: "Superiority Die", roll: superiority.label.match(/d\d+/)?.[0].replace(/^/, "1") ?? "1d8", uses: `${superiority.max} per Short Rest`, detail: "Spent on a maneuver; some add the die to an attack's damage.", breakdown: resourceBreakdown("superiority") });
  }
  if (klass.id === "deepcaller") {
    const strains = extras.Strains ?? "—";
    const strainLevel = extras["Strain Level"] ?? "—";
    dice.push({ label: "Strains", roll: `Level ${strainLevel}`, uses: `${strains} per Short Rest`, detail: "Each Rite you perform spends one Strain at your Strain Level.", breakdown: classBreakdownFor(card, "strainMax") ?? null });
  }
  return dice;
}
