import { useMemo, useState } from "react";
import { emptyEncounter } from "@/features/play/lib/turnTimer";
import { initiativeOrder, useCombatStore, useSessionCombatants } from "@/features/play/store/combatStore";
import type { EnemyTemplate, Game, GameParticipant, HunterCard } from "@/types";
import { encounterCombatants, hasSavedBattle, participantInitiative } from "../lib/combatPresentation";
import { StartBattleDialog } from "./StartBattleDialog";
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
  const canStart = hunters.size > 0 || prepared.length > 0 || enemyTemplates.some(template => !template.archived);
  const count = combatants.length;
  const battleCopy = encounter.active
    ? `Round ${encounter.round} · ${count} combatant${count === 1 ? "" : "s"}`
    : hasPreviousBattle
      ? `Round ${Math.max(1, encounter.round)} · ${count} combatant${count === 1 ? "" : "s"} saved`
      : `${hunters.size} Hunter${hunters.size === 1 ? "" : "s"} ready`;

  function closePicker() {
    setPicker(null);
    dismissReview();
  }

  async function startBattle(mode: "start" | "resume" | "new", enemies: EnemyTemplate[], opponents: Opponent[] = []) {
    if (blocked) return false;
    const started = await startSessionEncounter(game.id, {
      mode, encounter, combatantIds: combatants.map(row => row.id), pcs, enemies, opponents,
    });
    if (started) closePicker();
    return started;
  }

  return (
    <section className={`game-combat-stage${encounter.active ? " is-live" : ""}`} aria-labelledby="combat-heading">
      <div className="game-combat-mark" aria-hidden="true">
        <svg viewBox="0 0 24 24"><path d="m5 4 15 15M16 4l4 4L9 19H5v-4L16 4ZM4 20l4-4" /></svg>
      </div>
      <div className="game-combat-copy">
        <p className="eyebrow">{encounter.active ? "Battle in progress" : hasPreviousBattle ? "Battle saved" : "Next move"}</p>
        <h3 id="combat-heading">{encounter.active ? "Return to the fight" : hasPreviousBattle ? "Continue the encounter" : "Ready for battle"}</h3>
        <p>{battleCopy}</p>
      </div>
      {isDm && <div className="game-combat-actions">
        {encounter.active ? (
          <button className="btn btn-primary" type="button" disabled={disabled} onClick={onReturnToBattle}>Return to battle</button>
        ) : hasPreviousBattle ? (<>
          <button className="btn btn-primary" type="button" disabled={blocked || (!count && !pcs.length)} data-haptic onClick={() => void startBattle("resume", [])}>Resume battle</button>
          <button className="game-text-button" type="button" disabled={blocked} data-haptic onClick={() => setPicker(context)}>New battle</button>
        </>) : (
          <button className="btn btn-primary" type="button" disabled={blocked || !canStart} data-haptic onClick={() => setPicker(context)}>Start battle</button>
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
          onStart={(enemies, opponents) => startBattle(hasPreviousBattle ? "new" : "start", enemies, opponents)}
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
  const order = useMemo(() => initiativeOrder(combatants), [combatants]);
  const [menuOpen, setMenuOpen] = useState(false);

  function runMenuAction(action: () => void) {
    setMenuOpen(false);
    action();
  }

  return (
    <div className="game-battle-toolbar" aria-label="DM battle controls">
      <button className="battle-next-turn" type="button" aria-label="Next turn" disabled={disabled || order.length === 0} data-haptic onClick={() => void nextTurn(game.id, game, combatants)}>
        <span>Finish turn</span>
        <strong>Next<span className="battle-next-noun"> turn</span> <span aria-hidden="true">→</span></strong>
      </button>
      <details className="battle-tools" open={menuOpen} onToggle={(event) => setMenuOpen(event.currentTarget.open)}>
        <summary aria-label="Battle options"><span aria-hidden="true">•••</span><span>Battle options</span></summary>
        <div className="battle-tools-menu">
          <button type="button" aria-label="Add enemy" disabled={disabled} onClick={() => runMenuAction(onAddEnemy)}><span aria-hidden="true">＋</span><span><strong>Add enemy</strong><small>Bring another foe into combat</small></span></button>
          {canCreateItem && <button type="button" aria-label="Create item" disabled={disabled} onClick={() => runMenuAction(onCreateItem)}><span aria-hidden="true">◇</span><span><strong>Create item</strong><small>Add loot found in this session</small></span></button>}
          <button className="battle-end" type="button" aria-label="End battle" disabled={disabled} onClick={() => runMenuAction(onEndBattle)}><span aria-hidden="true">×</span><span><strong>End battle</strong><small>Save this encounter and leave combat</small></span></button>
        </div>
      </details>
    </div>
  );
}
