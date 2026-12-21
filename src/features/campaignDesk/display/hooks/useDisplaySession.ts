import { useEffect, useLayoutEffect, useMemo, useSyncExternalStore } from "react";
import type { CampaignScope } from "../../types";
import { useAuthStore } from "@/features/auth/store/authStore";
import { SessionScreenController } from "../lib/session";
import { paint } from "../lib/painting";
import { LiveSessionScreen } from "../lib/liveSessionScreen";

export function useSessionScreenController(
  { uid, worldId, preview }: CampaignScope, battleSource: string, liveId?: string, title = "",
) {
  const session = useMemo(() => new SessionScreenController({ uid, worldId, preview }), [uid, worldId, preview]);
  useLayoutEffect(() => session.rename(title), [session, title]);
  const view = useSyncExternalStore(session.subscribe, session.snapshot);
  useLayoutEffect(() => {
    if (preview || !liveId) return;
    const live = new LiveSessionScreen(liveId, () => session.missing("Couldn’t reach the hunters. Check the connection and share again."));
    return session.share(live);
  }, [liveId, session, preview]);
  const painting = view.scene === "ready" || view.scene === "shop" ? "gathering" : view.scene === "handout" ? "archive"
    : view.scene === "battle" ? "council" : null;
  useSessionScreenPainting(view.host, painting, "--table-painting");
  useSessionScreenPainting(view.host, view.scene === "ready" ? "title" : null, "--table-title");
  useSessionScreenPainting(view.host, view.scene === "ready" || view.scene === "shop" ? "hall-mist" : null, "--hall-mist");

  useLayoutEffect(() => {
    // Reloading or updating the DM tab keeps the TV window for the next page.
    window.addEventListener("pagehide", session.detach);
    document.addEventListener("freeze", session.shutdown);
    document.addEventListener("visibilitychange", session.hide);
    session.reconnect();
    // The screen tab itself reloaded: take its new page over again.
    const unwatch = session.watch();
    return () => {
      unwatch();
      window.removeEventListener("pagehide", session.detach);
      document.removeEventListener("freeze", session.shutdown);
      document.removeEventListener("visibilitychange", session.hide);
      // The desk stays mounted while the DM is elsewhere in the app, so this
      // runs on opening another campaign or signing out. Another campaign
      // takes the same Session screen window over; signing out closes it.
      if (useAuthStore.getState().user) session.detach();
      else session.shutdown();
    };
  }, [session]);

  // hide() conceals the host synchronously before the browser can freeze it.
  // Reveal it only after React has replaced the old cue with public artwork.
  useLayoutEffect(() => {
    if (view.scene === "ready") view.host?.removeAttribute("hidden");
  }, [view.host, view.scene]);

  // Never swap in a different session or encounter without an explicit cue,
  // even when both snapshots arrive together and there is no loading frame.
  const stale = view.scene === "battle" && view.source !== battleSource;
  useLayoutEffect(() => {
    if (stale) session.ready();
  }, [session, stale]);

  return { session, view, stale };
}

/** The TV only consumes local blobs. Load the game's public artwork here so
 * a blank popup never needs network access, cookies or the app's base URL. */
function useSessionScreenPainting(
  host: HTMLElement | null,
  painting: "archive" | "council" | "gathering" | "title" | "hall-mist" | null,
  property: "--table-painting" | "--table-title" | "--hall-mist",
) {
  useEffect(() => {
    if (!host || !painting) return;
    return paint(host, "/world/" + painting + ".webp", property);
  }, [host, painting, property]);
}
