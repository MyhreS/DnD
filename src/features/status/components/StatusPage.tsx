import { hunterArt } from "@/world/hunterArt";
import { encounterCombatants } from "@/features/game/lib/combatPresentation";
import "./party-board.css";
import { Link } from "react-router-dom";
import { useCampaignStore } from "@/features/campaigns/store/campaignStore";
import { useGameStore, currentGame } from "@/features/play/store/gameStore";
import { useCharactersStore } from "@/features/play/store/charactersStore";
import { useSessionCombatants } from "@/features/play/store/combatStore";
import { usePlaySync } from "@/features/play/hooks/usePlaySync";
import { useCharactersSync } from "@/features/play/hooks/useCharactersSync";
import { useCombatSync } from "@/features/play/hooks/useCombatSync";
import { PHASE_LABEL, LOCATION_LABEL } from "@/features/play/lib/phase";
import { useWakeLock } from "@/hooks/common/useWakeLock";
import { useFullscreen } from "@/hooks/common/useFullscreen";
import { cardClassName, characterVitals, portraitLook } from "@/features/hunter/lib/papersheet";
import { isBloodied } from "@/lib/character";
import type { HunterCard } from "@/types";
import { CombatBoard } from "./CombatBoard";
import { ShopBoard } from "./ShopBoard";

/** Chrome-less big-screen board for a TV/laptop at the table: the current phase
 * + location, the live initiative board during combat, and every hunter's live
 * vitals. Read-only — a projection of the live game; it never writes. */
export function StatusPage() {
  usePlaySync();
  useCharactersSync();
  useWakeLock();
  const { isFullscreen, toggle, supported } = useFullscreen();
  const campaign = useCampaignStore((s) => s.active);
  const members = useCampaignStore((s) => s.members);
  const games = useGameStore((s) => s.games);
  const party = useCharactersStore((s) => s.party);

  // Only a started game is "in play"; a queued lobby game shouldn't read as live.
  const game = currentGame(games, campaign?.id ?? null);
  const liveGame = game && game.status === "active" ? game : null;
  useCombatSync(liveGame?.id ?? null, true);
  const current = useSessionCombatants(liveGame?.id ?? null, true);
  const combatants = liveGame?.combat ? encounterCombatants(current ?? [], liveGame.combat) : [];
  const inCombat = !!liveGame?.combat?.active && combatants.length > 0;
  const shop = liveGame?.shop?.open ? liveGame.shop : null;
  // A named Hunter belongs on the board, including legacy sheet-only records.
  const hunters = members
    .map((m) => party.find((c) => c.id === m.characterId))
    .filter((c): c is HunterCard => !!c && !!c.name);

  return (
    <div className="party-board">
      <header className="party-header row between">
        <div className="party-phase">
          <p className="eyebrow">{campaign?.name ?? "Catacombs & Starspawns"}</p>
          <h1>
            {liveGame ? PHASE_LABEL[liveGame.phase] : "Between hunts"}
          </h1>
          {liveGame && (
            <span className="chip">
              {LOCATION_LABEL[liveGame.location ?? "wild"]}
            </span>
          )}
        </div>
        <div className="row" style={{ gap: 10, flex: "none" }}>
          {supported && (
            <button className="btn btn-ghost" style={{ width: "auto" }} onClick={toggle}>
              {isFullscreen ? "Exit fullscreen" : "⛶ Fullscreen"}
            </button>
          )}
          <Link className="btn btn-ghost" style={{ width: "auto" }} to="/">Menu</Link>
        </div>
      </header>

      {inCombat && liveGame && <CombatBoard game={liveGame} combatants={combatants} party={party} />}

      {shop && <ShopBoard shop={shop} />}
      <section className="party-hunters" aria-label="Party vitals">
        {hunters.length === 0 ? (
          <p className="muted" style={{ fontSize: "1.2rem" }}>No hunters in this campaign yet.</p>
        ) : (
          <>
            {(inCombat || shop) && <h2 className="eyebrow">Party</h2>}
            <div className="party-roster desktop-list" tabIndex={0}>
              {hunters.map((c) => (
                <VitalsCard key={c.id} card={c} />
              ))}
            </div>
          </>
        )}
      </section>
    </div>
  );
}

function VitalsCard({ card }: { card: HunterCard }) {
  // Current Hunters recalculate here from structured decisions; legacy
  // sheet-only records keep their written values. Missing values stay unknown.
  const v = characterVitals(card);
  const hpMax = v.hpMax;
  const sanMax = v.sanityMax;
  const hp = v.hpCur;
  // core-rulebook.txt [page 42]: Madness is the tracked pool; Current Sanity is
  // not tracked. [page 23]: Insane while Madness >= Max Sanity.
  const madness = card.madness ?? 0;
  const dead = hp != null && hp <= 0;
  const transform = card.transformationLevel ?? 0;
  const cls = cardClassName(card);
  const portrait = hunterArt(portraitLook(card)?.id);

  return (
    <div className="card party-hunter" style={{ marginTop: 0, opacity: dead ? 0.55 : 1, borderColor: dead ? "var(--blood-bright)" : undefined }}>
      {portrait && <img src={portrait} alt="" />}
      <div className="party-hunter-heading row between">
        <div style={{ minWidth: 0 }}>
          <div style={{ fontFamily: "var(--font-display)", fontSize: "1.5rem", minWidth: 0, overflowWrap: "anywhere" }}>
            {card.name}
          </div>
          <div className="faint" style={{ fontSize: "0.9rem" }}>
            {cls ? `${cls} · Lvl ${card.level}` : "Hunter"}
            {dead ? " · fallen" : ""}
          </div>
        </div>
        {transform > 0 && <span className="chip" style={{ flex: "none" }}>Transform {transform}</span>}
      </div>
      {hp != null && hpMax != null ? (
        <Bar label="HP" value={hp} max={hpMax} color="var(--blood-bright)" sub={isBloodied(hp, hpMax) ? "Bloodied" : undefined} />
      ) : (
        <p className="faint" style={{ margin: "8px 0 0" }}>Vitals tracked on the shared character sheet.</p>
      )}
      {sanMax != null && (
        <Bar label="Madness" value={madness} max={sanMax} color="#7c5cff" sub={madness >= sanMax ? "Insane" : undefined} />
      )}
    </div>
  );
}

function Bar({ label, value, max, color, sub }: { label: string; value: number; max: number; color: string; sub?: string }) {
  const pct = max > 0 ? Math.max(0, Math.min(100, Math.round((value / max) * 100))) : 0;
  return (
    <div className="party-vital">
      <div className="row between">
        <span style={{ fontWeight: 600 }}>
          {label} {sub && <span className="faint" style={{ fontSize: "0.85rem" }}>{sub}</span>}
        </span>
        <span style={{ fontFamily: "var(--font-display)", fontSize: "1.3rem" }}>
          {value}<span className="faint" style={{ fontSize: "0.85rem" }}> / {max}</span>
        </span>
      </div>
      <div style={{ height: 10, borderRadius: 6, background: "var(--bg)", overflow: "hidden" }}>
        <div style={{ width: `${pct}%`, height: "100%", background: color }} />
      </div>
    </div>
  );
}
