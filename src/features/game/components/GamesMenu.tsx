import { useState } from "react";
import { Link, useMatch } from "react-router-dom";
import type { Game } from "@/types";
import { SelectedHunterSheet } from "@/features/hunter/components/LiveHunterSheet";
import type { CampaignPlay } from "../hooks/useCampaignPlay";
import { HunterCampaigns } from "./HunterCampaigns";
import { GameCard } from "./GameCard";
import { SessionSwitchRequests } from "./GameSessionPanels";
import "./games-menu.css";

function HistoryIcon() {
  return <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3.5 12a8.5 8.5 0 1 0 2.5-6.04L3.5 8.5" /><path d="M3.5 4.5v4h4M12 7v5l3.5 2" /></svg>;
}

export function GamesMenu({
  play,
  currentGames,
  previousGames,
  invitations,
  onRespond,
  busy,
  showingPrevious: historySelected,
  loading,
  onTogglePrevious,
  onOpen,
}: {
  play: CampaignPlay;
  currentGames: Game[];
  previousGames: Game[];
  invitations: Game[];
  onRespond: (game: Game, action: "accept" | "decline") => Promise<void>;
  busy: boolean;
  showingPrevious: boolean;
  loading: boolean;
  onTogglePrevious: () => void;
  onOpen: (id: string) => void;
}) {
  // Only the separate My sessions page lets players browse their history.
  const isSessionLibrary = useMatch("/game") !== null;
  const showingPrevious = isSessionLibrary && historySelected;
  const [query, setQuery] = useState("");
  const search = isSessionLibrary ? query : "";
  const term = search.trim().toLocaleLowerCase();
  const matches = (game: Game) => !term || [game.title, game.worldName, game.dmName].join(" ").toLocaleLowerCase().includes(term);
  const requests = showingPrevious ? [] : invitations.filter(matches);
  const campaigns = new Map<string, Game[]>();
  for (const game of (showingPrevious ? previousGames : currentGames).filter(matches)) {
    // Scope by DM as well. Two DMs can run different campaigns with the same title.
    const key = game.worldId ? JSON.stringify([game.dmUid, game.worldId]) : game.id;
    const group = campaigns.get(key);
    if (group) group.push(game);
    else campaigns.set(key, [game]);
  }
  const listName = showingPrevious ? "Previous campaigns" : "Current campaigns";

  const lobby = (
    <section className="games-menu hunter-lobby" aria-label="Live campaigns">
      <header className="games-menu-heading">
        <div>
          <h1 className="page-title" id="games-menu-title">Campaigns</h1>
          {isSessionLibrary && <p>{showingPrevious ? "Sessions you have played" : "Your table, tonight"}</p>}
        </div>
        {isSessionLibrary && (
          <div className="games-menu-actions">
            <button
              className="games-menu-switch"
              type="button"
              aria-pressed={showingPrevious}
              aria-label={showingPrevious ? "Show current campaigns" : "Show previous campaigns"}
              onClick={onTogglePrevious}
            >
              <HistoryIcon />
              <span>{showingPrevious ? "Current" : "Previous"}</span>
            </button>
          </div>
        )}
      </header>

      {isSessionLibrary && (
        <div className="campaign-search">
          <input type="search" className="input" aria-label="Search campaigns" placeholder="Campaign, session or DM…"
            value={search} onChange={(event) => setQuery(event.currentTarget.value)} />
          <Link to="/play/dm">Play as DM ›</Link>
        </div>
      )}
      {!isSessionLibrary && <HunterCampaigns play={play} hasSessions={!!(requests.length || campaigns.size)} />}
      <SessionSwitchRequests invitations={requests} hasCurrentSession={currentGames.length > 0} busy={busy} onRespond={onRespond} />
      <nav className="games-menu-list desktop-list" aria-label={listName}>
        {loading ? <p className="games-menu-empty">Loading campaigns…</p> : campaigns.size ? [...campaigns].map(([key, sessions]) => {
          const first = sessions[0];
          if (sessions.length === 1) return <GameCard key={key} game={first} onOpen={() => onOpen(first.id)} />;
          return <details key={key} className="hunter-campaign">
            <summary><strong>{first.worldName}</strong><span>{sessions.length} sessions · DM {first.dmName}</span></summary>
            {sessions.map(session => <button type="button" key={session.id} onClick={() => onOpen(session.id)}>
              <strong>{session.title}</strong>
              <span>{new Date(session.endedAt || session.createdAt).toLocaleDateString(undefined, { dateStyle: "medium" })}</span>
            </button>)}
          </details>;
        }) : isSessionLibrary && requests.length === 0 && (
          <div className="games-menu-empty">
            <svg viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r="44" /><circle cx="60" cy="60" r="30" /><path d="M60 8v104M8 60h104" /></svg>
            <strong>{search ? "No matching campaigns." : showingPrevious ? "No previous campaigns." : "No current campaigns."}</strong>
            <span>{showingPrevious ? "Finished sessions will appear here." : "Open Play as Hunter to join with a campaign code."}</span>
          </div>
        )}
      </nav>
    </section>
  );
  return <><SelectedHunterSheet />{lobby}</>;
}
