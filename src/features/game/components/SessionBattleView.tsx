import { useMemo, useRef, type ReactNode } from "react";
import { initiativeOrder, useCombatStore, useSessionCombatants } from "@/features/play/store/combatStore";
import { useWakeLock } from "@/hooks/common/useWakeLock";
import { useCharactersSync } from "@/features/play/hooks/useCharactersSync";
import { useCharactersStore } from "@/features/play/store/charactersStore";
import type { Game, HunterCard } from "@/types";
import { BattleCombatantRow } from "./BattleCombatantRow";
import { BattleFallenRoster } from "./BattleFallenRoster";
import { RoundSeal } from "./BattleEmblem";
import { BattleTurnTrack } from "./BattleTurnTrack";
import { HunterTurn } from "./HunterTurn";
import { encounterCombatants } from "../lib/combatPresentation";
import { useStickyTopbarOffset } from "../hooks/useStickyTopbarOffset";
import { useTurnReorder } from "../hooks/useTurnReorder";
import "./battle-screen.css";
import "./turn-reorder.css";

export function SessionBattleView({
  game, characters, isDm, hunter, onOpenSheet, dmControls, disabled, onBack,
}: {
  game: Game;
  characters: HunterCard[];
  isDm: boolean;
  hunter?: HunterCard;
  onOpenSheet: (card: HunterCard) => void;
  dmControls: ReactNode;
  disabled: boolean;
  onBack: () => void;
}) {
  useWakeLock();
  useStickyTopbarOffset();
  useCharactersSync(game.id);
  const roster = useRef<HTMLDivElement>(null);
  const allCombatants = useSessionCombatants(game.id, !isDm);
  const loaded = allCombatants !== null;
  const encounter = game.combat!;
  const combatants = useMemo(() => encounterCombatants(allCombatants ?? [], encounter), [allCombatants, encounter]);
  const order = useMemo(() => initiativeOrder(combatants, encounter), [combatants, encounter]);
  const index = Math.max(0, order.findIndex(row => row.id === encounter.turnId));
  const current = order[index];
  const next = order.length > 1 ? order[(index + 1) % order.length] : null;
  const round = Math.max(1, encounter.round);
  const own = hunter && order.find(row => row.kind === "pc" && row.characterId === hunter.id);
  const archive = useCharactersStore(state => state.archive);
  const fallen = archive.filter(entry => entry.gameId === game.id && entry.reason === "dead");
  const hunterError = useCharactersStore(state => state.error);
  const pending = useCharactersStore(state => state.busy);
  const controlsLocked = disabled || pending;
  const jumpTurn = useCombatStore(state => state.jumpTurn);
  const sort = useTurnReorder(game, order, isDm && !controlsLocked);

  return (
    <section className="battle-screen" data-view={isDm ? "dm" : "player"}
      aria-label={`${game.title} battle screen`} data-testid="session-battle-screen">
      {/* The page header owns the one Back link; Battle and Session are two
          views of the same session, so this is a switch, not a second Back. */}
      <header className="battle-heading">
        <h1>{game.title}</h1>
        <nav className="battle-views" aria-label="Session views">
          <span aria-current="page">Battle</span>
          <button type="button" onClick={onBack}>Session</button>
        </nav>
      </header>
      <section className="turn-banner" aria-label="Current turn">
        <RoundSeal round={round} />
        <div className="battle-live-status" aria-live="polite" aria-atomic="true">
          <span>{current ? `Turn ${index + 1} of ${order.length}` : "Current turn"}</span>
          <strong title={current?.name}>{current?.name ?? (loaded ? "No combatants" : "Loading…")}</strong>
        </div>
        {next && <div className="battle-next-up">
          <span>Up next</span>
          <strong title={next.name}>{next.name}</strong>
        </div>}
        {isDm && dmControls}
      </section>

      {isDm && hunterError && <p role="alert">{hunterError}</p>}
      <div className="battle-field" {...sort}>
        {!isDm && hunter && loaded && <HunterTurn key={hunter.id} card={hunter} open={onOpenSheet}
          row={own} round={round} current={current?.id} next={next?.id} />}
        {order.length > 0 && <BattleTurnTrack roster={roster} order={order}
          onJump={isDm ? id => void jumpTurn(game, id) : undefined} disabled={isDm && controlsLocked}
          currentId={current?.id ?? null} characters={characters} />}
        <div ref={roster} className="battle-roster desktop-list">
          {order.length ? (
            <section className="battle-order" aria-label="Battle initiative order">
              {order.map((combatant, position) => (
                <BattleCombatantRow key={combatant.id} combatant={combatant} position={position + 1}
                  round={round} active={combatant.id === current?.id} characters={characters}
                  fallen={fallen.some(entry => entry.card.id === combatant.characterId)}
                  game={game} canManage={isDm} disabled={controlsLocked} encounterCombatants={combatants} />
              ))}
            </section>
          ) : (
            <section className="battle-waiting" role="status" data-testid={loaded ? undefined : "battle-loading"}>
              <h2>{loaded ? "Waiting for initiative" : "Loading the battle…"}</h2>
              {loaded && <p>{isDm ? "Add an enemy in Battle options, or end the battle to return to the session."
                : "The DM is preparing the encounter."}</p>}
            </section>
          )}
          <BattleFallenRoster gameId={game.id} isDm={isDm} disabled={controlsLocked} fallen={fallen} combatants={combatants} />
        </div>
      </div>
    </section>
  );
}
