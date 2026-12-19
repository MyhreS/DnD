import { useState } from "react";
import { CONDITIONS, conditionName } from "@/data/conditions";
import { HunterInsignia } from "@/features/hunter/components/appsheet/HunterInsignia";
import type { BattleCommands } from "../../lib/battleCommands";
import type { PublicBattle } from "../../types";
import "../quick-battle.css";

interface Props {
  battle: PublicBattle | null;
  commands: BattleCommands | null;
  onOpen: () => void;
  showing: boolean;
  onShow: () => void;
}

export function QuickBattle({ battle, commands, showing, onShow, onOpen }: Props) {
  return (
    <section className="desk-quick-battle" aria-label="Battle">
      <div className="desk-display-heading">
        <h3><button type="button" title="Open Battles" onClick={onOpen}>Battle</button></h3>
        {battle && commands
          ? <button type="button" className="game-text-button" aria-pressed={showing} aria-label="Show battle on screen"
              onClick={onShow}>{showing ? "On screen" : "Show on screen"}</button>
          : <span>No ongoing battle</span>}
      </div>
      {battle && commands && <Turn key={commands.target.key + ":" + battle.round} commands={commands} battle={battle} />}
    </section>
  );
}

function Turn({ commands, battle }: { commands: BattleCommands; battle: PublicBattle }) {
  const [pending, setPending] = useState(false);
  const [failed, setFailed] = useState(false);
  const [amount, setAmount] = useState("");
  const { target } = commands;
  const { name, vitals, madness, monster, defeated, conditions } = target;
  const { currentHp, maxHp, damageTaken, tempHp, ac } = vitals;
  const disabled = pending || commands.busy;
  const points = Number(amount || "1");
  const valid = /^[0-9]{0,4}$/.test(amount) && points > 0;
  const down = defeated || (currentHp !== null && currentHp <= 0);
  const known = currentHp !== null && maxHp !== null;
  const canEdit = monster || (!!madness && !defeated);
  const locked = disabled || !canEdit || !valid;
  const extra = conditions.filter(id => !CONDITIONS.some(condition => condition.id === id));

  async function apply(work: () => Promise<boolean>, reset = false) {
    if (disabled) return;
    setFailed(false);
    setPending(true);
    try {
      if (!await work()) setFailed(true);
      else if (reset) setAmount("");
    } catch {
      setFailed(true);
    } finally {
      setPending(false);
    }
  }

  function adjust(action: Parameters<typeof target.adjust>[0], value = points) {
    void apply(() => target.adjust(action, value), true);
  }

  return (
    <div className="desk-battle-turn" aria-busy={pending}>
      <div className="desk-quick-turn">
        <button type="button" aria-label="Previous battle turn" title="Previous turn"
          disabled={disabled || (battle.round <= 1 && !battle.activeIndex)} onClick={() => void apply(commands.previous)}>‹</button>
        <div aria-live="polite">
          <small>Round {battle.round} · Turn {battle.activeIndex + 1}/{battle.rows.length}</small>
          <strong title={name}>{name}</strong>
        </div>
        <button type="button" aria-label="Next battle turn" title="Next turn"
          disabled={disabled} onClick={() => void apply(commands.next)}>›</button>
      </div>
      <div className="desk-battle-stats" aria-live="polite">
        <span className="desk-battle-hp">
          <HunterInsignia name="health" />
          {known ? <strong>{currentHp} / {maxHp} HP</strong> : damageTaken !== null
            ? <strong>{damageTaken} damage</strong> : defeated ? "Fallen" : "HP unavailable"}
        </span>
        {tempHp > 0 && <button type="button" className="desk-temp-clear" aria-label={"Clear temporary HP for " + name}
          title="Clear temporary HP" disabled={disabled || !canEdit} onClick={() => adjust("temporary", 0)}>
          +{tempHp} temp <span aria-hidden="true">×</span>
        </button>}
        {ac !== null && <span className="desk-battle-ac">{ac} AC</span>}
        {known && <Meter value={currentHp} max={maxHp} temp={tempHp} />}
      </div>
      {canEdit && <>
        <div className="desk-battle-actions">
          <input type="text" pattern="[0-9]{1,4}" inputMode="numeric" value={amount} placeholder="1"
            aria-label={"Battle amount for " + name} aria-invalid={!valid} disabled={disabled}
            onChange={e => setAmount(e.currentTarget.value)} onKeyDown={e => { if (e.key === "Escape") setAmount(""); }} />
          <button type="button" disabled={locked || down || (!known && damageTaken === null)}
            onClick={() => adjust("damage")}>Damage</button>
          <button type="button" disabled={locked || !damageTaken} onClick={() => adjust("heal")}>Heal</button>
          <button type="button" disabled={locked || down || (!monster && points <= tempHp)}
            title="Grant temporary hit points" onClick={() => adjust("temporary")}>Temp HP</button>
        </div>
        {!valid && <p role="alert">Enter a whole number from 1 to 9999.</p>}
        {madness && <div className="desk-battle-madness">
          <div aria-live="polite">
            <span><HunterInsignia name="madness" />Madness <strong>{madness.value} / {madness.max ?? "–"}</strong></span>
            {madness.max !== null && <Meter value={madness.value} max={madness.max} />}
          </div>
          <button type="button" aria-label="Remove Madness" disabled={locked || !madness.value}
            onClick={() => adjust("removeMadness")}>−{valid && points}</button>
          <button type="button" aria-label="Add Madness" disabled={locked}
            onClick={() => adjust("addMadness")}>+{valid && points}</button>
        </div>}
      </>}
      <div className="desk-battle-flags">
        {target.hpHidden && <span>HP hidden</span>}
        {target.notTonight && <span>Not Tonight! ready</span>}
        {madness?.insane && <span>Insane</span>}
        {canEdit && down && <span>{monster ? "Defeated" : "Dying"}</span>}
      </div>
      <details className="desk-battle-conditions">
        <summary>Conditions <span>{conditions.map(conditionName).join(" · ") || "None"}</span></summary>
        <div>
          {[...extra, ...CONDITIONS.map(c => c.id)].map(id => {
            const active = conditions.includes(id);
            return <button key={id} type="button" aria-pressed={active} disabled={disabled}
              onClick={() => void apply(() => target.toggle(id))}>
              {active && <span aria-hidden="true">✓ </span>}{conditionName(id)}
            </button>;
          })}
        </div>
      </details>
      {failed && <p role="alert">Couldn’t save. Check the current turn and try again.</p>}
    </div>
  );
}

function Meter({ value, max, temp = 0 }: { value: number; max: number; temp?: number }) {
  const scale = Math.max(1, max, temp ? Math.max(0, value) + temp : 0);
  return <i className="desk-battle-meter" aria-hidden="true">
    <span style={{ width: Math.max(0, Math.min(100, 100 * value / scale)) + "%" }} />
    {temp > 0 && <span style={{ width: 100 * temp / scale + "%" }} />}
  </i>;
}
