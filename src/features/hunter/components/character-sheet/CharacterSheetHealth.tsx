import { HunterInsignia } from "../appsheet/HunterInsignia";
import { isBloodied } from "@/lib/character";
import type { AppSheetModel } from "../appsheet/appSheetShared";
import { sheetText } from "../appsheet/appSheetValues";
import { useAppEditStage } from "../appsheet/appEditStageContext";
import { useCharacterAutomation } from "../papersheet/characterAutomationContext";
import { CharacterSheetResourceControl } from "./CharacterSheetResourceControl";
import { characterSheetNumber } from "./characterSheetValues";
import { ExplainValue } from "./CharacterSheetExplain";
import { breakdownFor } from "../../lib/calculationBreakdowns";

export function CharacterSheetHealth({ model }: { model: AppSheetModel }) {
  const stage = useAppEditStage();
  const { result } = useCharacterAutomation();
  const hpMax = characterSheetNumber(result.fields.hpMax);
  const tempHp = characterSheetNumber(sheetText(model.data, "hpTemp"));
  const currentHp = stage.previewCard.currentHp ?? hpMax;
  // core-rulebook.txt [page 29] "Bloodied" — flags the existing HP readout.
  const bloodied = isBloodied(currentHp, hpMax);
  return <div className="character-sheet-vital-page character-sheet-health-page">
    <div className="character-sheet-vital-summary" data-bloodied={bloodied || undefined}>
      <HunterInsignia name="health" />
      <small>{bloodied ? "Current condition · Bloodied" : "Current condition"}</small>
      <strong>{currentHp}<span> / <ExplainValue breakdown={breakdownFor(stage.previewCard, "hpMax")}>{hpMax} HP</ExplainValue></span></strong>
      <progress aria-label="Hit points remaining" value={currentHp} max={hpMax || 1} />
    </div>
    <div className="character-sheet-resource-grid character-sheet-vital-controls">
      <CharacterSheetResourceControl label="Hit points" value={currentHp} max={hpMax} disabled={model.readOnly} onChange={stage.stageHp} />
      <CharacterSheetResourceControl label="Temporary HP" value={tempHp} note="Lose temporary HP first. Keep the higher amount when you gain more. Once spent, temporary HP cannot be restored." disabled={model.readOnly} onChange={(value) => model.setField("hpTemp", String(value))} />
    </div>
  </div>;
}
