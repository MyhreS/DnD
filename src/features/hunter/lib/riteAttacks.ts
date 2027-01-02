// Rites and Whispers as attacks: what to roll (a Rite attack or the target's
// saving throw against your Rite Save DC), the damage dice at this hunter's
// level / Strain, and any Madness the caster suffers. The DC and attack bonus
// are the sheet's own riteDC / riteAttack breakdowns.
import { getClass } from "@/data/classes";
import { CURRENT_RITES, CURRENT_WHISPERS } from "@/data/codex";
import {
  ALWAYS_PREPARED_ZEALOT_IDS,
  DEEPCALLER_RITES,
  DEEPCALLER_WHISPERS,
  forbiddenRevelationLevel,
  forbiddenRevelationOptions,
  riteDamageAtStrain,
  whisperDamageAtLevel,
  type DeepcallerReference,
} from "@/data/characterOptions";
import type { HunterCard } from "@/types";
import { breakdownFor, type Breakdown } from "./calculationBreakdowns";
import { withModifier, type Roll } from "./hunterAttacks";

/** The Whispers and Rites a hunter can perform right now — the same lists the
 * Rites & Whispers page shows. */
export function deepcallerLists(card: HunterCard) {
  const klass = getClass(card.classId);
  const deepcaller = klass?.id === "deepcaller";
  // A Zealot "can no longer perform Rites of Level 2 or higher" ([page 75]);
  // their Level 1 Rites are prepared as Zealot Whispers instead, and the two
  // Carved entries are always prepared ([pages 76–77]).
  const zealot = card.subclassId === "hunter-zealot" && card.level >= 3;
  const showRites = deepcaller && !zealot;
  const strainLevel = Number.parseInt(String(klass?.progression.find((row) => row.level === card.level)?.extras["Strain Level"] ?? "0"), 10) || 0;
  const preparedIds = [
    ...(zealot ? ALWAYS_PREPARED_ZEALOT_IDS : []),
    ...(card.preparedWhispers ?? []).filter((id) => !zealot || !ALWAYS_PREPARED_ZEALOT_IDS.includes(id)),
  ];
  const prepared = preparedIds
    .map((id) => DEEPCALLER_WHISPERS.find((entry) => entry.id === id) ?? DEEPCALLER_RITES.find((entry) => entry.id === id))
    .filter((entry): entry is DeepcallerReference => entry != null);
  const rites = DEEPCALLER_RITES.filter((rite) => rite.level != null && rite.level <= strainLevel);
  const revelations = Object.entries(card.sheetAutomation?.levelChoices ?? {}).flatMap(([key, value]) => {
    const level = forbiddenRevelationLevel(key);
    if (level == null) return [];
    const entry = forbiddenRevelationOptions(level).find((rite) => rite.name === value);
    return entry ? [{ entry, level }] : [];
  });
  return { deepcaller, zealot, showRites, strainLevel, prepared, rites, revelations };
}

const SAVE = /(Strength|Dexterity|Constitution|Intelligence|Wisdom|Charisma) sav/i;

export interface RiteAttack {
  id: string;
  name: string;
  kind: string;
  /** A Rite attack roll ("1d20 + 5"). */
  attack?: Roll;
  /** The target's saving throw against your Rite Save DC ("DC 13"). */
  save?: Roll & { ability: string };
  damage: Roll;
  damageType: string;
  /** Madness the performer suffers. */
  madness?: number;
  range: string;
}

/** "You speak power…, suffer 4 Madness." — the Madness cost a Rite prints for
 * its performer, not Madness inflicted on the target ("…or suffer 6 Madness"). */
export function performerMadness(text: string): number | undefined {
  const sentence = text.split(/(?<=\.)\s+/).find((part) => /\byour?\b/i.test(part) && /\bsuffer (\d+) Madness/i.test(part) && !/\bor suffer\b/i.test(part) && !/\bcreature[^.]*suffers/i.test(part));
  const amount = sentence && /\bsuffer (\d+) Madness/i.exec(sentence)?.[1];
  return amount ? Number(amount) : undefined;
}

/** The hunter level of the Truth feature that waives the default Rite cost for
 * each Rite level: Vailed (L1), Endured (L2), Accepted (L3), Embraced (L4),
 * Absolute (L5). */
