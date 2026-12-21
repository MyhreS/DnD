import { useState } from "react";
import type { PresentationFeed } from "@/api/sessionScreen";

/** True when the DM put something new on the screen while the player's panel
 * was closed. What was already showing when the feed arrived doesn't count,
 * and opening the panel marks the current screen as seen. */
export function useSessionScreenNudge(gameId: string | null, feed: PresentationFeed, ready: boolean, open: boolean) {
  const screen = feed.screen;
  const key = screen ? screen.stamp + ":" + screen.nonce : "";
  const [seen, setSeen] = useState<{ gameId: string | null; key: string } | null>(null);
  const known = seen?.gameId === gameId ? seen : null;
  // Adjusting state while rendering: the seen mark follows the feed without an effect.
  if (ready && (open || !known) && known?.key !== key) setSeen({ gameId, key });
  return ready && !open && !!known && !!key && key !== known.key;
}
