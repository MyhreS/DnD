import { RestContext } from "@/features/campaignDesk/battles/lib/restOrder";
import { useContext, useMemo, useState } from "react";
import { emptyEncounter } from "@/features/play/lib/turnTimer";
import { initiativeOrder, useCombatStore, useSessionCombatants } from "@/features/play/store/combatStore";
import type { EnemyTemplate, Game, GameParticipant, HunterCard } from "@/types";
import { encounterCombatants, hasSavedBattle, participantInitiative } from "../lib/combatPresentation";
import { useCharactersStore } from "@/features/play/store/charactersStore";
import { BattleEmblem } from "./BattleEmblem";
import { BattleMenu } from "./BattleMenu";
import { StartBattleDialog } from "./StartBattleDialog";
import type { MonsterInput } from "@/features/campaignDesk/battles/lib/battle";
import type { EncounterPlan, Opponent } from "@/features/campaignDesk/battles/lib/encounters";

export function SessionCombatSection({
  game,
  participants,
  characters,
  isDm,
  disabled,
  enemyTemplates,
  plans,
  review,
  dismissReview,
  onReturnToBattle,
}: {
  game: Game;
  participants: GameParticipant[];
  characters: HunterCard[];
  isDm: boolean;
  disabled: boolean;
  enemyTemplates: EnemyTemplate[];
  plans: EncounterPlan[];
  review: string | null;
  dismissReview: () => void;
  onReturnToBattle: () => void;
}) {
  const rest = useContext(RestContext);
  const allCombatants = useSessionCombatants(game.id);
  const startSessionEncounter = useCombatStore((state) => state.startSessionEncounter);
  const loaded = allCombatants !== null;
  const busy = useCombatStore(state => state.busy);
  const encounter = game.combat ?? emptyEncounter();
  const combatants = useMemo(() => encounterCombatants(allCombatants ?? [], encounter), [allCombatants, encounter]);
  const cardsById = useMemo(() => new Map(characters.map(card => [card.id, card])), [characters]);
  const [picker, setPicker] = useState<string | null>(null);
  const context = JSON.stringify([game.id, encounter.encounterId, encounter.revision, encounter.round, encounter.turnId]);
  const hasPreviousBattle = hasSavedBattle(encounter);
  const prepared = hasPreviousBattle ? [] : combatants;
  const pcs = participants.flatMap(participant => participant.characterId ? [{
    characterId: participant.characterId,
    name: participant.name,
    dexMod: participantInitiative(cardsById.get(participant.characterId)),
  }] : []);
  const hunters = new Set(pcs.map(pc => pc.characterId));
  for (const row of prepared) {
    if (row.kind === "pc" && row.characterId) hunters.add(row.characterId);
  }
  const blocked = disabled || busy || !loaded || game.status !== "active";
  const count = combatants.length;
  const battleCopy = encounter.active || hasPreviousBattle
    ? `Round ${Math.max(1, encounter.round)} · ${count} combatant${count === 1 ? "" : "s"}`
    : `${hunters.size} Hunter${hunters.size === 1 ? "" : "s"} ready`;

  function closePicker() {
    setPicker(null);
    dismissReview();
  }

  async function startBattle(mode: "start" | "resume" | "new", opponents: Opponent[] = [], quickEnemies: MonsterInput[] = []) {
    if (blocked) return false;
    const started = await startSessionEncounter(game.id, {
      mode, encounter, rest: rest && pcs.every(p => rest[p.characterId]) ? rest : undefined, combatantIds: combatants.map(row => row.id), pcs, enemies: [], opponents, quickEnemies,
    });
    if (started) closePicker();
    return started;
  }

  return (
    <section className="battle-entrance" aria-labelledby="combat-heading">
      <BattleEmblem />
      <div className="battle-summary">
        <h3 id="combat-heading">{encounter.active ? "Battle in progress" : hasPreviousBattle ? "Battle saved" : "Ready for battle"}</h3>
        <p>{loaded ? battleCopy : "Loading combatants…"}</p>
      </div>
      {isDm && <div className="battle-entrance-actions">
        {encounter.active ? (
          <button className="btn btn-primary" type="button" disabled={disabled} onClick={onReturnToBattle}>Return to battle</button>
        ) : hasPreviousBattle ? (<>
          <button className="btn btn-primary" type="button" disabled={blocked || (!count && !pcs.length)} data-haptic onClick={() => void startBattle("resume")}>Resume battle</button>
          <button className="game-text-button" type="button" disabled={blocked} data-haptic onClick={() => setPicker(context)}>New battle</button>
        </>) : (
          <button className="btn btn-primary" type="button" disabled={blocked} data-haptic onClick={() => setPicker(context)}>Start battle</button>
        )}
      </div>}
      {isDm && !encounter.active && (picker === context || review) && (
        <StartBattleDialog
          templates={enemyTemplates}
          plans={plans}
          initialPlan={review}
          participants={participants}
          prepared={prepared}
          replacing={hasPreviousBattle}
          hunterCount={hunters.size}
          busy={busy}
          disabled={blocked}
          onStart={(opponents, quick) => startBattle(hasPreviousBattle ? "new" : "start", opponents, quick)}
          onClose={closePicker}
        />
      )}
    </section>
  );
}

