import { useState } from "react";
import { HunterInsignia } from "@/features/hunter/components/appsheet/HunterInsignia";
import type { CombatVitals } from "../lib/combatPresentation";

export function BattleHealthCell({ name, vitals, canManage, disabled, dead, onDamage, onHeal, onSetTemp }: {
  name: string;
  vitals: CombatVitals;
  canManage: boolean;
  disabled: boolean;
  dead: boolean;
  onDamage: (amount: number) => void;
  onHeal: (amount: number) => void;
  onSetTemp: (tempHp: number) => void;
}) {
  const [amount, setAmount] = useState("");
  const { currentHp, maxHp, damageTaken, tempHp } = vitals;
  const known = currentHp !== null && maxHp !== null;
  const tally = maxHp === null && damageTaken !== null;
  const current = Math.max(0, currentHp ?? 0);
  const scale = Math.max(maxHp ?? 0, current + tempHp, 1);
  const step = amount === "" ? 1 : Number(amount);
  const valid = /^[0-9]{0,4}$/.test(amount) && step > 0;
  const locked = disabled || (!known && !tally) || !valid;

  function apply(action: (value: number) => void) {
    if (locked) return;
    action(step);
    setAmount("");
  }

  return (
    <div className="battle-hit-points">
      <div className="battle-health-numbers">
        <HunterInsignia name="health" />
        {known
          ? <strong aria-label={`${name} hit points ${currentHp} of ${maxHp}`}>{currentHp} <span>/ {maxHp} HP</span></strong>
          : <span>{tally ? "HP unknown" : "HP hidden"}</span>}
        {tempHp > 0 && <span className="battle-temp-hp" aria-label={`${name} temporary hit points ${tempHp}`}>
          +{tempHp} temp
          {canManage && <button type="button" aria-label={`Clear ${name} temporary hit points`}
            disabled={disabled} onClick={() => onSetTemp(0)}>×</button>}
        </span>}
        {damageTaken !== null && <span className="battle-damage-readout">
          <b aria-label={`${name} damage taken ${damageTaken}`}>{damageTaken}</b> <span>damage</span>
        </span>}
      </div>
      {known && <div className="battle-health-track" role="progressbar" aria-label={`${name} health`}
        aria-valuemin={0} aria-valuemax={maxHp} aria-valuenow={Math.min(maxHp, current)}>
        <span style={{ width: 100 * current / scale + "%" }} />
        {tempHp > 0 && <i className="battle-health-temp" title={`${tempHp} temporary HP, lost first`}
          style={{ width: 100 * tempHp / scale + "%" }} />}
      </div>}
      {canManage && (
        <div className="battle-health-actions">
          <input type="text" inputMode="numeric" pattern="[0-9]{1,4}" placeholder="1" value={amount}
            aria-label={`Amount for ${name}`} aria-invalid={!valid} disabled={disabled || (!known && !tally)}
            onChange={event => setAmount(event.target.value)}
            onKeyDown={event => {
              if (event.key === "Escape") setAmount("");
              if (event.key === "Enter" && !dead) apply(onDamage);
            }} />
          <button className="is-damage" type="button" data-haptic="light" aria-label={`Damage ${name}`}
            disabled={locked || dead} onClick={() => apply(onDamage)}>Damage</button>
          <button type="button" data-haptic="light" aria-label={`Heal ${name}`}
            disabled={locked || !damageTaken} onClick={() => apply(onHeal)}>Heal</button>
          <button type="button" data-haptic="light" aria-label={`Give ${name} temporary hit points`}
            disabled={locked || dead} onClick={() => apply(onSetTemp)}>Temp HP</button>
          {!valid && <small role="alert">Enter a whole number from 1 to 9999.</small>}
        </div>
      )}
    </div>
  );
}
