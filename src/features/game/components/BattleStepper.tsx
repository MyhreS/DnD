import { useState } from "react";
import { HunterInsignia } from "@/features/hunter/components/appsheet/HunterInsignia";

/** Tap AC to enter a value, or type initiative directly. Clear the edit or press
 * Escape to restore the saved value, including a negative initiative. */
export function BattleStepper({ kind, name, value, canManage, disabled, onChange }: {
  kind: "ac" | "initiative";
  name: string;
  value: number | null;
  canManage: boolean;
  disabled: boolean;
  onChange: (value: number) => void;
}) {
  const [editing, setEditing] = useState(false);
  const current = value ?? 0;
  const min = kind === "initiative" ? -99 : 0;
  const noun = kind === "initiative" ? "initiative" : "armor class";
  const readout = <strong aria-label={`${name} ${noun} ${value ?? "unknown"}`}>{value ?? "—"}</strong>;

  function commit(input: HTMLInputElement) {
    const raw = input.valueAsNumber;
    const next = Number.isInteger(raw) ? Math.max(min, Math.min(99, raw)) : value;
    input.value = next == null ? "" : String(next);
    setEditing(false);
    if (!disabled && next != null && next !== value) onChange(next);
  }
  return (
    <div className={`battle-attribute battle-${kind}`}>
      <span className="battle-stat-label"><HunterInsignia name={kind} />{kind === "ac" ? "AC" : "Initiative"}</span>
      <div className="battle-stepper-value">
        {canManage && <button data-haptic type="button" aria-label={`Decrease ${name} ${noun}`}
          disabled={disabled || current <= min} onClick={() => onChange(current - 1)}>−</button>}
        {canManage && (kind === "initiative" || editing) ? (
          <input key={current} type="number" min={min} max={99} defaultValue={value ?? ""} autoFocus={editing}
            aria-label={`Set ${name} ${noun}`} disabled={disabled} onFocus={event => event.target.select()}
            onBlur={event => commit(event.currentTarget)}
            onKeyDown={event => {
              if (event.key === "Escape") event.currentTarget.value = "";
              if (event.key === "Enter" || event.key === "Escape") event.currentTarget.blur();
            }} />
        ) : canManage ? (
          <button className="battle-edit-stat" type="button" aria-label={`Set ${name} ${noun}`}
            title="Set armor class" disabled={disabled} onClick={() => setEditing(true)}>{readout}</button>
        ) : readout}
        {canManage && <button data-haptic type="button" aria-label={`Increase ${name} ${noun}`}
          disabled={disabled || current >= 99} onClick={() => onChange(current + 1)}>+</button>}
      </div>
    </div>
  );
}