const TRUTH_LEVEL: Record<number, number> = { 1: 2, 2: 5, 3: 9, 4: 13, 5: 17 };

/** Madness for performing a Rite ([page 70], DM ruling 2027-01-02): a printed
 * cost replaces the default 2; the default 2 applies only to Rites that print
 * none. The Truth features remove only the default cost, never a printed one.
 * Whispers cost nothing unless they print a cost ([page 71]). */
export function riteMadness(card: HunterCard, entry: DeepcallerReference, rule: string): number | undefined {
  const printed = performerMadness(rule);
  if (printed != null || entry.kind === "Whisper") return printed;
  const truth = entry.level != null ? TRUTH_LEVEL[entry.level] : undefined;
  return card.classId === "deepcaller" && truth != null && card.level >= truth ? undefined : 2;
}

function scaled(card: HunterCard, entry: DeepcallerReference, strainLevel: number): Roll {
  const whisper = entry.kind === "Whisper";
  const text = whisper ? whisperDamageAtLevel(entry, card.level) : riteDamageAtStrain(entry, strainLevel);
  const breakdown: Breakdown = {
    title: `${entry.name} damage`,
    lines: [
      { label: "Base damage (Book of the Deepcaller)", value: entry.damage },
      { label: whisper ? `At Hunter level ${card.level}` : `At Strain level ${Math.max(entry.level ?? 0, strainLevel)}`, value: text },
    ],
    total: text,
    totalLabel: "Roll",
    note: entry.upgrade || undefined,
  };
  return { text, breakdown };
}

function attackOf(card: HunterCard, entry: DeepcallerReference, strainLevel: number, effectiveLevel?: number): RiteAttack | null {
  const rule = (entry.kind === "Whisper" ? CURRENT_WHISPERS : CURRENT_RITES).find((item) => item.id === entry.id)?.text ?? "";
  const rolls = /Rite attack|attack roll/i.test(rule);
  const save = SAVE.exec(rule)?.[1];
  if (entry.damage === "—" && !rolls && !save) return null;
  const riteAttack = breakdownFor(card, "riteAttack");
  const riteDC = breakdownFor(card, "riteDC");
  const attackText = riteAttack ? withModifier("1d20", Number.parseInt(riteAttack.total.replace("−", "-"), 10) || 0) : "";
  return {
    id: entry.id,
    name: entry.name,
    kind: entry.kind === "Whisper" ? "Whisper" : `Level ${effectiveLevel ?? entry.level} Rite`,
    attack: rolls && riteAttack ? { text: attackText, breakdown: { ...riteAttack, title: `${entry.name} attack roll`, lines: [{ label: "Roll a d20", value: "1d20" }, ...riteAttack.lines], total: attackText, totalLabel: "Roll" } } : undefined,
    save: save && riteDC ? { text: `DC ${riteDC.total}`, ability: save, breakdown: { ...riteDC, title: `${entry.name}: ${save} save DC` } } : undefined,
    damage: entry.damage === "—" ? { text: "", breakdown: null } : scaled(card, entry, effectiveLevel ?? strainLevel),
    damageType: entry.damageType === "—" ? "" : entry.damageType,
    madness: riteMadness(card, entry, rule),
    range: entry.range,
  };
}

function zealotWhisper(attack: RiteAttack | null): RiteAttack | null {
  return attack && { ...attack, kind: "Zealot Whisper", madness: undefined };
}

/** Prepared Whispers, then the Rites this Strain Level reaches, then
 * Forbidden Revelations — only those that roll or deal damage. */
export function riteAttacks(card: HunterCard): RiteAttack[] {
  const lists = deepcallerLists(card);
  return [
    // A Zealot Whisper (a prepared Level 1 Rite) can't use Higher-Level Strain
    // and causes no Madness ([page 75]).
    ...lists.prepared.map((entry) => lists.zealot && entry.kind !== "Whisper" ? zealotWhisper(attackOf(card, entry, entry.level ?? 1, entry.level ?? 1)) : attackOf(card, entry, lists.strainLevel)),
    ...(lists.showRites ? lists.rites.map((entry) => attackOf(card, entry, lists.strainLevel)) : []),
    ...(lists.showRites ? lists.revelations.map(({ entry, level }) => attackOf(card, entry, level, level)) : []),
  ].filter((entry): entry is RiteAttack => entry != null);
}
