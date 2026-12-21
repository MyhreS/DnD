import type { HunterCard } from "@/types";
import { automationFor } from "./characterAutomation";

/**
 * Apply the level-up refill rule to a tracked pool. A pool is restored only
 * when the change actually raises its maximum AND the caller says a refill is
 * owed; reductions still keep the saved value within the new maximum.
 *
 * `maximumShouldRefill` is not "the level went up": core-rulebook.txt [page 46]
 * — "When your Constitution modifier increases by 1, your Hit Point maximum
 * increases by 1 for each level you have attained" — so a Constitution increase
 * taken through a feat raises the maximum with no level change and must refill
 * too.
 */
export function levelAdjustedPool(
  current: number,
  currentMaximum: number | undefined,
  nextMaximum: number | undefined,
  maximumShouldRefill: boolean,
): number | undefined {
  if (nextMaximum == null) return undefined;
  if (maximumShouldRefill && (currentMaximum == null || nextMaximum > currentMaximum)) return nextMaximum;
  return Math.min(current, nextMaximum);
}

function optionalNumber(value: unknown): number | undefined {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string") {
    const parsed = Number.parseInt(value, 10);
    if (Number.isFinite(parsed)) return parsed;
  }
  return undefined;
}

/**
 * The current HP to stage when a level-up (or a feat / ability change made in
 * the same review) moves the Hit Point maximum. Both maxima come from the full
 * automation, so HP feats — Tough (+2 per level) and Boon of
 * Fortitude — count whether they come from the background or a level-up feat
 * picked AFTER the level was staged. `staged` is a current HP already staged in
 * this review; it is kept (clamped) when no refill is owed.
 */
export function levelUpCurrentHp(saved: HunterCard, next: HunterCard, staged?: number): number | undefined {
  const savedFields = automationFor(saved).fields;
  const currentMax = optionalNumber(savedFields.hpMax);
  const nextMax = optionalNumber(automationFor(next).fields.hpMax);
  const current = staged ?? saved.currentHp ?? optionalNumber(savedFields.hpCur) ?? 0;
  const refill = next.level > saved.level || (nextMax != null && currentMax != null && nextMax > currentMax);
  return levelAdjustedPool(current, currentMax, nextMax, refill);
}

/** Hit Dice left after a level change: each level gained adds its die, spent
 * dice stay spent ([page 25]: only a Safe Zone Long Rest regains them). */
export function levelUpHitDiceLeft(savedLeft: number, savedLevel: number, nextLevel: number): number {
  return Math.max(0, Math.min(nextLevel, savedLeft + Math.max(0, nextLevel - savedLevel)));
}
