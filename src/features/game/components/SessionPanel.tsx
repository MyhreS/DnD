import type { ReactNode, RefObject } from "react";
import { Chevron } from "@/features/campaignDesk/display/components/ControlRail";
import { SessionNotesLeaf } from "@/features/hunter/components/appsheet/SessionNotesLeaf";
import type { PublicBattle } from "@/features/campaignDesk/types";
import type { Game, HunterCard } from "@/types";
import type { SessionScreenFeed } from "../hooks/useSessionScreenFeed";
import type { SessionPanelState } from "../hooks/useSessionPanel";
import { SessionScreenLobby } from "./SessionScreenLobby";
import { SessionScreenMirror } from "./SessionScreenMirror";
import { PlayerShopPanel } from "./PlayerShopPanel";
import { PlayersCardGuide } from "./PlayersCardGuide";
import { PlayersCardPdf, Rules } from "@/features/rules/Rules";
import { SessionIcon } from "./SessionRail";
import { SessionIdleSections } from "./SessionIdleSections";
import { useScreenDialog } from "../hooks/useScreenDialog";
import { SessionBattleSection } from "./SessionBattleSection";

/** The session panel, laid out as the DM's Controls: a header with its fold
 * arrow, then one scrolling column of headed sections: the session screen
 * (desktop), the battle, the shop, the session notes, the Players Card and the Rules
 * library. Before a session starts the first three stay in place, disabled
 * under a "Session has not started" veil. On phones the column slides up as
 * a sheet and the screen floats under the top bar. */
export function SessionPanel({ panel, body, compact, game, dm, hunter, gameId, table, live, fresh, battle = null }: {
  panel: SessionPanelState; body: RefObject<HTMLDivElement | null>; compact: boolean;
  /** The live session, or null: then its sections show as not started. */
  game: Game | null;
  /** The campaign's DM, named in the not-started veil. */
  dm?: string;
  hunter?: HunterCard;
  gameId: string | null; table: SessionScreenFeed; live: boolean; fresh: boolean;
  /** The public battle, for the session screen tile. */
  battle?: PublicBattle | null;
}) {
  const { sheet, screen, expanded, collapsed } = panel;
  const tile = game && screen && <SessionScreenTile expanded={expanded} onMinimize={panel.toggleExpanded}>
    <SessionScreenMirror gameId={gameId} table={table} active={screen} battle={battle}
      lobby={<SessionScreenLobby game={game} />}
      expanded={expanded} onExpand={panel.toggleExpanded} onClose={panel.toggleScreen} />
  </SessionScreenTile>;
  return (
    <aside className="session-panel" id="session-panel" aria-label="Session" data-sheet={sheet ? "" : undefined}
      data-collapsed={!compact && collapsed ? "" : undefined} inert={!compact && collapsed}>
      {compact && tile}
      {compact && sheet && <button type="button" className="session-scrim is-sheet" tabIndex={-1}
        aria-label="Close the session panel" onClick={panel.closeSheet} />}
      <div className="session-sheet">
        <header className="session-panel-head">
          <h2>Session</h2>
          <button type="button" className="session-fold" onClick={compact ? panel.closeSheet : panel.toggleCollapsed}
            aria-expanded aria-controls="session-panel" aria-label={compact ? "Close" : "Collapse the session panel"}
            title={compact ? "Close" : "Collapse"}>
            <Chevron />
          </button>
        </header>
        <div className="session-panel-body" ref={body}>
          {game ? <LiveSections panel={panel} compact={compact} game={game} hunter={hunter} tile={tile} live={live} fresh={fresh} battle={battle} />
            : <SessionIdleSections dm={dm || "the DM"} />}
          <section className="session-section" data-section="card" aria-labelledby="session-card-title">
            <header className="session-section-head">
              <h3 id="session-card-title">Players Card</h3>
              <PlayersCardPdf />
            </header>
            <PlayersCardGuide />
          </section>
          <section className="session-section rule-session" data-section="rules" aria-labelledby="session-rules-title">
            <header className="session-section-head"><h3 id="session-rules-title">Rules</h3></header>
            <Rules card={false} />
          </section>
        </div>
      </div>
    </aside>
  );
}

/** The screen's tile: a dialog shown in place, raised modal over the whole
 * window while expanded. Escape or a click on its backdrop minimizes it. */
function SessionScreenTile({ expanded, onMinimize, children }: {
  expanded: boolean; onMinimize: () => void; children: ReactNode;
}) {
  const dialog = useScreenDialog(expanded);
  return <dialog ref={dialog} className="session-screen" data-expanded={expanded ? "" : undefined}
    aria-label={expanded ? "Session screen, expanded" : undefined}
    onCancel={event => { event.preventDefault(); if (expanded) onMinimize(); }}
    onClick={event => { if (expanded && event.target === event.currentTarget) onMinimize(); }}>
    {children}
  </dialog>;
}

/** What only a live session adds: the screen (desktop), the battle, the shop and notes. */
function LiveSections({ panel, compact, game, hunter, tile, live, fresh, battle }: {
  panel: SessionPanelState; compact: boolean; game: Game; hunter?: HunterCard;
  tile: ReactNode; live: boolean; fresh: boolean; battle: PublicBattle | null;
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
    <SessionBattleSection battle={battle} characterId={hunter?.id} />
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
      {hunter ? <SessionNotesLeaf id="session-panel-notes" card={hunter} sessionId={game.id} readOnly={false}
        addLabel="Add note" />
        : <p className="session-section-note">Notes open once your Hunter is at the table.</p>}
    </section>
  </>;
}
