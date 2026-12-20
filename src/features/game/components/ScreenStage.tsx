import { useId, type ReactNode } from "react";
import { useTableFeed } from "../hooks/useHunterTable";
import { useScreenDock } from "../hooks/useScreenDock";
import { useScreenNudge } from "../hooks/useScreenNudge";
import { HunterTable } from "./HunterTable";
import "./screen-stage.css";

/** The player's view beside an optional mirror of the DM's screen: a docked
 * column on desktop, an inline 16:9 frame above the content on phones. */
export function ScreenStage({ gameId, className, heading, actions, children }: {
  gameId: string | null; className?: string; heading?: ReactNode;
  /** Quiet extras stacked above the screen toggle, e.g. Leave campaign. */
  actions?: ReactNode; children: ReactNode;
}) {
  const { open, mounted, toggle } = useScreenDock();
  const table = useTableFeed(gameId);
  const id = useId();
  const fresh = useScreenNudge(gameId, table.feed, table.ready, open);
  const live = !!table.feed.screen || (table.feed.music?.kind === "audio" && table.feed.music.playing);
  return (
    <div className={className ? "screen-stage " + className : "screen-stage"} data-open={open || undefined}>
      <div className="screen-stage-bar">
        {heading}
        <div className="screen-stage-actions">
        {actions}
        <button type="button" className="screen-toggle" aria-expanded={open} aria-controls={id} onClick={toggle}>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"
            strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <rect x="3" y="5" width="18" height="12" rx="1" /><path d="M8 20h8M12 17v3" />
          </svg>
          {open ? "Hide screen" : "See screen"}
          {fresh ? <i className="hunter-screen-new"><span className="visually-hidden">New on screen</span></i>
            : live && !open && <i className="hunter-screen-live"><span className="visually-hidden">(showing now)</span></i>}
        </button>
        </div>
      </div>
      <aside className="screen-stage-panel" id={id} aria-label="Table screen" inert={!open}>
        <div className="screen-stage-clip">
          <div className="screen-stage-inner">
            {mounted && <HunterTable gameId={gameId} table={table} active={open} onClose={toggle} />}
          </div>
        </div>
      </aside>
      <div className="screen-stage-main">{children}</div>
    </div>
  );
}
