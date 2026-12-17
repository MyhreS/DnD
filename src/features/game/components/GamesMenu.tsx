import { useState } from "react";
import { Link } from "react-router-dom";
import type { Game } from "@/types";
import { GameCard } from "./GameCard";
import "./games-menu.css";

function HistoryIcon() {
  return <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3.5 12a8.5 8.5 0 1 0 2.5-6.04L3.5 8.5" /><path d="M3.5 4.5v4h4M12 7v5l3.5 2" /></svg>;
}

function PlusIcon() {
  return <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>;
}

export function GamesMenu({
  currentGames,
  previousGames,
  showingPrevious,
  loading,
  onTogglePrevious,
  onOpen,
  onCreate,
}: {
  currentGames: Game[];
  previousGames: Game[];
  showingPrevious: boolean;
  loading: boolean;
  onTogglePrevious: () => void;
  onOpen: (id: string) => void;
  onCreate: () => void;
}) {
  const [search, setSearch] = useState("");
  const visibleGames = (showingPrevious ? previousGames : currentGames).filter((game) =>
    [game.title, game.worldName, game.dmName].join(" ").toLocaleLowerCase().includes(search.trim().toLocaleLowerCase()),
  );
  const listName = showingPrevious ? "Previous campaigns" : "Current campaigns";

  return (
    <section className="games-menu hunter-lobby" aria-label="Live campaigns">
      <header className="games-menu-heading">
        <div>
          <h1 className="page-title" id="games-menu-title">Campaigns</h1>
          <p>{showingPrevious ? "Sessions you have played" : "Your table, tonight"}</p>
        </div>
        <div className="games-menu-actions">
          {!showingPrevious && (
            <button className="games-menu-create" type="button" onClick={onCreate}>
              <PlusIcon />
              <span>Create session</span>
            </button>
          )}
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
      </header>

      <div className="campaign-search">
        <input type="search" className="input" aria-label="Search campaigns" placeholder="Campaign, session or DM…"
          value={search} onChange={(event) => setSearch(event.currentTarget.value)} />
        <Link to="/play/dm">Play as DM ›</Link>
      </div>
      <nav className="games-menu-list desktop-list" aria-label={listName}>
        {loading ? <p className="games-menu-empty">Loading campaigns…</p> : visibleGames.length ? visibleGames.map((game) => (
          <GameCard key={game.id} game={game} onOpen={() => onOpen(game.id)} />
        )) : (
          <div className="games-menu-empty">
            <svg viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r="44" /><circle cx="60" cy="60" r="30" /><path d="M60 8v104M8 60h104" /></svg>
            <strong>{search ? "No matching campaigns." : showingPrevious ? "No previous campaigns." : "No current campaigns."}</strong>
            <span>{showingPrevious ? "Finished sessions will gather here." : "Ask your DM for an invitation or create a session."}</span>
          </div>
        )}
      </nav>
    </section>
  );
}
