import { ABILITIES } from "@/data/abilities";
import { FEAT_SKILL_PICKS, featPickKey } from "@/data/feats";
import { SHEET_SKILL_FIELD, SKILLS } from "@/features/hunter/lib/activeSkills";
import type { SheetAutomationState } from "@/types";
import { ClassArt } from "../ClassArt";
import { AbilityMark } from "../appsheet/AbilityMark";
import { useCharacterAutomation } from "../papersheet/characterAutomationContext";
import { SheetChoices } from "./SheetChoices";
import { featOptionsFor, recordedChoiceHint, recordedChoiceLabel, recordedOptionsFor, type UpgradeFeature } from "./upgradeModel";

export function CharacterSheetUpgradeFeatPage({ feature, state }: { feature: UpgradeFeature; state: SheetAutomationState }) {
  const automation = useCharacterAutomation();
  const options = featOptionsFor(feature, automation.card, automation.klass, state.levelFeats?.[feature.key]);
  const recordedOptions = recordedOptionsFor(feature, state);
  const recordedChoice = state.levelChoices?.[feature.key] ?? "";
  const selected = options.find(feat => feat.name === state.levelFeats?.[feature.key]);
  const bonuses = state.levelAbilityBonuses?.[feature.key] ?? {};
  const used = Object.values(bonuses).reduce((sum, value) => sum + (value ?? 0), 0);

  return <div className="character-sheet-upgrade-feature-page">
    {!feature.choice && <ClassArt classId={automation.card.classId} alt="" />}
    {/* The feature text stays in place on phones; on wide screens it is the
        right-hand pane's resting state, replaced by the chosen feat, so the
        list never moves when a choice is made. */}
    <p className="character-sheet-upgrade-feature-text" data-inline={options.length > 0 || undefined}>{feature.text}</p>
    {options.length > 0 ? <div className="choice-and-rule">
      <SheetChoices label="Choose feat" value={selected?.name ?? ""} disabled={automation.readOnly}
        options={options.map(feat => ({ value: feat.name, label: feat.name, detail: feat.prerequisite }))}
        onChange={name => automation.setUpgradeFeat(feature.key, name, {})} />
      {selected && <article className="character-sheet-upgrade-feat-detail">
        <header><b>{selected.name}</b><small>{selected.category}{selected.prerequisite && " · " + selected.prerequisite}</small></header>
        <p>{selected.description}</p>
        {(FEAT_SKILL_PICKS[selected.name] ?? []).map(pick => {
          const key = featPickKey(feature.key, pick.slot);
          const choices = pick.options === "any"
            ? SKILLS.map(skill => skill.name)
            : pick.options === "proficient"
              ? SKILLS.map(skill => skill.name).filter(name => automation.result.fields[SHEET_SKILL_FIELD[name] + "P"] === true
                || name === state.levelChoices?.[featPickKey(feature.key, "skill")])
              : pick.options;
          return <SheetChoices key={key} label={pick.label} value={state.levelChoices?.[key] ?? ""}
            options={choices.map(name => ({ value: name, label: name }))}
            disabled={automation.readOnly} onChange={name => automation.setLevelChoice(key, name)} />;
        })}
        {selected.abilityPoints > 0 && <div className="character-sheet-upgrade-feat-abilities">
          <strong aria-live="polite">{used} / {selected.abilityPoints} ability points</strong>
          {ABILITIES.filter(ability => selected.abilityOptions.includes(ability.key)).map(({ key, name }) => {
            const amount = bonuses[key] ?? 0;
            const before = automation.card.abilities[key] - amount;
            return <div key={key} role="group" aria-label={name + " feat increase"}>
              <AbilityMark ability={key} />
              <span>{name}<small>{before} → {before + amount}</small></span>
              <div className="character-sheet-background-bonus-buttons">
                {Array.from({ length: selected.abilityPoints + 1 }, (_, value) =>
                  <button key={value} type="button" data-haptic aria-pressed={value === amount}
                    aria-label={name + " feat increase +" + value}
                    disabled={automation.readOnly || used - amount + value > selected.abilityPoints || before + value > selected.abilityMaximum}
                    onClick={() => automation.setUpgradeFeat(feature.key, selected.name, { ...bonuses, [key]: value })}>
                    {value === 0 ? "0" : "+" + value}
                  </button>)}
              </div>
            </div>;
          })}
        </div>}
        <p className="feature-source">{feature.text}</p>
      </article>}
      {!selected && <article className="character-sheet-upgrade-feat-detail choice-hint" aria-hidden="true">
        <p>{feature.text}</p>
      </article>}
    </div> : recordedOptions.length > 0 ? <>
      <SheetChoices label={recordedChoiceLabel(feature)} value={recordedChoice}
        options={recordedOptions} disabled={automation.readOnly} onChange={value => automation.setLevelChoice(feature.key, value)} />
      {!recordedChoice && <small>{recordedChoiceHint(feature)}</small>}
    </> : feature.choice ? <label className="appsheet-decision">
      <span>Record your choice</span>
      <input value={recordedChoice} disabled={automation.readOnly} placeholder="Your choice"
        onChange={event => automation.setLevelChoice(feature.key, event.target.value)} />
    </label> : null}
  </div>;
}
