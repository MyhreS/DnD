import type { PublicFighter } from "../../types";

export interface BattleEvent {
  id: number;
  tone: "hurt" | "heal" | "condition" | "clear" | "down" | "madness" | "join";
  text: string;
}

type Draft = Omit<BattleEvent, "id">;

/** What changed between two public snapshots of the same battle. Only fields
 * the table already sees are compared, so the feed reveals nothing new: an
 * enemy with hidden HP yields only condition and defeat events. */
export function battleChanges(before: PublicFighter[], after: PublicFighter[]): Draft[] {
  const previous = new Map(before.map(row => [row.id, row]));
  // A whole new roster is a new battle, not a row of joiners.
  if (!after.some(row => previous.has(row.id))) return [];
  const events: Draft[] = [];
  for (const row of after) {
    const old = previous.get(row.id);
    if (!old) {
      events.push({ tone: "join", text: `${row.name} joins the battle` });
      continue;
    }
    const was = old.health?.current;
    const now = row.health?.current;
    if (typeof was === "number" && typeof now === "number" && was !== now) {
      events.push(now < was
        ? { tone: "hurt", text: `${row.name} takes ${was - now} damage` }
        : { tone: "heal", text: `${row.name} heals ${now - was}` });
    } else if (old.health?.damage != null && row.health?.damage != null && old.health.damage !== row.health.damage
      && old.health.current == null) {
      const delta = row.health.damage - old.health.damage;
      events.push(delta > 0
        ? { tone: "hurt", text: `${row.name} takes ${delta} damage` }
        : { tone: "heal", text: `${row.name} heals ${-delta}` });
    }
    const had = new Set(old.conditions.map(c => c.name));
    const has = new Set(row.conditions.map(c => c.name));
    for (const name of has) if (!had.has(name)) events.push({ tone: "condition", text: `${row.name} is ${name}` });
    for (const name of had) if (!has.has(name)) events.push({ tone: "clear", text: `${name} ends on ${row.name}` });
    const fell = (r: PublicFighter) => r.defeated || r.wound === "down";
    if (fell(row) && !fell(old)) {
      events.push({ tone: "down", text: row.kind === "monster" ? `${row.name} is defeated` : `${row.name} is down` });
    }
    const madness = (row.madness?.value ?? 0) - (old.madness?.value ?? 0);
    if (row.madness && old.madness && madness > 0) events.push({ tone: "madness", text: `${row.name} gains ${madness} Madness` });
  }
  return events;
}
