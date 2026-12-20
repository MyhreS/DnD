import type { Game } from "@/types";
import type { CampaignPlay } from "../hooks/useCampaignPlay";
import { HunterCampaigns } from "./HunterCampaigns";
import { GameCard } from "./GameCard";
import { SessionSwitchRequests } from "./GameSessionPanels";
import "./games-menu.css";

export function GamesMenu({
  play,
  currentGames,
  invitations,
  onRespond,
  busy,
  loading,
  onOpen,
}: {
  play: CampaignPlay;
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

  // The lobby only picks a campaign. The hunter's full sheet opens once they
  // are in one (HunterWaiting); here it would cover the code field and invites.
  return (
    <section className="games-menu hunter-lobby" aria-label="Live campaigns">
      <header className="games-menu-heading">
        <div>
          <h1 className="page-title" id="games-menu-title">Campaigns</h1>
        </div>
      </header>
      <HunterCampaigns play={play} hasSessions={!!(invitations.length || campaigns.size)} />
      <SessionSwitchRequests invitations={invitations} hasCurrentSession={currentGames.length > 0} busy={busy} onRespond={onRespond} />
      <nav className="games-menu-list desktop-list" aria-label="Current campaigns">
        {loading ? <p className="games-menu-empty">Loading campaigns…</p> : [...campaigns].map(([key, sessions]) => {
          const first = sessions[0];
          if (sessions.length === 1) return <GameCard key={key} game={first} onOpen={() => onOpen(first.id)} />;
          return <details key={key} className="hunter-campaign">
            <summary><strong>{first.worldName}</strong><span>{sessions.length} sessions · DM {first.dmName}</span></summary>
            {sessions.map(session => <button type="button" key={session.id} onClick={() => onOpen(session.id)}>
              <strong>{session.title}</strong>
              <span>{new Date(session.endedAt || session.createdAt).toLocaleDateString(undefined, { dateStyle: "medium" })}</span>
            </button>)}
          </details>;
        })}
      </nav>
    </section>
  );
}
