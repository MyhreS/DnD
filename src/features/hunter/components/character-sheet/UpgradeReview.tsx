import { formatModifier } from "@/data/abilities";
import { DEEPCALLER_RITES, DEEPCALLER_WHISPERS } from "@/data/characterOptions";
import { FEAT_SKILL_PICKS, featPickKey } from "@/data/feats";
import type { LevelFeature, SheetAutomationState, Subclass } from "@/types";
import { useCharacterAutomation } from "../papersheet/characterAutomationContext";
import type { UpgradeFeature } from "./upgradeModel";

export type Change = [label: string, before: unknown, after: unknown, reason: string];
export type PendingChoice = { stepId: string; label: string; detail: string; status: string; count: number };

export function AutomaticChanges({ changes }: { changes: Change[] }) {
  return <div className="character-sheet-upgrade-automatic">
    <p>These values update when you save. At the table, you reach the new level after a Long Rest.</p>
    {changes.map(([label, before, after, reason]) => {
      const delta = Number(after) - Number(before);
      return <article key={label}>
        <span><b>{label}</b><small>{reason}</small></span>
        <span>{String(before ?? "—")}</span>
        <i aria-hidden="true">→</i>
        <strong>{String(after ?? "—")}</strong>
        <em>{Number.isFinite(delta) && delta !== 0 ? formatModifier(delta) : ""}</em>
      </article>;
    })}
  </div>;
}

export function Review({ changes, creationValues, features, state, remaining, pendingChoices, onResolve, subclass, subclassFeatures }: {
  changes: Change[];
  creationValues: Array<[string, unknown]>;
  features: UpgradeFeature[];
  state: SheetAutomationState;
  remaining: number;
  pendingChoices: PendingChoice[];
  onResolve: (stepId: string) => void;
  subclass?: Subclass;
  subclassFeatures: LevelFeature[];
}) {
  const { card } = useCharacterAutomation();
  const selections = [...creationValues];
  if (state.expertiseSkills?.length) selections.push(["Expertise", state.expertiseSkills.join(", ")]);
  if (state.weaponMasteries?.length) selections.push(["Weapon mastery", state.weaponMasteries.join(", ")]);
  if (card.preparedWhispers?.length) {
    const rules = [...DEEPCALLER_WHISPERS, ...DEEPCALLER_RITES];
    selections.push(["Prepared Whispers", card.preparedWhispers.map(id => rules.find(rule => rule.id === id)?.name ?? id).join(", ")]);
  }
  const hasSummary = selections.length > 0 || changes.length > 0 || !!subclass || features.length > 0;
  function selectedChoice(feature: UpgradeFeature) {
    const feat = state.levelFeats?.[feature.key];
    const skills = feat && FEAT_SKILL_PICKS[feat]?.map(pick => state.levelChoices?.[featPickKey(feature.key, pick.slot)]);
    return [state.levelChoices?.[feature.key], ...(skills || [])].filter(Boolean).join(" · ");
  }
  return <div className="character-sheet-upgrade-review">
    <p>{remaining > 0 ? "Complete the required decisions below before saving."
      : creationValues.length ? "Check your choices before you create your hunter." : "Everything below will be applied together."}</p>
    {pendingChoices.length > 0 && <section className="character-sheet-upgrade-review-pending" aria-label="Required decisions">
      <h4>{remaining} choice{remaining === 1 ? "" : "s"} left</h4>
      {pendingChoices.map(choice => <button key={choice.stepId} type="button" onClick={() => onResolve(choice.stepId)}>
        <span><b>{choice.label}</b><small>{choice.detail}</small></span><strong>Complete</strong>
      </button>)}
    </section>}
    {selections.length > 0 && <div className="character-sheet-upgrade-review-values">
      {selections.map(([label, value]) => <span key={label}><small>{label}</small><b>{String(value)}</b></span>)}
    </div>}
    {changes.length > 0 && <div className="character-sheet-upgrade-review-values">
      {changes.map(([label, before, after]) => <span key={label}><small>{label}</small>
        <b>{before != null && String(before) + " → "}{String(after ?? "—")}</b>
      </span>)}
    </div>}
    {subclass && <section className="character-sheet-upgrade-review-subclass">
      <small>Subclass selected</small><h4>{subclass.name}</h4><p>{subclass.tagline}</p>
      {subclassFeatures.map(feature => {
        const key = feature.level + ":" + feature.name;
        const choice = state.levelChoices?.[key];
        return <article key={key}>
          <small>Gained at level {feature.level}</small><b>{feature.name}</b>
          {choice && <em>{choice}</em>}
          <p>{feature.text}</p>
        </article>;
      })}
    </section>}
    {features.length > 0 && <ul>{features.map(feature => {
      const choice = selectedChoice(feature);
      return <li key={feature.key}>
        <span><small>Level {feature.level}</small><b>{feature.name}</b></span>
        {choice && <em>{choice}</em>}<p>{feature.text}</p>
      </li>;
    })}</ul>}
    {!hasSummary && <p>No character changes are waiting to be saved.</p>}
  </div>;
}
