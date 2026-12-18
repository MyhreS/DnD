import type { useControlPanel } from "../hooks/useControlPanel";
import type { useTableDisplay } from "../useTableDisplay";

interface Props {
  display: ReturnType<typeof useTableDisplay>;
  panel: ReturnType<typeof useControlPanel>;
  live: boolean;
}

export function DisplayToolbar({ display, live, panel }: Props) {
  const { trigger, enabled, docked, overlay, toggle } = panel;
  const controls = (
    <button type="button" ref={trigger} className="desk-panel-toggle" onClick={toggle}
      aria-expanded={docked || overlay} aria-label="Presentation controls"
      title="Current picture, queue and playback controls">
      <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" aria-hidden="true">
        <path d="M3 6h4m4 0h10M3 12h11m4 0h3M3 18h6m4 0h8" />
        <circle cx="9" cy="6" r="2" /><circle cx="16" cy="12" r="2" /><circle cx="11" cy="18" r="2" />
      </svg>
      <span>Controls</span>
    </button>
  );
  return (
    <aside aria-label="Table display controls">
      {enabled && display.isOpen ? controls : (
        <button type="button" onClick={display.open} aria-label={display.isOpen ? "Focus TV" : "Open TV"}
          title={display.isOpen ? "Focus the TV window" : "Open the TV window"}>
          <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
            <rect x="2" y="4" width="20" height="14" rx="1" /><path d="M12 18v3m-5 0h10" />
          </svg>
          <span>{display.isOpen ? "Focus TV" : "Open TV"}</span>
        </button>
      )}
      <button type="button" aria-label="Blank TV" onClick={display.ready} disabled={!display.isOpen && !live}
        aria-description={live && !display.isOpen ? "Clear the picture shared with live hunters. Sound keeps playing." : undefined}
        aria-pressed={(display.isOpen || live) && display.scene === "ready"}
        title="Clear shared artwork and return the TV to the welcome screen. Sound keeps playing.">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
          <rect x="2" y="4" width="20" height="16" rx="2" /><path d="m2 16 5-5 5 5 3-3 7 6" /><circle cx="16" cy="9" r="1.5" />
        </svg>
        <span>Blank</span>
      </button>
      {enabled && !display.isOpen ? controls : (
        <button type="button" aria-label="Blackout TV" onClick={display.blackout} disabled={!display.isOpen}
          aria-pressed={display.isOpen && display.scene === "blackout"} title="Turn the screen black and keep audio playing">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
            <path d="M3 3l18 18M2 12q3-6 7-7m5 0q5 1 8 7l-2 3M5 8l-3 4q5 8 14 6m-7-8a4 4 0 0 0 5 5" />
          </svg>
          <span>Blackout</span>
        </button>
      )}
    </aside>
  );
}
