import { useState } from "react";
import type { AppSheetModel } from "../appsheet/appSheetShared";
import { useAppEditStage } from "../appsheet/appEditStageContext";
import { sheetText } from "../appsheet/appSheetValues";
import { useCharacterAutomation } from "../papersheet/characterAutomationContext";
import { classResources } from "../../lib/characterAutomation";
import { CharacterSheetResourceControl } from "./CharacterSheetResourceControl";
import { characterSheetNumber, madnessPatch } from "./characterSheetValues";
import { abilityModifier, formatModifier } from "@/data/abilities";
import { proficiencyBonus, withClassAbilityBonuses } from "@/lib/character";
import { breakdownFor } from "../../lib/calculationBreakdowns";
import { ExplainValue } from "./CharacterSheetExplain";
import { longRestVitals } from "../../lib/longRest";
import { resourceExplanation } from "../../lib/resourceExplanations";

const SLEEPLESS_NOTE = "1 per hour outside a rest; Short Rest −6; Long Rest → 0. At 24 you gain Sleepless and 1d4 Madness, again at 30, 36, 42 and every further 6. Ends below 24.";
const EXHAUSTION_NOTE = "Subtract twice your level from every D20 Test and reduce every Speed by 5 ft per level. You die at level 6. A Short Rest removes 1 and a Long Rest removes 1 (the conditions table says a Long Rest removes all; ask your DM).";

/** Recovery. core-rulebook.txt [page 25] (Short and Long Rest benefits) and
 * [page 21] (Sleepless Counters, Exhaustion). */
