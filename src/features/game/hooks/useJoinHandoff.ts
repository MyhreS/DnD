import { useEffect, useEffectEvent, useState } from "react";

/** How long "Campaign found" stays on screen before the page turns. */
const HOLD_MS = 1300;
/** Matches the page-turn-out animation in hunter-campaigns.css. */
const TURN_MS = 320;
/** If the membership record is slow to sync, go in anyway. */
const FALLBACK_MS = 6000;
/** Longest the old page stays frozen while the campaign renders. */
const RENDER_MS = 1200;

/** Resolves once the lobby has been replaced, so the page turn starts from the rendered campaign. */
function lobbyGone() {
  const start = performance.now();
  return new Promise<void>(resolve => {
    // Timers, not animation frames: rendering is paused while a view
    // transition waits for its update.
    const check = () => {
      if (!document.querySelector(".hunter-join-slot") || performance.now() - start > RENDER_MS) resolve();
      else window.setTimeout(check, 16);
    };
    check();
  });
}

/**
 * The hand-off after a code is accepted: the hunter sees the campaign was
 * found, then the lobby turns like a page into the campaign. One navigation,
 * never before the record has synced, so the waiting page never flashes
 * "unavailable". Uses a view transition where the browser has one (the old
 * page holds still until the new one has rendered, so there is no blank
 * moment); otherwise the lobby turns out and the campaign page turns in.
 */
export function useJoinHandoff(found: string | null, ready: boolean, enter: (tableId: string, animateIn: boolean) => void) {
  const [turning, setTurning] = useState<{ id: string; view: boolean } | null>(null);
  const started = !!found && turning?.id === found;

  function begin(tableId: string) {
    const view = typeof document.startViewTransition === "function";
    setTurning({ id: tableId, view });
    if (!view) return;
    const root = document.documentElement;
    root.classList.add("join-turn");
    const transition = document.startViewTransition(() => {
      enter(tableId, false);
      return lobbyGone();
    });
    void transition.finished.finally(() => root.classList.remove("join-turn"));
  }
  const beginLater = useEffectEvent(begin);
  const go = useEffectEvent((tableId: string) => enter(tableId, true));

  useEffect(() => {
    if (!found || started) return;
    const timer = window.setTimeout(() => beginLater(found), ready ? HOLD_MS : FALLBACK_MS);
    return () => window.clearTimeout(timer);
  }, [found, ready, started]);

  // Without view transitions: let the lobby finish turning out, then go.
  const fallback = started && !turning?.view ? found : null;
  useEffect(() => {
    if (!fallback) return;
    const timer = window.setTimeout(() => go(fallback), TURN_MS);
    return () => window.clearTimeout(timer);
  }, [fallback]);

  return {
    turning: started,
    /** The lobby animates itself only when there is no view transition. */
    turningOut: !!fallback,
    skip: () => { if (found && ready && !started) begin(found); },
  };
}
