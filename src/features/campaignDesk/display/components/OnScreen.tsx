import { useSyncExternalStore } from "react";
import { Mark } from "../../journal/components/JournalArt";
import { MediaMark } from "../../media/MediaMark";
import type { DisplaySession } from "../lib/session";

const names = {
  ready: "Ready", blackout: "Blackout", battle: "Battle", chat: "Table chat",
  handout: "Handout", image: "Image", video: "Video",
};

/** The monitor belongs to the DM. It must never be rendered into the TV portal. */
export function OnScreen({ session, live }: { session: DisplaySession; live: boolean }) {
  const { scene, host, text, pages, page } = useSyncExternalStore(session.subscribe, session.snapshot);
  const { title, artwork, loading, kind } = useSyncExternalStore(session.players.screen.subscribe, session.players.screen.snapshot);
  const active = !!host || live;
  const status = active ? names[scene] : "Closed";
  const caption = loading ? "Loading " + title : scene === "handout" ? text
    : scene === "image" || scene === "video" ? title
    : scene === "blackout" ? "Screen dark · Audio stays on"
    : scene === "battle" ? "Initiative on TV" : scene === "chat" ? "Latest messages on TV"
    : host ? "Welcome screen" : live ? "No shared picture" : "Open the TV or start a live session.";
  return (
    <div className="desk-monitor" data-scene={!host && scene === "ready" ? "empty" : scene}>
      <div className="monitor-art" aria-hidden="true">
        {artwork ? <img src={artwork} alt="" draggable={false} />
          : scene === "handout" ? <Mark name="handout" />
          : kind === "video" ? <MediaMark name="video" />
          : scene !== "blackout" && <Mark name="screen" />}
      </div>
      <div className="monitor-copy">
        <div><h3>On screen</h3><span role="status">{status}</span></div>
        <p dir="auto" title={caption}>{caption}</p>
      </div>
      {pages > 1 && (
        <div className="desk-page-actions">
          <button className="game-text-button" type="button" disabled={page === 0} onClick={() => session.turn(-1)}
            aria-label="Previous handout page">‹</button>
          <span aria-live="polite">{page + 1} / {pages}</span>
          <button className="game-text-button" type="button" disabled={page >= pages - 1} onClick={() => session.turn(1)}
            aria-label="Next handout page">›</button>
        </div>
      )}
    </div>
  );
}

export function ScreenActions({ session, live }: { session: DisplaySession; live: boolean }) {
  const { host, scene } = useSyncExternalStore(session.subscribe, session.snapshot);
  return (
    <>
      <button className="btn btn-ghost" type="button" onClick={session.ready} disabled={!host && !live}
        title={host ? "Clear the picture. Show the welcome screen and keep sound playing." : "Clear shared artwork and keep sound playing."}
        aria-pressed={(!!host || live) && scene === "ready"}>
        Blank <small aria-hidden="true">{host || !live ? "Welcome art" : "Clear picture"}</small>
      </button>
      <button className="btn btn-ghost" type="button" onClick={session.blackout} disabled={!host}
        title="Clear the picture. Turn the TV black and keep sound playing." aria-pressed={!!host && scene === "blackout"}>
        Blackout <small aria-hidden="true">Dark TV</small>
      </button>
    </>
  );
}
