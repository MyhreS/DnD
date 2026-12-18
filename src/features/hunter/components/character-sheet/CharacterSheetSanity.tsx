import { HunterInsignia } from "../appsheet/HunterInsignia";
import { SheetChoices } from "./SheetChoices";
import { INSANE_QUIRKS, INSANE_QUIRK_BY_ID } from "@/data/insaneQuirks";
import type { AppSheetModel } from "../appsheet/appSheetShared";
import { useAppEditStage } from "../appsheet/appEditStageContext";
import { useCharacterAutomation } from "../papersheet/characterAutomationContext";
import { CharacterSheetResourceControl } from "./CharacterSheetResourceControl";
import { characterSheetNumber, madnessPatch } from "./characterSheetValues";
import { ExplainValue } from "./CharacterSheetExplain";
import { breakdownFor } from "../../lib/calculationBreakdowns";

export function CharacterSheetSanity({ model }: { model: AppSheetModel }) {
  const stage = useAppEditStage();
  const { result } = useCharacterAutomation();
  const sanityMax = characterSheetNumber(result.fields.sanityMax);
  const madness = stage.previewCard.madness ?? 0;
  // core-rulebook.txt [page 42]: "Start with 0 Madness and do not track Current
  // Sanity." [page 23]: the Insane condition is gained when Madness equals or
  // exceeds Max Sanity, and ends immediately when it drops below — so Insane is
  // derived here, never hand-ticked.
  const insane = sanityMax > 0 && madness >= sanityMax;
  const quirk = insane ? INSANE_QUIRK_BY_ID[stage.previewCard.insaneQuirkId ?? ""] : undefined;
  return <div className="character-sheet-vital-page character-sheet-sanity-page">
    <div className="character-sheet-vital-summary">
      <HunterInsignia name="madness" />
      <small>Mind pressure{insane ? " · Insane" : ""}</small>
      <strong>{madness}<span> / <ExplainValue breakdown={breakdownFor(stage.previewCard, "sanityMax")}>{sanityMax} Max Sanity</ExplainValue></span></strong>
      <progress aria-label="Madness against Max Sanity" value={madness} max={sanityMax || 1} />
    </div>
    <div className="character-sheet-resource-grid character-sheet-vital-controls">
      <CharacterSheetResourceControl label="Madness" value={madness} min={0} note="Madness works like damage against your Max Sanity." disabled={model.readOnly} onChange={(value) => stage.stageChange({}, madnessPatch(stage.previewCard, value, sanityMax))} />
      <section className="sanity-effect">
        <h3>{insane ? "Insane" : "At maximum Madness"}</h3>
        <p>You become Insane when Madness reaches your Max Sanity. The condition ends when Madness drops below it.</p>
        <small><b>Cracked Perception</b> · While Insane, you have Advantage on Wisdom (Perception) and Intelligence (Eldritch Knowledge) checks to notice unnatural things, hidden entities, dream-architecture, impossible movement or occult distortions.</small>
      </section>
      {insane && <section className="sanity-effect" data-testid="character-sheet-insane-quirk">
        <SheetChoices label="Insane Quirk" value={stage.previewCard.insaneQuirkId ?? ""} disabled={model.readOnly}
          options={[
            { value: "", label: "Not rolled yet" },
            ...INSANE_QUIRKS.map(entry => ({
              value: entry.id, label: (entry.low === entry.high ? entry.low : entry.low + "–" + entry.high) + " · " + entry.name,
            })),
          ]}
          placeholder="Find by d100 roll or name"
          match={(option, search) => {
            const range = INSANE_QUIRK_BY_ID[option.value];
            if (!range || !/^\d+$/.test(search)) return option.label.toLowerCase().includes(search);
            return Number(search) >= range.low && Number(search) <= range.high;
          }}
          onChange={insaneQuirkId => stage.stageChange({}, { insaneQuirkId })} />
        {quirk ? <p>{quirk.text}</p> : !model.readOnly && <p>Roll a d100 and select the matching result.</p>}
      </section>}
    </div>
  </div>;
}
