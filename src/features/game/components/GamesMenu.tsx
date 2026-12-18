import type { Game } from "@/types";
import { SelectedHunterSheet } from "@/features/hunter/components/LiveHunterSheet";
import { GameCard } from "./GameCard";
import { SessionSwitchRequests } from "./GameSessionPanels";
import "./games-menu.css";

export function GamesMenu({
  currentGames,
  invitations,
  onRespond,
  busy,
  loading,
  onOpen,
}: {
  currentGames: Game[];
  invitations: Game[];
  onRespond: (game: Game, action: "accept" | "decline") => Promise<void>;
  busy: boolean;
  loading: boolean;
  onOpen: (id: string) => void;
}) {
  const campaigns = new Map<string, Game[]>();
  for (const game of currentGames) {
    // Scope by DM as well. Two DMs can run different campaigns with the same title.
    const key = game.worldId ? JSON.stringify([game.dmUid, game.worldId]) : game.id;
    const group = campaigns.get(key);
    if (group) group.push(game);
    else campaigns.set(key, [game]);
  }

  const lobby = (
    <section className="games-menu hunter-lobby" aria-label="Live campaigns">
      <header className="games-menu-heading">
        <h1 className="page-title" id="games-menu-title">Campaigns</h1>
        <p>Your table, tonight</p>
      </header>
      <SessionSwitchRequests invitations={invitations} hasCurrentSession={currentGames.length > 0} busy={busy} onRespond={onRespond} />
      <nav className="games-menu-list desktop-list" aria-label="Current campaigns">
        {loading ? <p className="games-menu-empty">Loading campaigns…</p> : campaigns.size ? [...campaigns].map(([key, sessions]) => {
          const first = sessions[0];
          if (sessions.length === 1) return <GameCard key={key} game={first} onOpen={() => onOpen(first.id)} />;
          return <details key={key} className="hunter-campaign">
            <summary><strong>{first.worldName}</strong><span>{sessions.length} sessions · DM {first.dmName}</span></summary>
            {sessions.map(session => <button type="button" key={session.id} onClick={() => onOpen(session.id)}>
              <strong>{session.title}</strong>
              <span>{new Date(session.startedAt || session.createdAt).toLocaleDateString(undefined, { dateStyle: "medium" })}</span>
            </button>)}
          </details>;
        }) : invitations.length === 0 && (
          <div className="games-menu-empty">
            <svg viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r="44" /><circle cx="60" cy="60" r="30" /><path d="M60 8v104M8 60h104" /></svg>
            <strong>No current campaigns.</strong>
            <span>Ask the DM to add your Hunter or send you an invitation.</span>
          </div>
        )}
      </nav>
    </section>
  );
  return <><SelectedHunterSheet />{lobby}</>;
}
