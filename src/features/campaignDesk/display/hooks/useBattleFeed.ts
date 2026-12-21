import { useState } from "react";
import type { PublicFighter } from "../../types";
import { battleChanges, type BattleEvent } from "../lib/battleFeed";

const kept = 4;

/** The last few public changes seen while this screen has been open. It is
 * derived on the screen itself: no event log is stored or sent anywhere. */
export function useBattleFeed(rows: PublicFighter[]): BattleEvent[] {
  const [feed, setFeed] = useState({ rows, events: [] as BattleEvent[], next: 0 });
  // React's pattern for state that follows a prop: adjust during render.
  if (feed.rows !== rows) {
    const fresh = battleChanges(feed.rows, rows).map((event, i) => ({ ...event, id: feed.next + i }));
    setFeed({
      rows,
      events: fresh.length ? [...fresh.reverse(), ...feed.events].slice(0, kept) : feed.events,
      next: feed.next + fresh.length,
    });
  }
  return feed.events;
}
