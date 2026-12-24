import { useCombatStore } from "@/features/play/store/combatStore";
import type { Combatant, Game, HunterCard } from "@/types";
import { showsAc, showsHp } from "@/features/campaignDesk/battles/lib/battle";
import { isBloodied } from "@/lib/character";
import { followBattleTurn } from "../lib/followBattleTurn";
import { useBattleRowHealth } from "../hooks/useBattleRowHealth";
import { BattleHunterState } from "./BattleHunterState";
import { BattleConditionsCell } from "./BattleConditionsCell";
import { BattleHealthCell } from "./BattleHealthCell";
import { BattleRowMenu } from "./BattleRowMenu";
import { BattleStepper } from "./BattleStepper";
import { BattlePortrait } from "./BattleEmblem";

export function BattleCombatantRow({
  combatant, position, round, active, characters, game, canManage, disabled, encounterCombatants, fallen,
}: {
  combatant: Combatant;
  position: number;
  round: number;
  active: boolean;
  characters: HunterCard[];
  game: Game;
  canManage: boolean;
  disabled: boolean;
  encounterCombatants: Combatant[];
  fallen: boolean;
}) {
  const patch = useCombatStore(state => state.patch);
  const monster = combatant.kind === "monster";
  const card = !monster && combatant.characterId
    ? characters.find(c => c.id === combatant.characterId) : undefined;
  const target = canManage && monster && combatant.targetId
    ? encounterCombatants.find(pc => pc.kind === "pc" && pc.characterId === combatant.targetId) : null;
  const { vitals, damageBy, healBy, setTemp } = useBattleRowHealth({ combatant, characters, game });
  // Only a confirmed death takes a Hunter out of the fight.
  const down = vitals.currentHp !== null && vitals.currentHp <= 0;
  const dead = combatant.defeated === true || (monster ? down : fallen);
  const bloodied = !dead && !down && vitals.currentHp !== null && isBloodied(vitals.currentHp, vitals.maxHp);
  const kind = monster ? (dead ? "Enemy · dead" : "Enemy")
    : dead ? "Hunter · fallen" : down ? "Hunter · dying" : "Hunter";
  const masked = !canManage && monster;

  return (
    <article className="battle-row" ref={active && canManage ? followBattleTurn : undefined}
      data-order-id={canManage ? combatant.id : undefined}
      data-monster={monster || undefined} data-dead={dead || undefined}
      data-testid={`battle-combatant-${combatant.id}`} aria-current={active ? "true" : undefined} tabIndex={-1}
      onBlur={event => event.currentTarget.removeAttribute("data-located")}>
      <header className="battle-identity">
        <span className="battle-position" aria-label={`Turn position ${position}`}
          data-grip={canManage ? "" : undefined} title={canManage ? "Drag to reorder" : undefined}>{position}</span>
        <BattlePortrait monster={monster} card={card} />
        <div className="battle-name">
          <strong title={combatant.name}>{combatant.name}</strong>
          <div>
            <span>{kind}</span>
            {!dead && vitals.speed !== null && <span>{vitals.speed} ft</span>}
            {bloodied && <span className="battle-bloodied">Bloodied</span>}
            {active && <em>Acting</em>}
          </div>
          {target && <small className="battle-target" title={target.name}>vs. {target.name}</small>}
        </div>
      </header>
      {canManage && <BattleRowMenu combatant={combatant} game={game} vitals={vitals} hunterCard={card}
        dead={dead} disabled={disabled} encounterCombatants={encounterCombatants} onAddDamage={damageBy} />}
      <div className="battle-vitals">
        {(!masked || showsHp(combatant)) && (monster || (card && !dead)) &&
          <BattleHealthCell name={combatant.name} vitals={vitals} canManage={canManage && monster}
            disabled={disabled} dead={dead} onDamage={damageBy} onHeal={healBy} onSetTemp={setTemp} />}
        {card && !dead && <BattleHunterState card={card} />}
      </div>
      <div className="battle-stats">
        {(!masked || showsAc(combatant)) && <BattleStepper kind="ac" name={combatant.name}
          value={vitals.ac} canManage={canManage} disabled={disabled}
          onChange={ac => void patch(game.id, combatant.id, { ac })} />}
        <BattleStepper kind="initiative" name={combatant.name} value={combatant.initiative}
          canManage={canManage} disabled={disabled}
          onChange={initiative => void patch(game.id, combatant.id, { initiative })} />
      </div>
      <BattleConditionsCell combatant={combatant} gameId={game.id} round={round} canManage={canManage} disabled={disabled} />
      {canManage && monster && <div className="battle-private">
        {combatant.note && <details>
          <summary>GM note</summary>
          <p>{combatant.note}</p>
        </details>}
        <span>{combatant.hideHp || combatant.hideStats
          ? "Hidden from players · " + [combatant.hideHp && (vitals.maxHp == null ? "damage" : "HP"), combatant.hideStats && "AC"].filter(Boolean).join(" & ")
          : "Players see HP & AC"}</span>
      </div>}
    </article>
  );
}
