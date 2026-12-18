import { useState } from "react";
import { audienceFor } from "../lib/audience";
import { handoutLimit } from "../lib/queue";
import type { DisplaySession, Presentation } from "../lib/session";
import { Mixer } from "./Mixer";
import { OnScreen, ScreenActions } from "./OnScreen";
import { QueuedHandout } from "./QueuedHandout";
import "../display.css";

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
  const { host, scene } = view;
  return (
    <section className="desk-panel desk-display" aria-label="Table display">
      <header className="desk-display-header">
        <div>
          <h2>Table display</h2>
          <p>{live ? "Send handouts and media to live hunters" + (host ? " and the TV." : ". The TV is optional.")
            : host ? "Use the TV window’s controls for full screen. Keep the DM tab visible."
              : "Open the TV here or send a file from Media."}</p>
        </div>
        <div className="desk-window-actions">
          <button className={host ? "btn btn-ghost" : "btn btn-primary"} type="button" onClick={session.open}>
            {host ? "Focus display" : "Open display"}
          </button>
          {host && <button className="btn btn-ghost" type="button" onClick={session.close}
            title="Close the TV and stop the presentation">Close display</button>}
        </div>
      </header>
      <div className="desk-display-body">
        <section className="desk-share">
          <OnScreen session={session} live={live} />
          <div className="desk-share-actions">
            <button className="btn btn-ghost" type="button" onClick={showBattle} disabled={!hasBattle}
              title={hasBattle ? "Show the current battle on the TV" : "Start a battle first"} aria-pressed={scene === "battle"}>
              Battle <small aria-hidden="true">TV only</small>
            </button>
            <button className="btn btn-ghost" type="button" onClick={showChat} disabled={!hasChat}
              title={hasChat ? "Show table chat on the TV" : "Send a table message first"} aria-pressed={scene === "chat"}>
              Chat <small aria-hidden="true">TV only</small>
            </button>
            <ScreenActions session={session} live={live} />
          </div>
          <Composer session={session} showText={showText} audience={audienceFor(!!host, live)} />
        </section>
        <Mixer session={session} active={!!host || live} />
      </div>
    </section>
  );
}

function Composer({ session, showText, audience }: Pick<ControlsProps, "session" | "showText"> & { audience: string }) {
  const [draft, setDraft] = useState(session.getDraft);
  return (
    <>
      <div className="desk-display-heading">
        <h3>Handout</h3>
        <span>{audience}<QueuedHandout queue={session.queue} text={draft} /></span>
      </div>
      <textarea maxLength={handoutLimit}
        aria-label="Handout text" autoComplete="off" value={draft} placeholder="Write a message for the table…"
        onChange={(event) => {
          setDraft(event.currentTarget.value);
          session.editDraft(event.currentTarget.value);
        }}
      />
      <div className="desk-window-actions">
        <button className="btn btn-ghost" type="button" disabled={!draft.trim()} onClick={() => session.queue.addHandout(draft)}
          title="Keep a private copy of this text in the queue for later">
          Queue handout
        </button>
        <button className="btn btn-primary" type="button" disabled={!draft.trim()} onClick={() => showText(draft)}
          aria-description={audience}>
          Show handout
        </button>
      </div>
    </>
  );
}
