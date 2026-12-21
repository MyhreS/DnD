/**
 * Hit Points and Hit Point Dice after a Long Rest, core-rulebook.txt [page 25]:
 * "In a Safe Zone, you may also: Regain all lost Hit Points. Regain all
 * expended Hit Point Dice." "Outside a Safe Zone: Regain Hit Points equal to
 * half your Hit Point maximum, up to your maximum. You regain no expended Hit
 * Point Dice." Half is rounded down.
 */
export function longRestVitals({ currentHp, hpMax, hdMax, safeZone }: {
  currentHp: number;
  hpMax: number;
  hdMax: number;
  safeZone: boolean;
}): { currentHp: number; hitDice?: { hdCur: number; hdSpent: number } } {
  const max = Math.max(0, hpMax);
  if (safeZone) return { currentHp: max, hitDice: { hdCur: Math.max(0, hdMax), hdSpent: 0 } };
  return { currentHp: Math.min(max, Math.max(0, currentHp) + Math.floor(max / 2)) };
}
