import { ABILITIES, abilityModifier, formatModifier } from "@/data/abilities";
import { abilityBuySummary, budgetFor, finalCreationMaximum, scoreRangeFor } from "../../lib/abilityBuy";
import { useCharacterAutomation } from "../papersheet/characterAutomationContext";
import { AbilityMark } from "./AbilityMark";

const modes = ["pointbuy", "alternative"] as const;

export function AbilityPurchase() {
  const { mode, base, bonuses, switchMode, setBase } = useCharacterAutomation();
  const { budget, pointsLeft, spent } = abilityBuySummary(mode, base);
  const { minimum, maximum } = scoreRangeFor(mode);
  return <div className="ability-purchase">
    <div className="appsheet-ability-method sheet-filters" role="group" aria-label="Ability method">
      {modes.map(method => (
        <button data-haptic key={method} type="button" aria-pressed={mode === method} onClick={() => switchMode(method)}>
          <span>{method === "pointbuy" ? "Standard" : "Alternative point buy"}</span>
          <small>{budgetFor(method)} points</small>
        </button>
      ))}
    </div>
    <p>Set each score between {minimum} and {maximum}. {mode === "alternative" && "Repeating a high score can cost more. "}Background bonuses come next.</p>
    <div className="appsheet-ability-budget" data-complete={pointsLeft === 0 || undefined}>
      <strong aria-live="polite">{pointsLeft ?? "—"} points left</strong>
      <progress value={spent ?? 0} max={budget} aria-label="Ability points spent" />
      <span>{spent ?? "—"} / {budget}</span>
    </div>
    <div className="appsheet-ability-builder">
      {ABILITIES.map(({ key, name }) => {
        const score = base[key];
        const lower = abilityBuySummary(mode, { ...base, [key]: score - 1 });
        const higher = abilityBuySummary(mode, { ...base, [key]: score + 1 });
        // Returning from the next step keeps its background bonuses.
        const bonus = bonuses[key] ?? 0;
        const atLimit = score + bonus >= finalCreationMaximum(mode);
        const cost = higher.spent == null || spent == null ? null : higher.spent - spent;
        const hint = score >= maximum ? "Maximum" : atLimit ? "Max with +" + bonus : cost == null ? "Repeat limit"
          : cost < 0 ? "Refund " + Math.abs(cost) : cost === 0 ? "Free" : "Costs " + cost;
        return <article key={key}>
          <AbilityMark ability={key} />
          <div><b>{name}</b><small>{formatModifier(abilityModifier(score))} modifier</small></div>
          <div className="appsheet-stepper">
            <button data-haptic type="button" aria-label={"Decrease " + name + " score"}
              disabled={!lower.valid} onClick={() => setBase(key, score - 1)}>−</button>
            <output aria-label={name + " base score"}>{score}</output>
            <button data-haptic type="button" aria-label={"Increase " + name + " score"}
              disabled={!higher.valid || atLimit} onClick={() => setBase(key, score + 1)}>+</button>
          </div>
          <small data-unaffordable={cost != null && !higher.valid || undefined}>{hint}</small>
        </article>;
      })}
    </div>
  </div>;
}
