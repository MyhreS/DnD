import { SessionNotesLeaf } from "@/features/hunter/components/appsheet/SessionNotesLeaf";
import type { Game, HunterCard } from "@/types";
import type { TableFeed } from "../hooks/useHunterTable";
import type { SessionPanelState, SessionView } from "../hooks/useSessionPanel";
import { HunterTable } from "./HunterTable";
import { PlayerShopPanel } from "./PlayerShopPanel";

const titles: Record<SessionView, string> = { notes: "Session notes", shop: "Shop" };

/** What the rail opens: the optional session screen on top, then this
 * session's notes or its shop. A docked column on desktop; on phones the
 * screen floats under the top bar and the page slides up as a sheet. */
export function SessionPanel({ panel, game, hunter, gameId, table, live }: {
  panel: SessionPanelState; game: Game; hunter?: HunterCard;
  gameId: string | null; table: TableFeed; live: boolean;
}) {
  const { view, sheet, screen, expanded } = panel;
  return (
    <aside className="session-panel" aria-label="Session" data-sheet={sheet ? "" : undefined}>
      {screen && <div className="session-screen" data-expanded={expanded ? "" : undefined}>
        <HunterTable gameId={gameId} table={table} active={screen}
          expanded={expanded} onExpand={panel.toggleExpanded} onClose={panel.toggleScreen} />
      </div>}
      {screen && expanded && <button type="button" className="session-scrim is-screen" tabIndex={-1}
        aria-label="Minimize the session screen" onClick={panel.toggleExpanded} />}
      {sheet && <button type="button" className="session-scrim is-sheet" tabIndex={-1}
        aria-label="Close the session panel" onClick={panel.closeSheet} />}
      <section className="session-sheet" id="session-sheet" aria-label={titles[view]}>
        <header className="session-sheet-head">
          <h2>{titles[view]}</h2>
          <div className="session-sheet-tabs" role="group" aria-label="Session page">
            {(["notes", "shop"] as const).map(item => (
              <button type="button" key={item} aria-pressed={view === item} onClick={() => panel.show(item)}>
                {item === "notes" ? "Notes" : "Shop"}
              </button>
            ))}
          </div>
          <button type="button" className="session-sheet-close" onClick={panel.closeSheet} aria-label="Close" title="Close">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7"
              strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg>
          </button>
        </header>
        <div className="session-sheet-body" key={view}>
          {view === "notes"
            ? hunter ? <SessionNotesLeaf id="session-panel-notes" card={hunter} sessionId={game.id} readOnly={false} />
              : <p className="session-empty">Notes open once your Hunter is at the table.</p>
            : <PlayerShopPanel game={game} characterId={hunter?.id} coins={hunter?.coins ?? 0} live={live}
              closed={<div className="session-empty">
                <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.2"
                  strokeLinejoin="round" aria-hidden="true"><path d="M3 10l2-6h14l2 6a3 3 0 0 1-6 0 3 3 0 0 1-6 0 3 3 0 0 1-6 0ZM5 13v7h14v-7M10 20v-5h4v5" /></svg>
                <p>The shop is closed</p>
                <small>When {game.dmName || "the DM"} opens it, the wares show up here.</small>
              </div>} />}
        </div>
      </section>
    </aside>
  );
}
