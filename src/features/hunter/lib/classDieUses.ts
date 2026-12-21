// Resolves CLASS_DIE_RULES for one hunter: the die uses they have unlocked at
// their level and path (with each use's rules text from classes.ts), the next
// one still to come, and how the die comes back right now.
import { MANEUVER_KEY } from "@/data/characterOptions";
import { CLASS_DIE_RULES, type ClassDieKey, type ClassDieRecharge, type ClassDieUse } from "@/data/classDieUses";
import { getClass } from "@/data/classes";
import type { HunterCard, HunterClass, LevelFeature } from "@/types";

export interface ClassDieUseLine extends ClassDieUse {
  /** The rules text shown on tap. */
  rules: string;
  /** e.g. "Hunter Warden, level 5" or "Commander, level 6". */
  source: string;
}

export interface ClassDieUses {
  uses: ClassDieUseLine[];
  /** The next use this hunter will unlock, if any. */
  next: ClassDieUseLine | null;
  /** How the die comes back now, e.g. "All on a Short or Long Rest". */
  rest: string;
  /** "Short or Long Rest" — what one count of uses lasts for. */
  per: string;
  /** Extra ways to regain uses (Superior Directive, Braced Mind…). */
  extras: Array<ClassDieRecharge & { rules: string }>;
}

const levelOf = (card: HunterCard) => Math.max(1, Math.min(20, card.level || 1));

function featureOf(klass: HunterClass, name: string): { feature: LevelFeature; source: string } | null {
  const own = klass.features?.find((feature) => feature.name === name);
  if (own) return { feature: own, source: klass.title };
  for (const path of klass.subclasses) {
    const feature = path.features.find((entry) => entry.name === name);
    if (feature) return { feature, source: path.name };
  }
  return null;
}

/** The part of a feature's text that covers one use: the paragraph (or inline
 * run) starting at `section`, cut before any sibling section that follows. */
export function featureSection(text: string, section: string | undefined, siblings: string[] = []): string {
  if (!section) return text;
  const start = text.indexOf(section);
  if (start < 0) return text;
  const rest = text.slice(start);
  const cuts = [rest.indexOf("\n\n"), ...siblings.filter((other) => other !== section).map((other) => rest.indexOf(other, section.length))]
    .filter((index) => index > 0);
  return (cuts.length ? rest.slice(0, Math.min(...cuts)) : rest).trim();
}

/** Battle Master maneuvers this hunter has recorded; empty when none are. */
function knownManeuvers(card: HunterCard): Set<string> {
  const choices = card.sheetAutomation?.levelChoices ?? {};
  return new Set(Object.entries(choices).filter(([key]) => key.replace(/subclass:/, "").includes(`:${MANEUVER_KEY}`)).map(([, value]) => String(value)));
}

export function classDieUses(card: HunterCard, key: ClassDieKey): ClassDieUses {
  const klass = getClass(card.classId);
  const rules = CLASS_DIE_RULES[key];
  if (!klass) return { uses: [], next: null, rest: "", per: "", extras: [] };
  const level = levelOf(card);
  const path = card.subclassId ?? null;
  const inPath = (entry: { subclass?: string; notSubclass?: string; level: number }) =>
    (!entry.subclass || entry.subclass === path) && !(entry.notSubclass && entry.notSubclass === path && level >= 3);
  const resolve = (use: ClassDieUse): ClassDieUseLine => {
    const found = featureOf(klass, use.feature);
    const siblings = rules.uses.filter((other) => other.feature === use.feature && other.section).map((other) => other.section!);
    return { ...use, rules: found ? featureSection(found.feature.text, use.section, siblings) : use.effect, source: `${found?.source ?? klass.title}, level ${use.level}` };
  };
  const known = knownManeuvers(card);
  const available = rules.uses.filter((use) => inPath(use) && !(use.maneuver && known.size > 0 && !known.has(use.name)));
  const uses = available.filter((use) => use.level <= level).sort((a, b) => a.level - b.level).map(resolve);
  const upcoming = available.filter((use) => use.level > level).sort((a, b) => a.level - b.level)[0];
  const recharge = rules.recharge.filter((entry) => entry.level <= level && inPath(entry));
  const current = recharge.filter((entry) => entry.rest).at(-1);
  const extras = recharge.filter((entry) => !entry.rest).map((entry) => {
    const found = featureOf(klass, entry.feature);
    return { ...entry, rules: found ? featureSection(found.feature.text, entry.section) : entry.text };
  });
  return { uses, next: upcoming ? resolve(upcoming) : null, rest: current?.text ?? "", per: current?.per ?? "Long Rest", extras };
}