export function CharacterSheetRecovery({ model }: { model: AppSheetModel }) {
  const { klass, result } = useCharacterAutomation();
  const stage = useAppEditStage();
  const [sanityRoll, setSanityRoll] = useState(0);
  const [safeZone, setSafeZone] = useState(false);
  const disabled = model.readOnly;
  const hdMax = characterSheetNumber(result.fields.hdMax);
  const strainMax = characterSheetNumber(result.fields.strainMax);
  const resources = classResources(stage.previewCard);
  const setNumber = (field: string) => (value: number) => model.setField(field, String(value));
  // Left and spent always add up to the level's Hit Dice, so a later level-up
  // adds its new dice on top of the ones still spent.
  const setHitDice = (left: number) => {
    const bounded = Math.max(0, Math.min(hdMax, left));
    model.setFields({ hdCur: String(bounded), hdSpent: String(hdMax - bounded) }, {});
  };
  const card = stage.previewCard;
  // core-rulebook.txt [page 43]: each Hit Point Die is the class's die plus the
  // Constitution modifier; up to Proficiency Bonus of them per Short Rest, and
  // only in a Safe Zone.
  const conMod = abilityModifier(withClassAbilityBonuses(card).abilities.con);
  const hitDieNote = klass
    ? <>Roll 1d{klass.hitDie} {formatModifier(conMod)} per die (Constitution). Spend up to {proficiencyBonus(card.level)} per Short Rest, in a Safe Zone. Maximum <ExplainValue breakdown={breakdownFor(card, "hdMax")}>{hdMax}</ExplainValue>.</>
    : undefined;

  // core-rulebook.txt [page 25], "When you finish a Long Rest": Exhaustion −1,
  // all Transformation Levels removed, Sleepless Counters to 0, Madness reduced
  // by the Sanity Die roll + Wisdom modifier (minimum 0), unspent Blood Tinge
  // lost, and Not Tonight! regained if not already held. In a Safe Zone all HP
  // and Hit Point Dice return; outside one, half the HP maximum and no dice.
  function finishLongRest() {
    const hpMax = characterSheetNumber(stage.previewResult.fields.hpMax);
    const vitals = longRestVitals({
      currentHp: card.currentHp ?? characterSheetNumber(stage.previewResult.fields.hpCur, hpMax),
      hpMax,
      hdMax,
      safeZone,
    });
    // Every tracked class resource is fully regained on a Long Rest.
    stage.stageChange({
      ...Object.fromEntries(resources.map((resource) => [`${resource.key}Cur`, String(resource.max)])),
      ...(vitals.hitDice ? { hdCur: String(vitals.hitDice.hdCur), hdSpent: String(vitals.hitDice.hdSpent) } : {}),
    }, {
      currentHp: vitals.currentHp,
      transformationLevel: 0,
      activeTransformations: [],
      bloodTinge: false,
      notTonight: true,
      sleeplessCounter: 0,
      exhaustion: Math.max(0, (card.exhaustion ?? 0) - 1),
      ...madnessPatch(card, (card.madness ?? 0) - Math.max(0, sanityRoll), characterSheetNumber(result.fields.sanityMax)),
    });
    setSanityRoll(0);
  }

  return <section className="character-sheet-resource-group"><h3>Recovery</h3><div className="character-sheet-resource-grid">
    <CharacterSheetResourceControl label={klass ? `Hit dice left (d${klass.hitDie})` : "Hit dice left"} labelNode={klass ? <>Hit dice left (<ExplainValue breakdown={breakdownFor(card, "hitDie")}>d{klass.hitDie}</ExplainValue>)</> : undefined} value={characterSheetNumber(result.fields.hdCur, hdMax)} max={hdMax} note={hitDieNote} disabled={disabled} onChange={setHitDice} />
    <CharacterSheetResourceControl label="Hit dice spent" value={hdMax - characterSheetNumber(result.fields.hdCur, hdMax)} max={hdMax} disabled={disabled} onChange={(spent) => setHitDice(hdMax - spent)} />
    {klass?.caster && <CharacterSheetResourceControl label="Strains left" value={characterSheetNumber(sheetText(model.data, "strainCur"), strainMax)} note={<>Level allowance <ExplainValue breakdown={breakdownFor(card, "strainMax")}>{strainMax}</ExplainValue>. No upper limit.</>} disabled={disabled} onChange={setNumber("strainCur")} />}
    {resources.map((resource) => <CharacterSheetResourceControl key={resource.key} label={resource.label} value={characterSheetNumber(sheetText(model.data, `${resource.key}Cur`), resource.max)} min={0} max={resource.max} note={<>Maximum <ExplainValue breakdown={breakdownFor(card, `resource:${resource.key}`)}>{resource.max}</ExplainValue>. {resource.note}</>} disabled={disabled} onChange={setNumber(`${resource.key}Cur`)} />)}
    <CharacterSheetResourceControl label="Sleepless counters" labelNode={<ExplainValue breakdown={resourceExplanation(card, "sleepless")}>Sleepless counters</ExplainValue>} value={card.sleeplessCounter ?? 0} min={0} note={SLEEPLESS_NOTE} disabled={disabled} onChange={(value) => stage.stageChange({}, { sleeplessCounter: Math.max(0, Math.floor(value)) })} />
    <CharacterSheetResourceControl label="Exhaustion" value={card.exhaustion ?? 0} min={0} max={6} note={EXHAUSTION_NOTE} disabled={disabled} onChange={(value) => stage.stageChange({}, { exhaustion: Math.max(0, Math.min(6, Math.floor(value))) })} />
    <CharacterSheetResourceControl label="Favors" labelNode={<ExplainValue breakdown={resourceExplanation(card, "favors")}>Favors</ExplainValue>} value={card.favors ?? 0} min={0} max={2} note="Awarded only by your DM. You can hold no more than two." disabled={disabled} onChange={(value) => stage.stageChange({}, { favors: Math.max(0, Math.min(2, Math.floor(value))) })} />
    {!disabled && <div className="long-rest">
      <CharacterSheetResourceControl label="Sanity Die roll + WIS" value={sanityRoll} min={0} note={<>Roll <ExplainValue breakdown={breakdownFor(card, "sanityDice")}>{String(result.fields.sanityDice ?? "your Sanity Die")}</ExplainValue> and add your Wisdom modifier, then finish the Long Rest.</>} disabled={disabled} onChange={(value) => setSanityRoll(Math.max(0, Math.floor(value)))} />
      <button data-haptic="success" type="button" className="sheet-primary" onClick={finishLongRest}>Finish a Long Rest</button>
      <label className="long-rest-safe-zone"><input type="checkbox" checked={safeZone} onChange={(event) => setSafeZone(event.target.checked)} /> Resting in a Safe Zone (e.g. the Hunter's Lodge)</label>
      <small>{safeZone ? "All HP and Hit Point Dice regained" : "Half your HP maximum regained, no Hit Point Dice"}, transformations cleared, Sleepless to 0, Exhaustion −1, Blood Tinge lost, Not Tonight! regained{resources.length ? `, ${resources.map((resource) => resource.label.replace(/ uses$/, "")).join(", ")} refilled` : ""}, Madness −{Math.max(0, sanityRoll)}.</small>
    </div>}
  </div></section>;
}
