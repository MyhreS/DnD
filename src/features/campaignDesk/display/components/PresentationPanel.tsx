import type { ReactNode } from "react";
import { useDrawer, type useControlPanel } from "../hooks/useControlPanel";
import { audienceFor } from "../lib/audience";
import type { useTableDisplay } from "../useTableDisplay";
import { Mixer } from "./Mixer";
import { OnScreen, ScreenActions } from "./OnScreen";
import { QueueBar } from "./QueueBar";
import "../panel.css";

interface Props {
  display: ReturnType<typeof useTableDisplay>;
  panel: ReturnType<typeof useControlPanel>;
  live: boolean;
  pausePreview: () => void;
  turn: (chapter: "Media" | "Display") => void;
}

export function PresentationPanel({ display, panel, live, pausePreview, turn }: Props) {
  const { session, isOpen } = display;
  const audience = audienceFor(isOpen, live);
  const queue = { session, audience, pausePreview };
  const bar = <QueueBar {...queue} />;
  if (!panel.docked && !panel.overlay) return bar;

  function go(chapter: "Media" | "Display") {
    if (panel.overlay) panel.close();
    turn(chapter);
  }

  const controls = (
    <aside className="desk-panel desk-console" aria-label="Presentation controls">
      <header className="desk-display-heading">
        <h2>{audience}</h2>
        <button type="button" className="game-text-button" aria-label={panel.docked ? "Collapse controls" : "Close controls"}
          onClick={panel.close}>{panel.docked ? "Collapse ›" : "Close ×"}</button>
      </header>
      <div className="desk-console-body">
        <OnScreen session={session} live={live} />
        {display.notice && <p className="desk-console-notice" role="status">{display.notice}</p>}
        <div className="desk-share-actions">
          <ScreenActions session={session} live={live} />
          {isOpen && display.hasBattle && (
            <button type="button" className="btn btn-ghost" onClick={display.showBattle}
              aria-label="Show battle on TV" aria-pressed={display.scene === "battle"}>
              Battle <small aria-hidden="true">TV only</small>
            </button>
          )}
        </div>
        <QueueBar {...queue} compact />
        <Mixer session={session} active compact />
      </div>
      <footer>
        <button type="button" className="game-text-button" aria-label="Choose media" onClick={() => go("Media")}>
          <span className="desk-media-verb">Choose </span>Media
        </button>
        {isOpen && <button type="button" className="game-text-button" onClick={session.open}>Focus TV</button>}
        <button type="button" className="game-text-button" onClick={() => go("Display")}>Full controls ›</button>
      </footer>
    </aside>
  );
  // A native modal makes the rest of the desk inert. Leave the bar in
  // place behind it so the chapter doesn't jump when the drawer opens.
  return panel.docked ? controls : <>{bar}<Drawer close={panel.close}>{controls}</Drawer></>;
}

function Drawer({ children, close }: { children: ReactNode; close: () => void }) {
  const dialog = useDrawer();
  return (
    <dialog className="desk-drawer" ref={dialog} aria-label="Presentation controls"
      onCancel={event => { if (event.target === event.currentTarget) close(); }}
      onClick={event => { if (event.target === event.currentTarget) close(); }}>
      {children}
    </dialog>
  );
}
