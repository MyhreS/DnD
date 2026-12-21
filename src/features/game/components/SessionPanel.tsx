import type { ReactNode, RefObject } from "react";
import { Chevron } from "@/features/campaignDesk/display/components/ControlRail";
import { SessionNotesLeaf } from "@/features/hunter/components/appsheet/SessionNotesLeaf";
import type { PublicBattle } from "@/features/campaignDesk/types";
import type { Game, HunterCard } from "@/types";
import type { SessionScreenFeed } from "../hooks/useSessionScreenFeed";
import type { SessionPanelState } from "../hooks/useSessionPanel";
import { SessionScreenMirror } from "./SessionScreenMirror";
import { PlayerShopPanel } from "./PlayerShopPanel";
import { PlayersCardGuide } from "./PlayersCardGuide";
import { SessionIcon } from "./SessionRail";

/** The session panel, laid out as the DM's Controls: a header with its fold
 * arrow, then one scrolling column. A live session stacks the session screen
 * (desktop), the shop and the session notes; the Players Card is always
 * there. On phones the column slides up as a sheet and the screen floats
 * under the top bar. */
export function SessionPanel({ panel, body, compact, game, hunter, gameId, table, live, fresh, battle = null }: {
  panel: SessionPanelState; body: RefObject<HTMLDivElement | null>; compact: boolean;
  /** The live session, or null: then the panel only holds the Players Card. */
  game: Game | null; hunter?: HunterCard;
  gameId: string | null; table: SessionScreenFeed; live: boolean; fresh: boolean;
  /** The public battle, for the session screen tile. */
  battle?: PublicBattle | null;
}) {
  const { sheet, screen, expanded, collapsed } = panel;
  const tile = game && screen && <div className="session-screen" data-expanded={expanded ? "" : undefined}>
    <SessionScreenMirror gameId={gameId} table={table} active={screen} battle={battle}
      expanded={expanded} onExpand={panel.toggleExpanded} onClose={panel.toggleScreen} />
  </div>;
  return (
    <aside className="session-panel" id="session-panel" aria-label={game ? "Session" : "Players Card"} data-sheet={sheet ? "" : undefined}
      data-collapsed={!compact && collapsed ? "" : undefined} inert={!compact && collapsed}>
      {compact && tile}
      {tile && expanded && <button type="button" className="session-scrim is-screen" tabIndex={-1}
        aria-label="Minimize the session screen" onClick={panel.toggleExpanded} />}
      {compact && sheet && <button type="button" className="session-scrim is-sheet" tabIndex={-1}
        aria-label="Close the session panel" onClick={panel.closeSheet} />}
      <div className="session-sheet">
        <header className="session-panel-head">
          <h2>{game ? "Session" : "Players Card"}</h2>
          <button type="button" className="session-fold" onClick={compact ? panel.closeSheet : panel.toggleCollapsed}
            aria-expanded aria-controls="session-panel" aria-label={compact ? "Close" : game ? "Collapse the session panel" : "Collapse the Players Card"}
            title={compact ? "Close" : "Collapse"}>
            <Chevron />
          </button>
        </header>
        <div className="session-panel-body" ref={body}>
          {game && <LiveSections panel={panel} compact={compact} game={game} hunter={hunter} tile={tile} live={live} fresh={fresh} />}
          <section className="session-section" data-section="card" aria-labelledby={game ? "session-card-title" : undefined}
            aria-label={game ? undefined : "Players Card"}>
            {game && <header className="session-section-head"><h3 id="session-card-title">Players Card</h3></header>}
            <PlayersCardGuide />
          </section>
        </div>
      </div>
    </aside>
  );
}

/** What only a live session adds: the screen (desktop), the shop and notes. */
function LiveSections({ panel, compact, game, hunter, tile, live, fresh }: {
  panel: SessionPanelState; compact: boolean; game: Game; hunter?: HunterCard;
  tile: ReactNode; live: boolean; fresh: boolean;
}) {
  const { screen } = panel;
  const dm = game.dmName || "the DM";
  return <>
    {!compact && <section className="session-section" data-section="screen">
      <header className="session-section-head">
        <h3>Session screen</h3>
        <button type="button" className="session-switch" onClick={panel.toggleScreen} aria-pressed={screen}
          aria-label="Session screen" title={screen ? "Turn the session screen off" : "Show the session screen"}>
          {fresh && <i className="session-rail-dot is-new" />}
          <span aria-hidden="true">{screen ? "On" : "Off"}</span><b aria-hidden="true" />
        </button>
      </header>
      {tile || <p className="session-section-note">
        {fresh ? <><strong>{dm} put something new on the screen.</strong> Turn it on to see it.</>
          : <>Off. Turn it on to follow what {dm} shows the table.</>}
      </p>}
    </section>}
    <section className="session-section" data-section="shop" aria-labelledby="session-shop-title">
      <header className="session-section-head"><h3 id="session-shop-title">Shop</h3></header>
      <PlayerShopPanel game={game} characterId={hunter?.id} coins={hunter?.coins ?? 0} live={live}
        closed={<div className="session-empty">
          <SessionIcon section="shop" size={28} />
          <p>The shop is closed</p>
          <small>When {dm} opens it, the wares show up here.</small>
        </div>} />
    </section>
    <section className="session-section" data-section="notes" aria-labelledby="session-notes-title">
      <header className="session-section-head"><h3 id="session-notes-title">Session notes</h3></header>
      {hunter ? <SessionNotesLeaf id="session-panel-notes" card={hunter} sessionId={game.id} readOnly={false} pinned
        addLabel="Add note" />
        : <p className="session-section-note">Notes open once your Hunter is at the table.</p>}
    </section>
  </>;
}
