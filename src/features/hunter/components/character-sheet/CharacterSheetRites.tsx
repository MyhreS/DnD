import { AppDeepcallerReference } from "../appsheet/AppDeepcallerReference";
import { useCharacterAutomation } from "../papersheet/characterAutomationContext";
import { AppPanel } from "../appsheet/appSheetShared";
import { CharacterSheetWhisperChoices } from "./CharacterSheetWhisperChoices";

export function CharacterSheetRites() {
  const { readOnly } = useCharacterAutomation();
  return <AppDeepcallerReference swap={!readOnly && <AppPanel title="Swap Whispers">
      <CharacterSheetWhisperChoices intro="Untick a prepared Whisper, then pick its replacement." />
    </AppPanel>} />;
}
