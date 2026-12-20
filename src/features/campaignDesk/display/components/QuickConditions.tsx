import { useState } from "react";
import { RealmSelect } from "@/components/RealmSelect";
import { CONDITIONS, conditionName, conditionRules } from "@/data/conditions";
import type { BattleCommands } from "../../lib/battleCommands";

interface Props {
  target: BattleCommands["target"];
  round: number;
  disabled: boolean;
  /** Runs a save and reports whether it stuck. */
  apply: (work: () => Promise<boolean>) => Promise<boolean>;
}

/** Conditions on the combatant whose turn it is: what they have, what each one
 * does, and an add/remove that always says what happened. */
export function QuickConditions({ target, round, disabled, apply }: Props) {
  const { name, conditions, conditionSince } = target;
  const [open, setOpen] = useState<string | null>(null);
  const [said, setSaid] = useState("");
  const available = CONDITIONS.filter(condition => !conditions.includes(condition.id));
  const rules = open && conditions.includes(open) ? conditionRules(open) : null;

  async function change(id: string, add: boolean) {
    if (add === conditions.includes(id)) return;
    setSaid("");
    if (!await apply(() => target.toggle(id))) return;
    setSaid(conditionName(id) + (add ? " added to " : " removed from ") + name + ".");
    setOpen(add ? id : null);
  }

  return (
    <section className="desk-battle-conditions" aria-label={"Conditions on " + name}>
      <h4>Conditions <span>on {name}</span></h4>
      {conditions.length ? <ul>
        {conditions.map(id => {
          const since = conditionSince[id];
          const label = conditionName(id);
          return <li key={id} data-open={open === id || undefined}>
            <button type="button" aria-expanded={open === id} title={"What " + label + " does"}
              onClick={() => setOpen(open === id ? null : id)}>
              {label}{since ? <small> · {Math.max(1, round - since + 1)}r</small> : null}
            </button>
            <button type="button" aria-label={"Remove " + label + " from " + name} title={"Remove " + label}
              disabled={disabled} onClick={() => void change(id, false)}>×</button>
          </li>;
        })}
      </ul> : <p className="desk-condition-none">None</p>}
      {open && conditions.includes(open) && <p className="desk-condition-rules">
        <strong>{conditionName(open)}.</strong> {rules ?? "A table marker with no handbook rule."}
      </p>}
      <RealmSelect aria-label={"Add condition to " + name} value="" disabled={disabled}
        onChange={event => { const id = event.currentTarget.value; if (id) void change(id, true); }}>
        <option value="">+ Add condition to {name}…</option>
        {available.map(condition => <option key={condition.id} value={condition.id}>{condition.name}</option>)}
      </RealmSelect>
      <p className="desk-condition-said" role="status">{said}</p>
    </section>
  );
}
