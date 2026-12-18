import { useEffect, useLayoutEffect, useRef, type Dispatch, type SetStateAction } from "react";
import { hasSessionSeat } from "@/api/games";

/** A disappearing invite and its new seat can arrive in separate snapshots.
 * Only discard the saved link if the server confirms the seat is gone. */
export function useSessionLinkCheck(
  missing: string | null,
  uid: string | undefined,
  worldId: string | undefined,
  setSelected: Dispatch<SetStateAction<string | null>>,
) {
  useEffect(() => {
    if (!missing || !uid) return;
    let active = true;
    void hasSessionSeat(missing, uid, worldId).then(joined => {
      if (active && !joined) setSelected(current => current === missing ? null : current);
    }).catch(() => { /* Stay on the saved link while offline. */ });
    return () => { active = false; };
  }, [missing, uid, worldId, setSelected]);
}

/** A hunter can be several screens down the turn order when the DM ends
 * combat. Start the next view at its heading, without moving a hidden desk. */
export function useSessionScroll(battleMode: boolean, selectedId: string | null) {
  const sessionView = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const view = sessionView.current;
    if (!view || view.closest("[hidden]")) return;
    view.scrollTop = 0;
    view.closest(".desk-session")?.scrollTo(0, 0);
    window.scrollTo(0, 0);
  }, [battleMode, selectedId]);
  return sessionView;
}
