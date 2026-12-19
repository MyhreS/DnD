import { useSyncExternalStore } from "react";
import { hunterArt } from "@/world/hunterArt";
import { arrangeHunters } from "../lib/hall";
import { Mark } from "../../journal/components/JournalArt";
import { MediaMark } from "../../media/MediaMark";
import type { DisplaySession } from "../lib/session";

const names = {
  ready: "Ready", battle: "Battle",
  handout: "Handout", image: "Image", video: "Video",
};

function HallPreview({ looks }: { looks: string[] }) {
  return <div className="monitor-hall">
    {arrangeHunters(looks, 16 / 10).map(({ x, feet, height }, i) =>
      <i key={i} style={{
        top: feet * 100 + "%", left: x * 100 + "%", height: height * 100 + "%",
        backgroundImage: "url(" + hunterArt(looks[i]) + ")",
      }} />)}
  </div>;
}

/** The monitor belongs to the DM. It must never be rendered into the TV portal. */
export function OnScreen({ session, live, looks }: { session: DisplaySession; live: boolean; looks: string[] }) {
  const { scene, host, text, pages, page } = useSyncExternalStore(session.subscribe, session.snapshot);
  const { title, artwork, loading, kind, playing } = useSyncExternalStore(session.players.screen.subscribe, session.players.screen.snapshot);
  const active = !!host || live;
  const status = !active ? "Closed" : scene !== "video" || playing ? names[scene]
    : session.players.screen.ended ? "Ended" : "Paused";
  const hall = looks.length ? "Hall · " + looks.length + (looks.length === 1 ? " Hunter" : " Hunters") : "Empty hall";
  const caption = loading ? "Loading " + title : scene === "handout" ? text
    : scene === "image" || scene === "video" ? title
    : scene === "battle" ? "Initiative order"
    : host ? hall : live ? "No shared picture" : "Ready to present";
  return (
    <>
      <div className="desk-display-heading"><h3>On screen</h3></div>
      <div className="desk-monitor" data-scene={!host && scene === "ready" ? "empty" : scene}>
        <div className="monitor-art" aria-hidden="true">
          {artwork ? <img src={artwork} alt="" draggable={false} />
            : host && scene === "ready" ? <HallPreview looks={looks} />
            : scene === "handout" ? <Mark name="handout" />
            : kind === "video" ? <MediaMark name="video" />
            : <Mark name="screen" />}
        </div>
        <div className="monitor-copy">
          <strong role="status">{status}</strong>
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
    </>
  );
}
