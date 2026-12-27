import { useSyncExternalStore } from "react";
import type { PublicBattle } from "../../types";
import type { SessionScreenController } from "../lib/session";
import { ScreenPreview } from "./ScreenPreview";
import "../screen.css";

const names = { shop: "Shop", ready: "Hall", battle: "Initiative", handout: "Handout", image: "Image", video: "Video" };

interface Props {
  session: SessionScreenController;
  live: boolean;
  looks: string[];
  battle: PublicBattle | null;
}

/** The monitor belongs to the DM. It must never be rendered into the screen portal. */
export function OnScreen({ session, live, looks, battle }: Props) {
  const { scene, host, text, pages, page } = useSyncExternalStore(session.subscribe, session.snapshot);
  const screen = useSyncExternalStore(session.players.screen.subscribe, session.players.screen.snapshot);
  const { title, loading, playing } = screen;
  const active = !!host || live;
  // A picture that is still loading can be cleared before it arrives.
  const showing = active && (scene !== "ready" || loading);
  const state = !active ? "Closed" : loading ? "Loading" : scene === "video" && !playing
    ? session.players.screen.ended ? "Ended" : "Paused" : "Live";
  const hall = looks.length ? looks.length + (looks.length === 1 ? " Hunter" : " Hunters") : "Empty hall";
  const detail = !active ? "Players see nothing yet" : loading ? title
    : scene === "ready" ? (host ? "Hall · " + hall : "Nothing shared")
    : scene === "delve" ? "Dungeon map" : scene === "shop" ? "Shop · Session screen"
    : scene === "handout" ? "Handout · " + text
    : scene === "image" || scene === "video" ? names[scene] + " · " + title
    : "Initiative" + (battle ? " · Round " + battle.round : "");
  return (
    <>
      <div className="desk-display-heading"><h3>On the session screen</h3></div>
      <div className="desk-session-screen-body">
        <div className="desk-session-screen" data-scene={host || showing ? scene : "closed"}>
          {host
            ? <div className="desk-session-screen-frame" aria-hidden="true">
                <ScreenPreview scene={scene} screen={screen} text={text} looks={looks} battle={battle} />
              </div>
            : <button type="button" className="desk-session-screen-frame" onClick={session.open} aria-label="Open session screen"
                title="Open the session screen window for the table">
                {showing && <ScreenPreview scene={scene} screen={screen} text={text} looks={looks} battle={battle} />}
                <span className="desk-session-screen-open">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
                    <rect x="2.5" y="4" width="19" height="13" rx="1" /><path d="M12 17v3.5m-4.5 0h9" />
                  </svg>
                  Open session screen
                </span>
              </button>}
          {showing && (
            <button type="button" className="desk-session-screen-clear" onClick={session.ready} aria-label="Clear session screen"
              title="Clear the session screen back to the hall. Sound keeps playing.">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                <path d="m7 7 10 10M17 7 7 17" />
              </svg>
            </button>
          )}
        </div>
        <div className="desk-session-screen-status" data-state={state.toLowerCase()}>
          <p role="status" title={detail}>
            <i aria-hidden="true" />
            <strong>{state}</strong>
            <span dir="auto">{detail}</span>
          </p>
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
      </div>
    </>
  );
}
