import {
  ALWAYS_PREPARED_ZEALOT_IDS,
  DEEPCALLER_RITES,
  DEEPCALLER_WHISPERS,
  forbiddenRevelationLevel,
  forbiddenRevelationOptions,
  type DeepcallerReference,
} from "@/data/characterOptions";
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
  const { card, klass, result, state, whisperLimit } = useCharacterAutomation();
  const deepcaller = klass?.id === "deepcaller";
  // A Zealot "can no longer perform Rites of Level 2 or higher" ([page 75]):
  // their Level 1 Rites are prepared as Zealot Whispers instead.
  const showRites = deepcaller && !(card.subclassId === "hunter-zealot" && card.level >= 3);
  if (!deepcaller && whisperLimit === 0) return null;
  const strainLevel = String(result.fields.strainLevel ?? "—");
  const currentStrainLevel = numberOf(strainLevel);
  // A Zealot's prepared list may hold Level 1 Rites as well as Whispers, and
  // always includes the two Carved entries (core-rulebook.txt [pages 76–77]).
  const zealot = card.subclassId === "hunter-zealot" && card.level >= 3;
  const preparedIds = [
    ...(zealot ? ALWAYS_PREPARED_ZEALOT_IDS : []),
    ...(card.preparedWhispers ?? []).filter((id) => !zealot || !ALWAYS_PREPARED_ZEALOT_IDS.includes(id)),
  ];
  const prepared = preparedIds
    .map((id) => DEEPCALLER_WHISPERS.find((entry) => entry.id === id) ?? DEEPCALLER_RITES.find((entry) => entry.id === id))
    .filter((entry): entry is DeepcallerReference => entry != null);
  const rites = DEEPCALLER_RITES.filter((rite) => rite.level != null && rite.level <= currentStrainLevel);
  const revelations = Object.entries(state.levelChoices ?? {}).flatMap(([key, value]) => {
    const level = forbiddenRevelationLevel(key);
    if (level == null) return [];
    const entry = forbiddenRevelationOptions(level).find((rite) => rite.name === value);
    return entry ? [{ entry, level }] : [];
  });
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
