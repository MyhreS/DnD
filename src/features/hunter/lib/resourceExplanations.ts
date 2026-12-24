// "What is this?" sheets for the sheet's tracked resources (Blood Tinge, Not
// Tonight!, Favors, Sleepless counters, Transformation level). Each one shows
// the Players Card wording (src/data/playersCard.ts), the class features that
// grant it (src/data/classes.ts) and a short plain-language summary, with the
// rulebook page: core-rulebook.txt [page 44] (Death's Door), [page 25]
// (Resting) and [page 21]/[page 26] (Sleepless, Transformations).
import { CLASSES } from "@/data/classes";
import { playersCard } from "@/data/playersCard";
import type { HunterCard } from "@/types";
import type { Breakdown } from "./calculationBreakdowns";

export type ResourceKey = "bloodTinge" | "notTonight" | "favors" | "sleepless" | "transformation";

/** The Players Card text for one row, found by its group and term. */
function cardText(group: string, term: string): string {
  const found = playersCard.flatMap((page) => page.groups).find((entry) => entry.title === group)?.rows.find((row) => row.term === term);
  return found?.text ?? "";
}

/** Class features (or the named part of one) whose text mentions `phrase`,
 * across every class and path, marking those this hunter already has. */
export function featuresMentioning(card: HunterCard, phrase: string): Array<{ name: string; source: string; rule: string; yours: boolean }> {
  return CLASSES.flatMap((klass) => [
    ...(klass.features ?? []).map((feature) => ({ feature, path: undefined as string | undefined, pathId: undefined as string | undefined })),
    ...klass.subclasses.flatMap((subclass) => subclass.features.map((feature) => ({ feature, path: subclass.name, pathId: subclass.id }))),
  ].flatMap(({ feature, path, pathId }) => {
    if (!feature.text.includes(phrase)) return [];
    // A feature like "Band Commander" holds several named benefits, one per
    // paragraph ("Commanding Presence. As a Bonus Action…"): name that part.
    const paragraph = feature.text.split("\n\n").find((entry) => entry.includes(phrase)) ?? "";
    const part = /^([A-Z][\w' ]{2,40})\.\s/.exec(paragraph)?.[1];
    const rule = paragraph.split(/(?<=\.)\s+/).find((sentence) => sentence.includes(phrase)) ?? "";
    const yours = card.classId === klass.id && (!pathId || card.subclassId === pathId) && card.level >= feature.level;
    return [{ name: part && part !== feature.name ? `${feature.name}: ${part}` : feature.name, source: `${klass.name}${path ? ` · ${path}` : ""}, level ${feature.level}`, rule, yours }];
  }));
}

function bloodTinge(card: HunterCard): Breakdown {
  const features = featuresMentioning(card, "Blood Tinge");
  return {
    kicker: "What it is",
    title: "Blood Tinge",
    summary: "A free reroll you earn by bleeding. When you are badly hurt but still standing, you gain Blood Tinge; spend it to reroll one of your own dice.",
    sections: [
      { heading: "How you gain it", text: "In combat, damage leaving you at 1–9 HP activates Smelling Blood once per round. Deal melee damage to another creature while still at 1–9 HP, then confirm it to gain Blood Tinge." },
      ...features.map((feature) => ({ heading: `${feature.name}${feature.yours ? " (yours)" : ""}`, text: `${feature.source}: ${feature.rule}` })),
      { heading: "How you spend it", text: "Right after rolling a die, before it resolves: reroll that one die and keep the new result. Only your own dice, never the GM's or another creature's. No action needed." },
      { heading: "Maximum", text: "1 at a time." },
      { heading: "When it is lost", text: "Any unspent Blood Tinge is lost when you finish a Long Rest." },
      { heading: "Players Card", text: cardText("Death’s Door", "Blood Tinge") },
    ],
    lines: [],
    totalLabel: "You have",
    total: card.bloodTinge ? "Held (1)" : "None",
    note: "Death's Door ([page 44]) and Long Rest ([page 25]).",
  };
}

function notTonight(card: HunterCard): Breakdown {
  return {
    kicker: "What it is",
    title: "Not Tonight!",
    summary: "Your one escape from death. Damage that would drop you to 0 HP leaves you at 1 HP instead.",
    sections: [
      { heading: "How you gain it", text: "Every new Hunter starts with it. You regain it when you finish a Long Rest, if you do not already have it." },
      { heading: "What it does", text: "Activates automatically (no action, cannot be declined) when damage would take you from 1+ HP to 0, even past Instant Death. You stay at 1 HP and do not become Dying; other effects of the hit still apply. You may gain Blood Tinge from it." },
      { heading: "It does not work", text: "If you were already at 0 HP, or against death not caused by damage." },
      { heading: "Maximum", text: "1 at a time." },
      { heading: "Players Card", text: cardText("Death’s Door", "Not Tonight!") },
    ],
    lines: [],
    totalLabel: "You have",
    total: card.notTonight ? "Held (1)" : "Spent",
    note: "Death's Door ([page 44]).",
  };
}

function favors(card: HunterCard): Breakdown {
  return {
    kicker: "What it is",
    title: "Favors",
    summary: "The attention of whatever you serve. Spend one when you die to come back at the Band's next Long Rest.",
    sections: [
      { heading: "How you gain it", text: "Only from your GM, for exceptional duty or a deed of great importance to the Hunt. Never automatic; a Band-wide deed may grant one to each Hunter." },
      { heading: "How you spend it", text: cardText("Favor", "On death") },
      { heading: "Coming back", text: cardText("Favor", "Return") },
      { heading: "Maximum", text: "2. A Favor gained while you hold two is lost." },
    ],
    lines: [],
    totalLabel: "You have",
    total: `${card.favors ?? 0} of 2`,
    note: "Death's Door ([page 44]).",
  };
}

function sleepless(card: HunterCard): Breakdown {
  return {
    kicker: "What it is",
    title: "Sleepless counters",
    summary: "Hours awake without proper rest. Hunters who go too long without sleep start to lose their minds.",
    sections: [
      { heading: "How you gain them", text: cardText("Sleepless", "Gain") },
      { heading: "What they do", text: cardText("Sleepless", "24+") },
      { heading: "How they go away", text: "A Short Rest removes 6. A Long Rest resets them to 0." },
    ],
    lines: [],
    totalLabel: "You have",
    total: String(card.sleeplessCounter ?? 0),
    note: "Sleepless Counters ([page 21]) and Resting ([page 25]).",
  };
}

function transformation(card: HunterCard): Breakdown {
  return {
    kicker: "What it is",
    title: "Transformation level",
    summary: "How far the beast blood has taken hold. Each time it rises, roll on the Transformation table for a new mutation.",
    sections: [
      { heading: "How you gain it", text: "When a source (a blood, creature or effect) says so. You may resist with a Grit check at the DC the source sets. Each level gained: roll on the Transformation table at your new level; gaining several at once, roll only once at the final level. Rolling one you already have: 2 Madness instead." },
      { heading: "How it goes down", text: "A Short Rest removes 1 level, plus 1 more on a DC 13 Constitution (Grit) check. A Long Rest clears all levels. The first time you fall Unconscious after transforming, remove 2. Reducing it clears every active transformation." },
      { heading: "Maximum", text: "10." },
    ],
    lines: [],
    totalLabel: "Your level",
    total: String(card.transformationLevel ?? 0),
    note: "Transformations ([page 26]) and Resting ([page 25]).",
  };
}

const BUILDERS: Record<ResourceKey, (card: HunterCard) => Breakdown> = { bloodTinge, notTonight, favors, sleepless, transformation };

export function resourceExplanation(card: HunterCard, key: ResourceKey): Breakdown {
  return BUILDERS[key](card);
}
