import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { isPreviewActive } from "@/dev/preview";
import { useAuthStore } from "@/features/auth/store/authStore";
import { GamePage } from "@/features/game/components/GamePage";
import { useWorlds } from "./hooks/useWorlds";
import { useCampaignCompanion } from "./hooks/useCampaignCompanion";
import "./desk.css";
import "./library.css";

export function CampaignRoute() {
  const uid = useAuthStore((state) => state.user?.uid);
  return uid ? <Library key={uid} uid={uid} /> : null;
}

function Library({ uid }: { uid: string }) {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const preview = isPreviewActive();
  const { worlds, failed, saving, error, create, reconnect } = useWorlds(uid, preview);
  const companion = useCampaignCompanion(uid, preview);
  const [name, setName] = useState("");
  const [search, setSearch] = useState("");
  const id = params.get("world");
  // Resolve only from this DM's library. A URL alone never opens a desk.
  const world = worlds?.find((entry) => entry.id === id);
  if (world) return <GamePage key={world.id} world={world}
    companion={companion?.worldId === world.id ? companion : null} />;

  const matches = worlds?.filter((entry) => entry.name.toLocaleLowerCase().includes(search.trim().toLocaleLowerCase()));
  return (
    <div className="campaign-desk">
      <header className="desk-bar">
        <Link to="/" aria-label="Back">‹ Back</Link>
        <Link to="/game">My sessions →</Link>
      </header>
      <main className="campaign-chapter desk-library">
        <section className="desk-panel desk-library-book">
          <header>
            <p className="eyebrow">Play as DM</p>
            <h1>Campaigns</h1>
            {id && worlds && <p role="alert">This campaign isn’t available. Choose a saved campaign below.</p>}
          </header>
          {failed ? (
            <div>
              <p role="alert">Unable to load your campaigns.</p>
              <button className="btn btn-ghost" onClick={reconnect}>Try again</button>
            </div>
          ) : !worlds ? <p role="status">Loading campaigns…</p> : (
            <>
              <input className="input" type="search" aria-label="Search campaigns" placeholder="Find a campaign…"
                value={search} onChange={(event) => setSearch(event.currentTarget.value)} />
              <nav className="desktop-list desk-worlds" aria-label="Saved campaigns">
                {matches?.map((entry) => (
                  <Link key={entry.id} to={`?world=${encodeURIComponent(entry.id)}`}>
                    <span>{entry.name}</span><span aria-hidden="true">›</span>
                  </Link>
                ))}
                {!matches?.length && <p>{worlds.length ? "No campaigns match your search." : "Create a campaign to prepare your first session."}</p>}
              </nav>
              <form onSubmit={async (event) => {
                event.preventDefault();
                const saved = await create(name);
                if (!saved) return;
                setName("");
                setSearch("");
                navigate(`?world=${encodeURIComponent(saved)}`);
              }}>
                <label htmlFor="campaign-name">New campaign</label>
                <p>Invited players can see the name. Your preparations stay private.</p>
                <div>
                  <input className="input" id="campaign-name" autoComplete="off" maxLength={80} disabled={saving}
                    placeholder="Campaign name" value={name} onChange={(event) => setName(event.currentTarget.value)} />
                  <button className="btn btn-primary" disabled={!name.trim() || saving}>{saving ? "Saving…" : "Create campaign"}</button>
                </div>
                {error && <p role="alert">{error}</p>}
              </form>
            </>
          )}
        </section>
      </main>
    </div>
  );
}
