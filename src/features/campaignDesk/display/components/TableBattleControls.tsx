import { useState } from "react";
import { CONDITIONS, conditionName } from "@/data/conditions";
import { useTableBattlePanel } from "../hooks/useTableBattlePanel";
import type { PublicBattle } from "../../types";
import type { BattleCommands } from "../../lib/battleCommands";

type Target = BattleCommands["targets"][number];
const healthActions = [
  ["damage", "Damage"], ["heal", "Heal"], ["temporary", "Temp HP"],
] as const;

export function TableBattleControls({ battle, commands }: {
  battle: PublicBattle;
  commands: BattleCommands;
}) {
  const { dock, trigger, open, setOpen } = useTableBattlePanel();
  const [selected, setSelected] = useState<string>();
  const [choosing, setChoosing] = useState(false);
  const [pending, setPending] = useState(false);
  const [feedback, setFeedback] = useState("");
  const [failed, setFailed] = useState(false);
  const { targets } = commands;
  const chosen = targets.findIndex(target => target.key === selected);
  const index = chosen < 0 ? battle.activeIndex : chosen;
  const target = targets[index];
  const row = battle.rows[index];
  const disabled = commands.busy || pending;

  function select(position: number) {
    setSelected(targets[(position + targets.length) % targets.length].key);
    setChoosing(false);
    setFeedback("");
  }

  async function apply(action: () => Promise<boolean>, message: string) {
    if (disabled) return;
    setPending(true);
    setFeedback("");
    try {
      if (!await action()) throw new Error();
      setFailed(false);
      setFeedback(message);
    } catch {
      setFailed(true);
      setFeedback("Couldn’t apply that change. Check the DM desk.");
    } finally {
      setPending(false);
    }
  }

  function step(direction: "previous" | "next") {
    void apply(async () => {
      const ok = await commands[direction]();
      if (ok) { setSelected(undefined); setChoosing(false); }
      return ok;
    }, "");
  }

  return (
    <div className="table-dm" ref={dock}>
      <button className="table-dm-handle" ref={trigger} type="button" aria-expanded={open} aria-label="Battle controls"
        onClick={() => { setOpen(!open); setSelected(undefined); setChoosing(false); setFeedback(""); }}>
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.55" aria-hidden="true">
          <path d="m4 20 4-4M4 13l7 7M7 16 18 4l3-1-1 4-11 10M20 20l-4-4M13 20l7-7M10 8 6 4 3 3l1 4 4 4M15 13l2 2" />
        </svg>
        Battle controls <span aria-hidden="true">{open ? "−" : "+"}</span>
      </button>
      {open && <section aria-label="Run battle" className="table-dm-panel">
        <header>
          <div><small>Round {battle.round}</small><strong>Turn {battle.activeIndex + 1} of {targets.length}</strong></div>
          <button type="button" className="table-dm-previous" aria-label="Previous turn" title="Previous turn"
            disabled={disabled || (battle.round <= 1 && battle.activeIndex === 0)} onClick={() => step("previous")}>
            <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6">
              <path d="M9 3 3 9l6 6M3 9h12a6 6 0 0 1 0 12h-4" />
            </svg>
          </button>
          <button type="button" className="table-dm-advance" disabled={disabled} onClick={() => step("next")}>
            Next turn <span aria-hidden="true">→</span>
          </button>
        </header>
        <div className="table-dm-target">
          <button type="button" aria-label="Previous combatant" disabled={disabled || targets.length === 1}
            onClick={() => select(index - 1)}>‹</button>
          <button type="button" className="table-dm-name" aria-live="polite" aria-expanded={choosing}
            aria-label={"Choose combatant, " + row.name} disabled={disabled || targets.length === 1}
            onClick={() => setChoosing(!choosing)}>
            <small>{index === battle.activeIndex ? "Acting now" : "Target " + (index + 1)}</small>
            <strong>{row.name}{targets.length > 1 && <span aria-hidden="true"> {choosing ? "▴" : "▾"}</span>}</strong>
          </button>
          <button type="button" aria-label="Next combatant" disabled={disabled || targets.length === 1}
            onClick={() => select(index + 1)}>›</button>
        </div>
        {choosing ? (
          <div className="table-dm-choices" role="group" aria-label="Choose combatant">
            {battle.rows.map((fighter, i) => (
              <button type="button" key={targets[i].key} aria-pressed={i === index} disabled={disabled}
                onClick={() => select(i)}>
                <span>{i + 1}</span> {fighter.name}
                {i === battle.activeIndex && <small>Acting</small>}
              </button>
            ))}
          </div>
        ) : <TargetControls key={target.key} name={row.name} target={target} disabled={disabled} apply={apply} />}
        <p role="status" className={failed ? "is-error" : ""}>{pending ? "Saving…" : feedback}</p>
      </section>}
    </div>
  );
}

function TargetControls({ target, name, disabled, apply }: {
  target: Target;
  name: string;
  disabled: boolean;
  apply: (work: () => Promise<boolean>, message: string) => Promise<void>;
}) {
  const [amount, setAmount] = useState("");
  const points = Number(amount || 1);
  const health = target.health;
  const valid = Number.isSafeInteger(points) && points > 0 && points <= 9999;
  const extra = target.conditions.filter(id => !CONDITIONS.some(condition => condition.id === id));
  return (
    <>
      {health && <div className="table-dm-health">
        <input type="number" min="1" max="9999" inputMode="numeric" value={amount} placeholder="1"
          aria-label={"Amount for " + name} disabled={disabled} onChange={event => setAmount(event.target.value)} />
        {healthActions.map(([action, label]) => (
          <button key={action} type="button" disabled={disabled || !valid} onClick={() => void apply(async () => {
            const ok = await health(action, points);
            if (ok) setAmount("");
            return ok;
          }, "Updated " + name + ".")}>{label}</button>
        ))}
      </div>}
      <details className="table-dm-effects">
        <summary>Conditions <span>{target.conditions.length || ""}</span></summary>
        <div>
          {[...extra, ...CONDITIONS.map(condition => condition.id)].map(id => {
            const active = target.conditions.includes(id);
            const label = conditionName(id);
            return <button type="button" key={id} aria-pressed={active} disabled={disabled}
              onClick={() => void apply(() => target.toggle(id), active ? "Removed " + label + "." : "Applied " + label + ".")}>
              {active && <span aria-hidden="true">✓ </span>}{label}
            </button>;
          })}
        </div>
      </details>
    </>
  );
}