export function SessionCombatControls({
  game,
  disabled,
  onAddEnemy,
  onCreateItem,
  canCreateItem,
  onEndBattle,
}: {
  game: Game;
  disabled: boolean;
  onAddEnemy: () => void;
  onCreateItem: () => void;
  canCreateItem: boolean;
  onEndBattle: () => void;
}) {
  const allCombatants = useSessionCombatants(game.id);
  const nextTurn = useCombatStore((state) => state.nextTurn);
  const combatants = useMemo(() => encounterCombatants(allCombatants ?? [], game.combat ?? emptyEncounter()), [allCombatants, game.combat]);
  const order = useMemo(() => initiativeOrder(combatants, game.combat), [combatants, game.combat]);
  const reorder = useCombatStore(state => state.reorder);
  const previousTurn = useCombatStore(state => state.previousTurn);
  const pending = useCharactersStore(state => state.busy);
  const blocked = disabled || pending || allCombatants === null;
  const first = (game.combat?.round ?? 1) <= 1 && (!game.combat?.turnId || order[0]?.id === game.combat.turnId);

  return (
    <div className="game-battle-toolbar" aria-label="DM battle controls">
      <button type="button" aria-label="Previous turn" title="Previous turn" className="battle-previous" data-haptic
        disabled={blocked || !order.length || first} onClick={() => void previousTurn(game.id, game, combatants)}>
        <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6">
          <path d="M9 3 3 9l6 6M3 9h12a6 6 0 0 1 0 12h-4" />
        </svg>
      </button>
      <button className="battle-next-turn" type="button" aria-label="Next turn" disabled={blocked || !order.length}
        data-haptic onClick={() => void nextTurn(game.id, game, combatants)}>
        Next turn <span aria-hidden="true">→</span>
      </button>
      <BattleMenu label="Battle options" className="battle-tools-menu" trigger={<>
        <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6">
          <path d="M2 7h4m5 0h11M2 17h11m5 0h4" /><circle cx="8.5" cy="7" r="2.5" /><circle cx="15.5" cy="17" r="2.5" />
        </svg><span>Options</span>
      </>}>
        {close => <>
          <button type="button" disabled={blocked} onClick={() => { close(); onAddEnemy(); }}>Add enemy</button>
          {!!game.combat?.turnOrder?.length && <button type="button" disabled={blocked}
            onClick={() => { close(); void reorder(game, []); }}>Restore initiative order</button>}
          {canCreateItem && <button type="button" disabled={blocked} onClick={() => { close(); onCreateItem(); }}>Create item</button>}
          <button className="battle-danger" type="button" disabled={disabled || pending}
            onClick={() => { close(); onEndBattle(); }}>End battle</button>
        </>}
      </BattleMenu>
    </div>
  );
}
