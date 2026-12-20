import { useState } from "react";
import { haptic } from "@/lib/haptics";
import { CONDITIONS, conditionName, customConditionId } from "@/data/conditions";
import { useCombatStore } from "@/features/play/store/combatStore";
import type { Combatant } from "@/types";
import { RealmSelect } from "@/components/RealmSelect";

export function BattleConditionsCell({ combatant, gameId, round, canManage, disabled }: {
  combatant: Combatant;
  gameId: string;
  round: number;
  canManage: boolean;
  disabled: boolean;
}) {
  const toggle = useCombatStore(state => state.toggleCondition);
  const [custom, setCustom] = useState<string | null>(null);
  const { conditions, conditionSince, name } = combatant;
  const duplicate = custom !== null && conditions.includes(customConditionId(custom));
  const available = CONDITIONS.filter(condition => !conditions.includes(condition.id));

  if (!canManage && !conditions.length) return null;
  return (
    <div className="battle-conditions">
      {conditions.map(id => {
        const since = conditionSince?.[id];
        const duration = since ? Math.max(1, round - since + 1) : null;
        const effect = conditionName(id);
        const title = duration ? `${effect} since round ${since}` : effect;
        const label = <>{effect}{duration && <small>{duration}r</small>}</>;
        return canManage
          ? <button data-haptic className="battle-condition" key={id} type="button" title={title}
            aria-label={`Remove ${effect} from ${name}`} disabled={disabled}
            onClick={() => void toggle(gameId, combatant, id, round)}>{label}<span aria-hidden="true">×</span></button>
          : <span className="battle-condition" key={id} title={title}>{label}</span>;
      })}
      {canManage && (custom === null ? (
        <RealmSelect className="battle-condition-add" aria-label={`Add condition to ${name}`} value="" disabled={disabled}
          onChange={event => {
            const id = event.target.value;
            if (!id) return;
            if (id === "__custom") { setCustom(""); return; }
            haptic("selection");
            void toggle(gameId, combatant, id, round);
          }}>
          <option value="">+ Condition</option>
          <option value="__custom">Custom condition…</option>
          {available.map(condition => <option key={condition.id} value={condition.id}>{condition.name}</option>)}
        </RealmSelect>
      ) : (
        <form className="battle-condition-custom" onSubmit={event => {
          event.preventDefault();
          if (disabled || !custom.trim() || duplicate) return;
          void toggle(gameId, combatant, customConditionId(custom), round);
          setCustom(null);
        }}>
          <input autoFocus value={custom} disabled={disabled} maxLength={40} placeholder="Name the condition"
            aria-label={`Custom condition for ${name}`} onChange={event => setCustom(event.target.value)}
            onKeyDown={event => { if (event.key === "Escape") setCustom(null); }} />
          <button type="submit" data-haptic disabled={disabled || !custom.trim() || duplicate}>Add</button>
          <button type="button" aria-label="Cancel custom condition" onClick={() => setCustom(null)}>×</button>
          {duplicate && <small role="status">Already applied</small>}
        </form>
      ))}
    </div>
  );
}
