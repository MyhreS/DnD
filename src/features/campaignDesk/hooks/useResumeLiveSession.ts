import { useEffect, useRef } from "react";
import type { Game } from "@/types";
import { useDeskVisit } from "../lib/visit";

/** Entering a campaign whose session is already running goes straight to
 * that session, not the Sessions list. Decided once per entry (opening the
 * campaign, a deep link, or coming back from elsewhere in the app), so Back
 * from the session still reaches the list. A lobby that has not started yet
 * keeps the list: the DM may still be choosing what to prepare. An address
 * that already names a session is always honoured. */
export function useResumeLiveSession(
  enabled: boolean, loading: boolean, sessions: Game[], linked: string | null, open: (id: string) => void,
) {
  const { shown, visit } = useDeskVisit();
  const decided = useRef<number | null>(null);
  const live = sessions.find((session) => session.status === "active")?.id;
  useEffect(() => {
    if (!enabled || !shown || loading || decided.current === visit) return;
    decided.current = visit;
    if (!linked && live) open(live);
  }, [enabled, shown, loading, visit, linked, live, open]);
}
