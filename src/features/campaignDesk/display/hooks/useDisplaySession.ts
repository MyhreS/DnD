import { useEffect, useLayoutEffect, useMemo, useSyncExternalStore } from "react";
import type { CampaignScope } from "../../types";
import { DisplaySession } from "../lib/session";
import { LiveTable } from "../lib/liveTable";

export function useDisplaySession({ uid, worldId, preview }: CampaignScope, battleSource: string, chatSource: string, liveId?: string) {
  const session = useMemo(() => new DisplaySession({ uid, worldId, preview }), [uid, worldId, preview]);
  const view = useSyncExternalStore(session.subscribe, session.snapshot);
  useLayoutEffect(() => {
    if (preview || !liveId) return;
    const live = new LiveTable(liveId, () => session.missing("Couldn’t reach the hunters. Check the connection and share again."));
    return session.share(live);
  }, [liveId, session, preview]);
  const painting = view.scene === "ready" ? "citadel" : view.scene === "handout" ? "archive"
    : view.scene === "battle" || view.scene === "chat" ? "council" : null;
  useTablePainting(view.host, painting, "--table-painting");
  useTablePainting(view.host, view.scene === "ready" ? "title" : null, "--table-title");

  useLayoutEffect(() => {
    window.addEventListener("pagehide", session.close);
    document.addEventListener("freeze", session.close);
    document.addEventListener("visibilitychange", session.hide);
    return () => {
      window.removeEventListener("pagehide", session.close);
      document.removeEventListener("freeze", session.close);
      document.removeEventListener("visibilitychange", session.hide);
      session.close();
    };
  }, [session]);

  // hide() conceals the host synchronously before the browser can freeze it.
  // Reveal it only after React has replaced the old cue with public artwork.
  useLayoutEffect(() => {
    if (view.scene === "ready") view.host?.removeAttribute("hidden");
  }, [view.host, view.scene]);

  // Never swap in a different session or encounter without an explicit cue,
  // even when both snapshots arrive together and there is no loading frame.
  const stale = (view.scene === "battle" && view.source !== battleSource) ||
    (view.scene === "chat" && view.source !== chatSource);
  useLayoutEffect(() => {
    if (stale) session.ready();
  }, [session, stale]);

  return { session, view, stale };
}

/** The TV only consumes local blobs. Load the game's public artwork here so
 * a blank popup never needs network access, cookies or the app's base URL. */
function useTablePainting(
  host: HTMLElement | null,
  painting: "archive" | "council" | "citadel" | "title" | null,
  property: "--table-painting" | "--table-title",
) {
  useEffect(() => {
    if (!host || !painting) return;
    const load = new AbortController();
    let url: string | undefined;
    void fetch(`/world/${painting}.webp`, {
      signal: load.signal, credentials: "omit", referrerPolicy: "no-referrer",
    }).then(async (response) => {
      if (!response.ok) return;
      const image = await response.blob();
      if (load.signal.aborted || !host.isConnected) return;
      url = URL.createObjectURL(image);
      host.style.setProperty(property, `url("${url}")`);
    }).catch(() => { /* The dark background also works offline. */ });
    return () => {
      load.abort();
      host.style.removeProperty(property);
      if (url) URL.revokeObjectURL(url);
    };
  }, [host, painting, property]);
}
