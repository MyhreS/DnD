import type { ReactNode } from "react";
import { Chevron } from "@/features/campaignDesk/display/components/ControlRail";
import type { SessionPanelState, SessionSection } from "../hooks/useSessionPanel";

const stroke = { fill: "none", stroke: "currentColor", strokeWidth: 1.6, strokeLinecap: "round", strokeLinejoin: "round" } as const;

export function SessionIcon({ section, size = 22 }: { section: SessionSection; size?: number }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" {...stroke} aria-hidden="true">{icons[section]}</svg>;
}

const icons: Record<SessionSection, ReactNode> = {
  screen: <><rect x="3" y="4.5" width="18" height="12" rx="1" /><path d="M9 20h6M12 16.5V20" /></>,
  battle: <><path d="M5 4l9.5 9.5M4 4h3.5L17 13.5M14.5 17.5l3-3 2.5 2.5-3 3zM19 4l-9.5 9.5M20 4h-3.5L7 13.5M9.5 17.5l-3-3L4 17l3 3z" /></>,
  shop: <path d="M3 10l2-6h14l2 6a3 3 0 0 1-6 0 3 3 0 0 1-6 0 3 3 0 0 1-6 0ZM5 13v7h14v-7M10 20v-5h4v5" />,
  notes: <><path d="M6 3.5h9l3.5 3.5v13.5H6z" /><path d="M14.5 3.5V7.5h4M9 11h6.5M9 14h6.5M9 17h4" /></>,
  card: <><rect x="4" y="3.5" width="16" height="17" rx="1.5" /><path d="M8 8h8M8 12h8M8 16h5" /><path d="M4 6.5h16" opacity=".55" /></>,
  rules: <><path d="M12 6.5Q8 4 3.5 4.5v14q4.5-.5 8.5 2 4-2.5 8.5-2v-14Q16 4 12 6.5v14" /><path d="M6 8.5l3.5.8M6 12l3.5.8M14.5 9.3 18 8.5M14.5 12.8 18 12" /></>,
};
const pages: { section: "battle" | "shop" | "notes" | "card" | "rules"; name: string; label: string; sessionOnly: boolean }[] = [
  { section: "battle", name: "Battle", label: "Battle", sessionOnly: true },
  { section: "shop", name: "Shop", label: "Shop", sessionOnly: true },
  { section: "notes", name: "Session notes", label: "Notes", sessionOnly: true },
  { section: "card", name: "Players Card", label: "Card", sessionOnly: false },
  { section: "rules", name: "Rules", label: "Rules", sessionOnly: false },
];

/** The session panel's entries. On desktop the folded panel becomes this rail,
 * as the DM's Controls do: an entry unfolds the panel at its section. On
 * phones a compact group in the top bar slides the panel up, and Screen
 * turns the floating session screen on or off. */
export function SessionRail({ panel, compact, live, fresh, playing, shopOpen, fighting = false, up = false }: {
  panel: SessionPanelState;
  /** Phone layout: the rail sits in the top bar. */
  compact: boolean;
  /** A session is live; otherwise the screen, shop and notes entries are dimmed
   * and open their not-started sections. */
  live: boolean;
  /** The DM put something new on the screen while it was off. */
  fresh: boolean;
  /** Something is showing or playing on the screen right now. */
  playing: boolean;
  shopOpen: boolean;
  /** A battle is running, and whether it is this hunter's turn. */
  fighting?: boolean;
  up?: boolean;
}) {
  const nudge = fresh ? <i className="session-rail-dot is-new"><span className="visually-hidden">New on the session screen</span></i>
    : playing && !panel.screen && <i className="session-rail-dot is-live"><span className="visually-hidden">(showing now)</span></i>;
  const screen = !live
    ? <button type="button" className="session-rail-screen" data-idle="" aria-controls="session-panel"
      onClick={() => compact ? panel.toggleSheet("screen") : panel.open("screen")}
      data-open={compact && panel.sheet === "screen" ? "" : undefined}
      aria-label="Session screen (session has not started)" title="Session screen · session has not started">
      <SessionIcon section="screen" />{compact && <span aria-hidden="true">Screen</span>}
    </button>
    : compact
    ? <button type="button" className="session-rail-screen" onClick={panel.toggleScreen} aria-pressed={panel.screen}
      aria-label="Session screen" title={panel.screen ? "Turn the session screen off" : "Show the session screen"}>
      <SessionIcon section="screen" /><span aria-hidden="true">Screen</span>{nudge}
    </button>
    : <button type="button" className="session-rail-screen" onClick={() => panel.open("screen")} aria-controls="session-panel"
      aria-label="Session screen" title="Session screen">
      <SessionIcon section="screen" />{nudge}
    </button>;
  return (
    <nav className="session-rail" aria-label="Session panel">
      {!compact && <button type="button" className="session-rail-expand" onClick={panel.toggleCollapsed}
        aria-expanded={false} aria-controls="session-panel" aria-label="Expand the session panel" title="Expand">
        <Chevron back />
      </button>}
      {!compact && screen}
      {pages.map(page => {
        const idle = !live && page.sessionOnly;
        return <button type="button" key={page.section} className="session-rail-page" aria-controls="session-panel"
          onClick={() => compact ? panel.toggleSheet(page.section) : panel.open(page.section)}
          data-idle={idle ? "" : undefined} data-open={compact && panel.sheet === page.section ? "" : undefined}
          aria-label={idle ? `${page.name} (session has not started)` : page.name}
          title={idle ? `${page.name} · session has not started` : page.name}>
          <SessionIcon section={page.section} />
          {compact && <span aria-hidden="true">{page.label}</span>}
          {page.section === "battle" && fighting && <i className={up ? "session-rail-dot is-new" : "session-rail-dot is-live"}>
            <span className="visually-hidden">{up ? "(your turn)" : "(in progress)"}</span></i>}
          {page.section === "shop" && shopOpen && <i className="session-rail-dot is-shop"><span className="visually-hidden">(open)</span></i>}
        </button>;
      })}
      {compact && screen}
    </nav>
  );
}
