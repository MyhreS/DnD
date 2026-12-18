import type { useControlPanel } from "../hooks/useControlPanel";
import type { useTableDisplay } from "../useTableDisplay";

interface Props {
  display: ReturnType<typeof useTableDisplay>;
  live: boolean;
}

export function RestoreControls({ panel }: { panel: ReturnType<typeof useControlPanel> }) {
  const { unread, restore, toggle } = panel;
  return (
    <button type="button" ref={restore} className={"desk-panel-toggle" + (unread ? " chat-unread" : "")} onClick={toggle}
      aria-expanded={false} aria-controls="desk-controls" aria-label="Presentation controls"
      title={unread ? "New table message" : "Show controls"}>
      <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" aria-hidden="true">
        <path d="M3 6h4m4 0h10M3 12h11m4 0h3M3 18h6m4 0h8" />
        <circle cx="9" cy="6" r="2" /><circle cx="16" cy="12" r="2" /><circle cx="11" cy="18" r="2" />
      </svg>
      <span>Controls</span>
    </button>
  );
}

export function DisplayToolbar({ display, live }: Props) {
  const { isOpen, session, open } = display;
  const label = isOpen ? "Close TV" : "Open TV";
  return (
    <div className="desk-tv" role="group" aria-label="Table display controls">
      <button type="button" onClick={isOpen ? session.close : open}
        title={isOpen ? "Close the TV and stop sharing media" : "Open the TV window"}>
        <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
          <rect x="2" y="4" width="20" height="14" rx="1" /><path d="M12 18v3m-5 0h10" />
        </svg>
        <span>{label}</span>
      </button>
      <button type="button" aria-label="Blank TV" onClick={display.ready} disabled={!display.isOpen && !live}
        aria-description={live && !display.isOpen ? "Clear the picture shared with live hunters. Sound keeps playing." : undefined}
        aria-pressed={(display.isOpen || live) && display.scene === "ready"}
        title="Clear shared artwork and return the TV to the hall. Sound keeps playing.">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
          <rect x="2" y="4" width="20" height="16" rx="2" /><path d="m2 16 5-5 5 5 3-3 7 6" /><circle cx="16" cy="9" r="1.5" />
        </svg>
        <span>Blank</span>
      </button>
    </div>
  );
}
