/** Total Insight required for each character level (index = level). */
export const INSIGHT_BY_LEVEL = [0, 0, 6, 15, 30, 50, 75, 105, 140, 180, 225, 275, 330, 390, 455, 525, 600, 680, 765, 855, 950] as const;

/** The highest level earned by a character's accumulated Insight. */
export function levelForInsight(insight: number): number {
  let level = 1;
  for (let candidate = 2; candidate < INSIGHT_BY_LEVEL.length; candidate += 1) {
    if (insight >= INSIGHT_BY_LEVEL[candidate]) level = candidate;
  }
  return level;
}

/** Insight can earn several levels before the hunter applies their choices. */
export function insightProgress(level: number, insight: number) {
  const availableLevel = Math.max(level, levelForInsight(insight));
  const currentThreshold = INSIGHT_BY_LEVEL[availableLevel] ?? 0;
  const nextThreshold = INSIGHT_BY_LEVEL[availableLevel + 1];
  const range = nextThreshold == null ? 1 : nextThreshold - currentThreshold;
  const progress = nextThreshold == null ? 100 : Math.max(0, Math.min(100, (insight - currentThreshold) / range * 100));
  const remaining = nextThreshold == null ? 0 : Math.max(0, nextThreshold - insight);
  return { availableLevel, nextThreshold, progress, remaining };
}
