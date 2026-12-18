import { useState } from "react";
import type { DisplaySession, Presentation } from "../lib/session";
import { Playback } from "./Playback";
import "../display.css";

const sceneNames = {
  ready: "Ready",
  blackout: "Blackout",
  battle: "Battle",
  chat: "Table chat",
  handout: "Handout",
  image: "Image",
  video: "Video",
};

interface ControlsProps {
  session: DisplaySession;
  view: Presentation;
  hasBattle: boolean;
  live: boolean;
  hasChat: boolean;
  showBattle: () => void;
  showChat: () => void;
  showText: (text: string) => void;
}

export function DisplayControls({ session, view, live, hasBattle, hasChat, showBattle, showChat, showText }: ControlsProps) {
  const { host, scene, page, pages } = view;
  return (
    <section className="desk-panel desk-display" aria-label="Table display">
      <header className="desk-display-header">
        <div>
          <h2>Table display</h2>
          <p>{live ? "Hunters see shared handouts and media. The TV is optional."
            : !host ? "Open a separate window and move it to your TV."
            : scene === "ready" ? "Choose what to show here or send a file from Media."
              : "Click the TV for fullscreen. Keep the DM tab visible."}</p>
        </div>
        <div className="desk-window-actions">
          <button className={host ? "btn btn-ghost" : "btn btn-primary"} type="button" onClick={session.open}>
            {host ? "Focus display" : "Open display"}
          </button>
          {host && <button className="btn btn-ghost" type="button" onClick={session.close}>Close display</button>}
        </div>
      </header>
      <div className="desk-display-body">
        <section className="desk-share">
          <div className="desk-display-heading">
            <h3>On screen</h3>
            <span role="status">{host || live ? sceneNames[scene] : "Closed"}</span>
          </div>
          <div className="desk-share-actions">
            <button className="btn btn-ghost" type="button" onClick={showBattle} disabled={!hasBattle}
              title={hasBattle ? "Show the current battle" : "Start a battle first"} aria-pressed={scene === "battle"}>
              Battle
            </button>
            <button className="btn btn-ghost" type="button" onClick={showChat} disabled={!hasChat}
              title={hasChat ? "Show table chat" : "Send a table message first"} aria-pressed={scene === "chat"}>
              Chat
            </button>
            <button className="btn btn-ghost" type="button" onClick={session.ready} disabled={!host && !live}
              title="Show the welcome screen and keep audio playing" aria-pressed={!!host && scene === "ready"}>
              Blank
            </button>
            <button className="btn btn-ghost" type="button" onClick={session.blackout} disabled={!host}
              title="Turn the screen black and keep audio playing" aria-pressed={!!host && scene === "blackout"}>
              Blackout
            </button>
          </div>
          <div className="desk-display-heading">
            <h3>Handout</h3>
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
          <Composer session={session} showText={showText} />
        </section>
        <section className="desk-mixer">
          <div className="desk-display-heading">
            <h3>Playback</h3>
            {host || live
              ? <button className="game-text-button" type="button" onClick={session.stopAll}>Stop all</button>
              : <span>Choose files in Media</span>}
          </div>
          <Playback name="Music" track={session.players.music} stop={() => session.stop("music")} />
          <Playback name="Ambience" track={session.players.ambience} stop={() => session.stop("ambience")} />
          <Playback name="Sound effect" track={session.players.effect} stop={() => session.stop("effect")} />
          <Playback name="Video" track={session.players.screen} stop={session.ready} />
        </section>
      </div>
    </section>
  );
}

function Composer({ session, showText }: Pick<ControlsProps, "session" | "showText">) {
  const [draft, setDraft] = useState(session.getDraft);
  return (
    <>
      <textarea maxLength={50000}
        aria-label="Handout text" autoComplete="off" value={draft} placeholder="Write a message for the table…"
        onChange={(event) => {
          setDraft(event.currentTarget.value);
          session.editDraft(event.currentTarget.value);
        }}
      />
      <button className="btn btn-primary" type="button" disabled={!draft.trim()} onClick={() => showText(draft)}>
        Show handout
      </button>
    </>
  );
}
