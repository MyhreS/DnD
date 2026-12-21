import { useState } from "react";
import { QuickConditions } from "./QuickConditions";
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
          ? <button type="button" className="game-text-button" aria-pressed={showing} aria-label="Show battle on session screen"
              onClick={onShow}>{showing ? "On the session screen" : "Show on session screen"}</button>
          : <button type="button" className="game-text-button" title="Start a battle from an encounter" onClick={onOpen}>
              <span>No ongoing battle</span> · Start one ›</button>}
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
  const { name, vitals, madness, monster, defeated } = target;
  const { currentHp, maxHp, damageTaken, tempHp, ac } = vitals;
  const disabled = pending || commands.busy;
  const points = Number(amount || "1");
  const valid = /^[0-9]{0,4}$/.test(amount) && points > 0;
  const down = defeated || (currentHp !== null && currentHp <= 0);
  const known = currentHp !== null && maxHp !== null;
  const canEdit = monster || (!!madness && !defeated);
  const locked = disabled || !canEdit || !valid;

  async function apply(work: () => Promise<boolean>, reset = false) {
    if (disabled) return false;
    setFailed(false);
    setPending(true);
    try {
      const ok = await work();
      if (!ok) setFailed(true);
      else if (reset) setAmount("");
      return ok;
    } catch {
      setFailed(true);
      return false;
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
          disabled={disabled || (battle.round <= 1 && !battle.activeIndex)} onClick={() => void apply(commands.previous)}>
          <Chevron back />
        </button>
        <div aria-live="polite">
          <small>Round {battle.round} · Turn {battle.activeIndex + 1} of {battle.rows.length}</small>
          <strong title={name}>{name}</strong>
        </div>
        <button type="button" aria-label="Next battle turn" title="Next turn"
          disabled={disabled} onClick={() => void apply(commands.next)}><Chevron /></button>
      </div>
      <div className="desk-battle-vital" data-vital="health">
        <div className="desk-battle-stats" aria-live="polite">
          <span className="desk-battle-hp">
            <HunterInsignia name="health" />
            {known ? <strong>{currentHp}<small> / {maxHp} HP</small></strong> : damageTaken !== null
              ? <strong>{damageTaken}<small> damage</small></strong> : defeated ? "Fallen" : "HP unavailable"}
          </span>
          {tempHp > 0 && <button type="button" className="desk-temp-clear" aria-label={"Clear temporary HP for " + name}
            title="Clear temporary HP" disabled={disabled || !canEdit} onClick={() => adjust("temporary", 0)}>
            +{tempHp} temp <span aria-hidden="true">×</span>
          </button>}
          {ac !== null && <span className="desk-battle-ac">{ac} AC</span>}
        </div>
        {known && <Meter value={currentHp} max={maxHp} temp={tempHp} />}
        {canEdit && <div className="desk-battle-actions">
          <input type="text" pattern="[0-9]{1,4}" inputMode="numeric" value={amount} placeholder="1"
            aria-label={"Battle amount for " + name} aria-invalid={!valid} disabled={disabled}
            onChange={e => setAmount(e.currentTarget.value)} onKeyDown={e => { if (e.key === "Escape") setAmount(""); }} />
          <div className="desk-battle-segments">
            <button type="button" className="desk-battle-damage" disabled={locked || down || (!known && damageTaken === null)}
              onClick={() => adjust("damage")}>Damage</button>
            <button type="button" disabled={locked || !damageTaken} onClick={() => adjust("heal")}>Heal</button>
            <button type="button" disabled={locked || down || (!monster && points <= tempHp)}
              title="Grant temporary hit points" onClick={() => adjust("temporary")}>Temp HP</button>
          </div>
        </div>}
        {canEdit && !valid && <p role="alert">Enter a whole number from 1 to 9999.</p>}
      </div>
      {canEdit && madness && <div className="desk-battle-vital desk-battle-madness" data-vital="madness">
        <div aria-live="polite">
          <span><HunterInsignia name="madness" />Madness <strong>{madness.value}<small> / {madness.max ?? "–"}</small></strong></span>
          {madness.max !== null && <Meter value={madness.value} max={madness.max} />}
        </div>
        <div className="desk-battle-segments">
          <button type="button" aria-label="Remove Madness" disabled={locked || !madness.value}
            onClick={() => adjust("removeMadness")}>−{valid && points}</button>
          <button type="button" aria-label="Add Madness" disabled={locked}
            onClick={() => adjust("addMadness")}>+{valid && points}</button>
        </div>
      </div>}
      <div className="desk-battle-flags">
        {target.hpHidden && <span>HP hidden</span>}
        {target.notTonight && <span>Not Tonight! ready</span>}
        {madness?.insane && <span data-tone="warn">Insane</span>}
        {canEdit && down && <span data-tone="warn">{monster ? "Defeated" : "Dying"}</span>}
      </div>
      <QuickConditions target={target} round={battle.round} disabled={disabled} apply={apply} />
      {failed && <p role="alert">Couldn’t save. Check the current turn and try again.</p>}
      {commands.end && <div className="desk-battle-footer">
        <button type="button" className="desk-battle-end" disabled={commands.busy} onClick={commands.end}>End battle</button>
      </div>}
    </div>
  );
}

function Chevron({ back = false }: { back?: boolean }) {
  return <svg viewBox="0 0 10 16" width="9" height="15" aria-hidden="true" fill="none" stroke="currentColor"
    strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d={back ? "M8 1.5 1.8 8 8 14.5" : "M2 1.5 8.2 8 2 14.5"} /></svg>;
}

function Meter({ value, max, temp = 0 }: { value: number; max: number; temp?: number }) {
  const scale = Math.max(1, max, temp ? Math.max(0, value) + temp : 0);
  return <i className="desk-battle-meter" aria-hidden="true">
    <span style={{ width: Math.max(0, Math.min(100, 100 * value / scale)) + "%" }} />
    {temp > 0 && <span style={{ width: 100 * temp / scale + "%" }} />}
  </i>;
}
