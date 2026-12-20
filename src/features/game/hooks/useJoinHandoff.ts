import { useEffect, useEffectEvent } from "react";

/** How long "Campaign found" stays on screen before the page turns. */
const HOLD_MS = 1300;
/** If the membership record is slow to sync, go in anyway. */
const FALLBACK_MS = 6000;

/**
 * The hand-off after a code is accepted: the hunter sees the campaign was
 * found, then opens it. One navigation, never before the record has synced,
 * so the campaign page never flashes "unavailable". The page turn itself is
 * the book's (`useFolio`): a campaign is its own leaf after Campaigns, so the
 * lobby turns into it exactly as when the campaign is picked from the list.
 */
export function useJoinHandoff(found: string | null, ready: boolean, enter: (tableId: string) => void) {
  const go = useEffectEvent(enter);

  useEffect(() => {
    if (!found) return;
    const timer = window.setTimeout(() => go(found), ready ? HOLD_MS : FALLBACK_MS);
    return () => window.clearTimeout(timer);
  }, [found, ready]);

  // Entering clears `found`, so neither path can navigate twice.
  return { skip: () => { if (found && ready) enter(found); } };
}
