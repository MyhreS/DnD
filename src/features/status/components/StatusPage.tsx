import { encounterCombatants } from "@/features/game/lib/combatPresentation";
import "./status-board.css";
import { useLocation } from "react-router-dom";
import { RealmHeader } from "@/components/RealmHeader";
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
import type { HunterCard } from "@/types";
import { CombatBoard } from "./CombatBoard";
import { ShopBoard } from "./ShopBoard";
import { PartyBoard } from "./PartyBoard";

/** Big-screen board for a TV/laptop at the table: the current phase + location,
 * the live initiative board during combat, the open shop, and every hunter's
 * live vitals. Read-only — a projection of the live game; it never writes. */
export function StatusPage() {
  usePlaySync();
  useCharactersSync();
  useWakeLock();
  const { isFullscreen, toggle, supported } = useFullscreen();
  const fromDesk = useLocation().pathname.startsWith("/play/dm");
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
    <div className="status-board">
      <RealmHeader className="status-bar" back={fromDesk ? "/play/dm" : "/"}>
        {supported ? (
          <button type="button" className="status-action" onClick={toggle} aria-pressed={isFullscreen}>
            {isFullscreen ? "Exit fullscreen" : "Fullscreen"}
          </button>
        ) : <span />}
      </RealmHeader>

      <main className="status-body">
        <div className="status-title">
          <p className="status-eyebrow">{campaign?.name ?? "Catacombs & Starspawns"}</p>
          <h1>{liveGame ? PHASE_LABEL[liveGame.phase] : "Between hunts"}</h1>
          {liveGame && <span className="status-tag status-place">{LOCATION_LABEL[liveGame.location ?? "wild"]}</span>}
        </div>

        <div className="status-grid">
          {inCombat && liveGame && <CombatBoard game={liveGame} combatants={combatants} party={party} />}
          {shop && <ShopBoard shop={shop} />}
          <PartyBoard hunters={hunters} />
        </div>
      </main>
    </div>
  );
}
