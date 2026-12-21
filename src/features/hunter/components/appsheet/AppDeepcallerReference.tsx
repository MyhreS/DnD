import { ALWAYS_PREPARED_ZEALOT_IDS, type DeepcallerReference } from "@/data/characterOptions";
import { deepcallerLists } from "../../lib/riteAttacks";
import type { ReactNode } from "react";
import { referenceEntry } from "./riteEntry";
import { useCharacterAutomation } from "../papersheet/characterAutomationContext";
import { SheetSections } from "../character-sheet/SheetSections";
import { SheetReader } from "../character-sheet/SheetReader";
import { ExplainValue } from "../character-sheet/CharacterSheetExplain";
import { breakdownFor } from "../../lib/calculationBreakdowns";

function numberOf(value: unknown): number {
  const parsed = Number.parseInt(String(value), 10);
  return Number.isFinite(parsed) ? parsed : 0;
}

export function AppDeepcallerReference({ swap }: { swap?: ReactNode }) {
  const { card, result, whisperLimit } = useCharacterAutomation();
  const { deepcaller, zealot, showRites, prepared, rites, revelations } = deepcallerLists(card);
  if (!deepcaller && whisperLimit === 0) return null;
  const strainLevel = String(result.fields.strainLevel ?? "—");
  const currentStrainLevel = numberOf(strainLevel);
  const entryFor = (entry: DeepcallerReference) =>
    referenceEntry({ entry, characterLevel: card.level, strainLevel: currentStrainLevel });
  const sections: Record<string, ReactNode> = {
    Prepared: prepared.length
      ? <SheetReader label="Prepared Whispers" entries={prepared.map(entryFor)} />
      : <p className="sheet-empty">No Whispers prepared.{swap && " Open Swap to choose them."}</p>,
  };
  if (showRites) sections.Rites = <SheetReader label="Rites" entries={rites.map(entryFor)} />;
  if (showRites && revelations.length > 0) {
    sections.Revelations = <SheetReader label="Forbidden Revelations" entries={revelations.map(({ entry, level }) =>
      referenceEntry({ entry, characterLevel: card.level, strainLevel: level, effectiveRiteLevel: level }))} />;
  }
  if (swap) sections.Swap = swap;
  return <div className="appsheet-rites">
    <p>{card.preparedWhispers?.length ?? 0} of {whisperLimit} Whispers chosen
      {zealot && " · " + ALWAYS_PREPARED_ZEALOT_IDS.length + " always prepared"}
      {showRites && <> · {rites.length} Rites at <ExplainValue breakdown={breakdownFor(card, "strainLevel")}>Strain {strainLevel}</ExplainValue></>}
      {showRites && revelations.length > 0 && " · One use per Revelation each Long Rest"}
    </p>
    <SheetSections label="Rites & Whispers" sections={sections} />
  </div>;
}
