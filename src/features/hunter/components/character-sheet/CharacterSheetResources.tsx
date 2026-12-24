import "./smell.css";
import { SheetSections } from "./SheetSections";
import type { AppSheetModel } from "../appsheet/appSheetShared";
import { sheetBool } from "../appsheet/appSheetValues";
import { useCharacterAutomation } from "../papersheet/characterAutomationContext";
import { CharacterSheetRecovery } from "./CharacterSheetRecovery";
import { CharacterSheetTransformations } from "./CharacterSheetTransformations";
import { ExplainValue } from "./CharacterSheetExplain";
import { breakdownFor } from "../../lib/calculationBreakdowns";
import { CharacterSheetStateToggle } from "./CharacterSheetStateToggle";

export function CharacterSheetResources({ model }: { model: AppSheetModel }) {
  const { card, klass, result } = useCharacterAutomation();
  const disabled = model.readOnly;
  return <div className="character-sheet-resource-layout">
    <SheetSections label="Resource pages" sections={{
      Recovery: <CharacterSheetRecovery model={model} />,
      Bonuses: <section className="character-sheet-resource-group"><h3>Character sheet values</h3><div className="character-sheet-resource-grid">
        <div className="character-sheet-resource"><span>Sanity dice</span><strong><ExplainValue breakdown={breakdownFor(card, "sanityDice")}>{String(result.fields.sanityDice ?? "—")}</ExplainValue></strong></div>
        <div className="character-sheet-resource"><span>Melee attack bonus</span><strong><ExplainValue breakdown={breakdownFor(card, "meleeAttack")}>{String(result.fields.meleeAttack ?? "—")}</ExplainValue></strong></div>
        <div className="character-sheet-resource"><span>Ranged attack bonus</span><strong><ExplainValue breakdown={breakdownFor(card, "rangedAttack")}>{String(result.fields.rangedAttack ?? "—")}</ExplainValue></strong></div>
        {klass?.caster && <>
          <div className="character-sheet-resource"><span>Rite performing ability</span><strong><ExplainValue breakdown={breakdownFor(card, "riteAbility")}>{String(result.fields.riteAbility ?? "—")}</ExplainValue></strong></div>
          <div className="character-sheet-resource"><span>Rite modifier</span><strong><ExplainValue breakdown={breakdownFor(card, "riteMod")}>{String(result.fields.riteMod ?? "—")}</ExplainValue></strong></div>
          <div className="character-sheet-resource"><span>Rite save DC</span><strong><ExplainValue breakdown={breakdownFor(card, "riteDC")}>{String(result.fields.riteDC ?? "—")}</ExplainValue></strong></div>
          <div className="character-sheet-resource"><span>Rite attack bonus</span><strong><ExplainValue breakdown={breakdownFor(card, "riteAttack")}>{String(result.fields.riteAttack ?? "—")}</ExplainValue></strong></div>
        </>}
      </div></section>,
      Battle: <section className="character-sheet-resource-group"><h3>Battle states</h3><div className="character-sheet-state-grid">
        {card.smellingBlood && !card.bloodTinge && (card.currentHp ?? 0) > 0 && (card.currentHp ?? 0) < 10
          ? <div className="smell-blood"><strong>Smelling Blood</strong>
              <button type="button" disabled={disabled} onClick={() => {
                const patch = { bloodTinge: true, smellingBlood: false };
                model.setFields(patch, patch);
              }}>Melee damage dealt</button></div>
          : <div className={card.bloodTinge ? "tinge-held" : undefined}>
        <CharacterSheetStateToggle card={card} resource="bloodTinge" name="Blood Tinge" checked={card.bloodTinge === true} disabled={disabled} onChange={(held) => model.setFields({ bloodTinge: held, smellingBlood: false }, { bloodTinge: held, smellingBlood: false })} />
            </div>}
        <CharacterSheetStateToggle card={card} resource="notTonight" name="Not Tonight!" checked={card.notTonight === true} disabled={disabled} onChange={(held) => model.setFields({ notTonight: held }, { notTonight: held })} />
        <div className="death-saves">
          <h4>Death saves</h4>
          {["success", "failure"].map(kind => (
            <div key={kind}>
              <span>{kind === "success" ? "Successes" : "Failures"}</span>
              {[1, 2, 3].map(index => {
                const field = (kind === "success" ? "dsS" : "dsF") + index;
                return <label key={field}>
                  <input type="checkbox" data-haptic={kind === "success" ? "success" : "warning"}
                    aria-label={"Death save " + kind + " " + index} checked={sheetBool(model.data, field)}
                    disabled={disabled} onChange={event => model.setField(field, event.target.checked)} />
                </label>;
              })}
            </div>
          ))}
        </div>
      </div></section>,
      Forms: <CharacterSheetTransformations disabled={disabled} />,
    }} />
  </div>;
}
