import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { isPreviewActive } from "@/dev/preview";
import { RealmHeader } from "@/components/RealmHeader";
import { useAuthStore } from "@/features/auth/store/authStore";
import { GamePage } from "@/features/game/components/GamePage";
import { Mark } from "./journal/components/JournalArt";
import { useWorlds } from "./hooks/useWorlds";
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
  const { worlds, failed, saving, error, create, discard, reconnect } = useWorlds(uid, preview);
  const [name, setName] = useState("");
  const [search, setSearch] = useState("");
  const [target, setTarget] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const id = params.get("world");
  // Resolve only from this DM's library. A URL alone never opens a desk.
  const world = worlds?.find((entry) => entry.id === id);
  if (world) return <GamePage key={world.id} world={world} />;

  const term = search.trim().toLocaleLowerCase();
  const matches = worlds && worlds.length > 1 ? worlds.filter(entry => entry.name.toLocaleLowerCase().includes(term)) : worlds;
  return (
    <div className="campaign-desk desk-library-page">
      <RealmHeader back="/" />
      <main className="campaign-chapter desk-library">
        <section className="desk-panel desk-library-book">
          <header>
            <p className="eyebrow">DM workshop</p>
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
              {worlds.length > 1 && <input className="input" type="search" aria-label="Search campaigns" placeholder="Find a campaign…"
                value={search} onChange={(event) => setSearch(event.currentTarget.value)} />}
              {!!worlds.length && <nav className="desktop-list desk-worlds" aria-label="Saved campaigns">
                {matches?.map((entry) => (
                  <div key={entry.id} className="world-line"><Link to={`?world=${encodeURIComponent(entry.id)}`}>
                    <Mark name="plan" />
                    <span>{entry.name}</span><span aria-hidden="true">›</span>
                  </Link>
                  <button className="game-text-button" type="button" disabled={saving}
                    aria-label={"Delete campaign " + entry.name}
                    onClick={() => { setConfirmation(""); setTarget(entry.id); }}>Delete…</button>
                  {target === entry.id && <form onSubmit={async e => {
                    e.preventDefault();
                    if (confirmation === entry.name && await discard(entry)) setTarget("");
                  }}>
                    <label>Delete this empty campaign and its join code permanently? Type <strong>{entry.name}</strong> to confirm.
                      <input className="input" autoComplete="off" value={confirmation} disabled={saving}
                        onChange={e => setConfirmation(e.currentTarget.value)} /></label>
                    <button type="button" className="btn btn-ghost" disabled={saving} onClick={() => setTarget("")}>Cancel</button>
                    <button className="btn btn-primary" disabled={saving || confirmation !== entry.name}>Delete empty campaign</button>
                  </form>}
                  </div>
                ))}
                {!matches?.length && <p>No campaigns match your search.</p>}
              </nav>}
              <form onSubmit={async (event) => {
                event.preventDefault();
                const saved = await create(name);
                if (!saved) return;
                setName("");
                setSearch("");
                navigate(`?world=${encodeURIComponent(saved)}`);
              }}>
                <label htmlFor="campaign-name">New campaign</label>
                <div>
                  <input className="input" id="campaign-name" autoComplete="off" required maxLength={80} disabled={saving}
                    placeholder="Campaign name" value={name} onChange={(event) => setName(event.currentTarget.value)} />
                  <button className="btn btn-primary" disabled={!name.trim() || saving}>{saving ? "Saving…" : "Create campaign"}</button>
                </div>
                <p>Prepare in private. Share the join code when you’re ready.</p>
                {error && <p role="alert">{error}</p>}
              </form>
            </>
          )}
        </section>
      </main>
    </div>
  );
}
