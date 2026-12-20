import { CODEX_ENTRIES, CURRENT_CONDITIONS } from "./codex";

export interface ConditionOption { id: string; name: string }

function conditionId(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

/** Exhaustion is a level, not a flag. core-rulebook.txt [page 21]: "Each time
 * you gain Exhaustion, its level increases by 1… You die at level 6. A Long
 * Rest removes all levels and Short rest removes 1 level." A combatant's `conditions` is a boolean set, so the
 * six levels are offered as six ids instead of a new levelled field. The bare
 * generated `exhaustion` id stays in the name map so saved rows still read. */
const EXHAUSTION_LEVELS: ConditionOption[] = [1, 2, 3, 4, 5, 6].map((level) => ({
  id: `exhaustion-${level}`,
  name: `Exhaustion ${level}`,
}));

/** Table-tool markers that are not conditions in the sources and must stay out
 * of the generated condition list:
 * - Concentrating — a Readied Rite's concentration ([page 16]).
 * - Cover ([page 19]) — recorded as a chip rather than nudged into AC by hand. */
const EXTRA_MARKERS: ConditionOption[] = [
  { id: "concentrating", name: "Concentrating" },
  { id: "cover-half", name: "Half cover (+2)" },
  { id: "cover-three-quarters", name: "Three-quarters cover (+5)" },
  { id: "cover-total", name: "Total cover" },
];

/** Only conditions explicitly named in the current player source documents are
 * offered for new combat tracking. Historical saved ids remain displayable. */
const GENERATED: ConditionOption[] = CURRENT_CONDITIONS.map((name) => ({ id: conditionId(name), name }));

export const CONDITIONS: ConditionOption[] = [
  ...GENERATED.filter((condition) => condition.id !== "exhaustion"),
  ...EXHAUSTION_LEVELS,
  ...EXTRA_MARKERS,
];

/** A condition the DM typed in themselves, stored as "custom:<name>". */
export const CUSTOM_CONDITION_PREFIX = "custom:";

export function customConditionId(name: string): string {
  return `${CUSTOM_CONDITION_PREFIX}${name.trim().replace(/\s+/g, " ").slice(0, 40)}`;
}

/** Display name for any stored condition id, including DM-made ones. */
export function conditionName(id: string): string {
  return id.startsWith(CUSTOM_CONDITION_PREFIX) ? id.slice(CUSTOM_CONDITION_PREFIX.length) : CONDITION_NAME[id] ?? id;
}

export const CONDITION_NAME: Record<string, string> = Object.fromEntries(
  [...GENERATED, ...EXHAUSTION_LEVELS, ...EXTRA_MARKERS].map((condition) => [condition.id, condition.name]),
);

/** The handbook's rules text for a condition, so the table can see what it
 * does. Exhaustion levels share the Exhaustion entry; markers and DM-made
 * conditions have none. */
export function conditionRules(id: string): string | null {
  const term = /^exhaustion-\d$/.test(id) ? "exhaustion" : CONDITION_NAME[id]?.toLowerCase();
  const entry = term && CODEX_ENTRIES.find(item => item.group === "Conditions" && item.term.toLowerCase() === term);
  return entry ? entry.paragraphs.join(" ").replace(/\s+/g, " ").trim() : null;
}
