import { searchEntries } from "@/lib/search";
import type { EnemyStats, EnemyTemplate } from "@/types";
import type { useEnemyLibrary } from "@/features/game/hooks/useEnemyLibrary";

export const tacticsLimit = 12_000;

export type EnemyLibrary = ReturnType<typeof useEnemyLibrary>;

// Keep the entries stable between keystrokes so the shared search can reuse
// its normalized copies of long notes. A new snapshot gets a fresh index.
export function indexEnemies(templates: EnemyTemplate[], tactics: ReadonlyMap<string, string>) {
  const entries = templates.map((template) => ({
    term: template.name,
    body: [template.note ?? "", tactics.get(template.id) ?? ""],
    template,
  }));
  return (query: string) => query.trim()
    ? searchEntries(entries, query).map(({ template }) => template)
    : templates;
}

export function duplicateName(name: string, templates: EnemyTemplate[]) {
  const taken = new Set(templates.map((item) => item.name.toLowerCase()));
  for (let i = 1; ; i++) {
    const suffix = i === 1 ? " (copy)" : ` (copy ${i})`;
    const base = name.slice(0, 80 - suffix.length).replace(/[\ud800-\udbff]$/, "").trimEnd();
    const candidate = base + suffix;
    if (!taken.has(candidate.toLowerCase())) return candidate;
  }
}

export function visibleStats({ maxHp, hideHp, hideStats }: EnemyStats) {
  const health = maxHp == null ? "the damage tally" : "exact HP";
  if (hideHp && hideStats) return maxHp == null ? "Damage is tallied privately. AC is hidden." : "HP and AC are hidden from players.";
  if (hideHp) return maxHp == null ? "Players see AC. Damage is tallied privately." : "Players see AC. HP is hidden.";
  if (hideStats) return `Players see ${health}. AC is hidden.`;
  return `Players see ${health} and AC.`;
}

// Optional starting points. Choosing one only changes the unsaved draft.
export const examples = [
  {
    name: "Ash Hound", maxHp: 18, ac: 12, initiative: 16,
    note: "Cinder bite. +4 to hit, 1d6 + 2 piercing. A second hound within reach adds 1d4 fire.",
    tactics: "Circle the last hunter in line. When a second hound moves in, let the pack’s breath glow like banked coals. A thrown torch draws one away for a round.",
  },
  {
    name: "Bell Keeper", maxHp: 52, ac: 17, initiative: 7,
    note: "Bronze maul. +6 to hit, 2d6 + 4 bludgeoning. On a hit, push the target 5 feet.",
    tactics: "Guard the stair. Drive hunters toward the cracked parapet.\n\nAt half HP, reach for the bell rope. If the hunters leave it intact until the next turn, ring for two sentries.",
  },
  {
    name: "Glass Widow", maxHp: 32, ac: 14, initiative: 13,
    note: "Silk snare. Range 30 feet. DC 13 Dexterity save or restrained until freed with a DC 13 Strength check or 5 slashing damage to the silk.",
    tactics: "Hang above the brightest lantern. Snare a lone hunter and retreat along the ceiling.\n\nHer shadow gives her away. Snuffing the lantern exposes a line of silver silk leading to the nest.",
  },
];
