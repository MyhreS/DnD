import type { ReactNode } from "react";
import { Chevron } from "@/features/campaignDesk/display/components/ControlRail";
import type { SessionPanelState, SessionView } from "../hooks/useSessionPanel";

const stroke = { fill: "none", stroke: "currentColor", strokeWidth: 1.6, strokeLinecap: "round", strokeLinejoin: "round" } as const;

function Icon({ children }: { children: ReactNode }) {
  return <svg width="22" height="22" viewBox="0 0 24 24" {...stroke} aria-hidden="true">{children}</svg>;
}

const pages: { view: SessionView; name: string; label: string; icon: ReactNode }[] = [
  { view: "notes", name: "Session notes", label: "Notes",
    icon: <><path d="M6 3.5h9l3.5 3.5v13.5H6z" /><path d="M14.5 3.5V7.5h4M9 11h6.5M9 14h6.5M9 17h4" /></> },
  { view: "shop", name: "Shop", label: "Shop",
    icon: <path d="M3 10l2-6h14l2 6a3 3 0 0 1-6 0 3 3 0 0 1-6 0 3 3 0 0 1-6 0ZM5 13v7h14v-7M10 20v-5h4v5" /> },
];

/** The session panel's entries: on desktop a slim rail on the panel's right
 * edge that also folds the panel away, as the DM's Controls do; on phones a
 * compact group in the top bar that slides the panel up. */
export function SessionRail({ panel, fresh, playing, shopOpen }: {
  panel: SessionPanelState;
  /** The DM put something new on the screen while it was off. */
  fresh: boolean;
  /** Something is showing or playing on the screen right now. */
  playing: boolean;
  shopOpen: boolean;
}) {
  return (
    <nav className="session-rail" aria-label="Session panel">
      <button type="button" className="session-rail-fold" onClick={panel.toggleCollapsed} aria-controls="session-sheet"
        aria-expanded={!panel.collapsed} aria-label="Session panel" title={panel.collapsed ? "Expand the session panel" : "Collapse the session panel"}>
        <Chevron back={panel.collapsed} />
      </button>
      {pages.map(page => (
        <button type="button" key={page.view} className="session-rail-page" onClick={() => panel.show(page.view)}
          aria-controls="session-sheet" aria-current={panel.view === page.view ? "true" : undefined}
          data-open={panel.sheet && panel.view === page.view ? "" : undefined} aria-label={page.name} title={page.name}>
          <Icon>{page.icon}</Icon>
          <span aria-hidden="true">{page.label}</span>
          {page.view === "shop" && shopOpen && panel.view !== "shop" &&
            <i className="session-rail-dot is-shop"><span className="visually-hidden">(open)</span></i>}
        </button>
      ))}
      <button type="button" className="session-rail-screen" onClick={panel.toggleScreen} aria-pressed={panel.screen}
        aria-label="Session screen" title={panel.screen ? "Turn the session screen off" : "Show the session screen"}>
        <Icon><rect x="3" y="4.5" width="18" height="12" rx="1" /><path d="M9 20h6M12 16.5V20" /></Icon>
        <span aria-hidden="true">Screen</span>
        {fresh ? <i className="session-rail-dot is-new"><span className="visually-hidden">New on screen</span></i>
          : playing && !panel.screen && <i className="session-rail-dot is-live"><span className="visually-hidden">(showing now)</span></i>}
      </button>
    </nav>
  );
}
