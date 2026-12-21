import type { ReactNode } from "react";
import { sections, type Section, type useControlPanel } from "../hooks/useControlPanel";

const stroke = { fill: "none", stroke: "currentColor", strokeWidth: 1.6, strokeLinecap: "round", strokeLinejoin: "round" } as const;

/** Points right while the panel is open (collapse), left on the rail (expand). */
export function Chevron({ back }: { back?: boolean }) {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" {...stroke} aria-hidden="true">
      <path d={back ? "M14.5 6 8.5 12l6 6" : "m9.5 6 6 6-6 6"} />
    </svg>
  );
}

const icons: Record<Section, ReactNode> = {
  Overview: <><rect x="3" y="4.5" width="18" height="12" rx="1" /><path d="M9 20h6M12 16.5V20" /></>,
  Handout: <><path d="M6 3.5h9l3.5 3.5v13.5H6z" /><path d="M14.5 3.5V7.5h4M9 11h6.5M9 14h6.5M9 17h4" /></>,
  Shop: <path d="M3 10l2-6h14l2 6a3 3 0 0 1-6 0 3 3 0 0 1-6 0 3 3 0 0 1-6 0ZM5 13v7h14v-7M10 20v-5h4v5" />,
  Players: <><circle cx="9" cy="8.5" r="3" /><path d="M3.5 19.5c.5-3.4 2.6-5.3 5.5-5.3s5 1.9 5.5 5.3" />
    <path d="M15.5 5.8a3 3 0 0 1 0 5.6M17 14.6c2 .6 3.2 2.3 3.5 4.9" /></>,
};

/** On desktop a collapsed Controls panel folds into this rail on the right edge. */
export function ControlRail({ panel, onEndBattle, added }: { panel: ReturnType<typeof useControlPanel>; onEndBattle?: () => void; added?: boolean }) {
  const { rail, toggle, expand, section } = panel;
  return (
    <nav className="desk-rail" aria-label="Controls rail">
      <button type="button" ref={rail} className="desk-rail-expand" onClick={toggle}
        aria-expanded={false} aria-controls="desk-controls" aria-label="Presentation controls" title="Expand controls">
        <Chevron back />
      </button>
      {sections.map(item => (
        <button type="button" key={item} onClick={() => expand(item)} aria-controls="desk-controls"
          aria-current={panel.screen === "session" && section === item ? "true" : undefined} aria-label={"Open " + item.toLowerCase()} title={item}>
          <svg width="22" height="22" viewBox="0 0 24 24" {...stroke} aria-hidden="true">{icons[item]}</svg>
        </button>
      ))}
      <button type="button" onClick={panel.openBoard} aria-controls="desk-controls" data-added={added ? "" : undefined}
        aria-current={panel.screen === "dm" ? "true" : undefined} aria-label="Open DM screen" title={added ? "Added to DM screen. Open it" : "DM screen"}>
        <svg width="22" height="22" viewBox="0 0 24 24" {...stroke} aria-hidden="true"><path d="M3 4.5h18v12H3zM9 20h6M12 16.5V20M7 8.5h5m-5 3h8" /></svg>
      </button>
      {onEndBattle && <button type="button" className="desk-rail-end" onClick={onEndBattle}
        aria-label="End battle" title="End battle">
        <svg width="22" height="22" viewBox="0 0 24 24" {...stroke} aria-hidden="true">
          <path d="M4 4l9.5 9.5M20 4l-9.5 9.5M3.5 15.5l5 5M20.5 15.5l-5 5M6 18l3-3M18 18l-3-3" />
        </svg>
      </button>}
    </nav>
  );
}

export function RestoreControls({ panel, added }: { panel: ReturnType<typeof useControlPanel>; added?: boolean }) {
  const { restore, toggle } = panel;
  return (
    <button type="button" ref={restore} className="desk-panel-toggle" onClick={toggle} data-added={added ? "" : undefined}
      aria-expanded={false} aria-controls="desk-controls" aria-label="Presentation controls"
      title="Show controls">
      <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" aria-hidden="true">
        <path d="M3 6h4m4 0h10M3 12h11m4 0h3M3 18h6m4 0h8" />
        <circle cx="9" cy="6" r="2" /><circle cx="16" cy="12" r="2" /><circle cx="11" cy="18" r="2" />
      </svg>
      <span>Controls</span>
    </button>
  );
}
