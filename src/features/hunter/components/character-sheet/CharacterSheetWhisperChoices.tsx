import { ALWAYS_PREPARED_ZEALOT_IDS, DEEPCALLER_RITES, DEEPCALLER_WHISPERS, type DeepcallerReference } from "@/data/characterOptions";
import { referenceEntry } from "../appsheet/riteEntry";
import { ChoiceIntro } from "./CharacterSheetGuidedChoices";
import { SheetReader } from "./SheetReader";
import { useCharacterAutomation } from "../papersheet/characterAutomationContext";

/** The prepared-Whisper picker, shared by the Upgrade step and the Rites & Whispers page. */
export function CharacterSheetWhisperChoices({ intro }: { intro: string }) {
  const automation = useCharacterAutomation();
  const { card } = automation;
  const whispers = card.preparedWhispers ?? [];
  // Zealot Whispers — core-rulebook.txt [pages 76–77]. A level-3+ Zealot may
  // also prepare Level 1 Rites, and always has Eldritch Strike and Armor of
  // The Drowned Star prepared without them counting against the limit.
  const zealot = card.subclassId === "hunter-zealot" && card.level >= 3;
  const options: Array<{ entry: DeepcallerReference; zealotOption: boolean }> = [
    ...DEEPCALLER_WHISPERS.map((entry) => ({ entry, zealotOption: false })),
    ...(zealot ? DEEPCALLER_RITES.filter((rite) => rite.level === 1).map((entry) => ({ entry, zealotOption: true })) : []),
  ];
  const entries = options.map(({ entry, zealotOption }) => {
    const granted = zealot && ALWAYS_PREPARED_ZEALOT_IDS.includes(entry.id);
    const checked = granted || whispers.includes(entry.id);
    const rule = referenceEntry({ entry, characterLevel: card.level, strainLevel: 1, link: false });
    return {
      ...rule,
      summary: granted ? "Always prepared" : (zealotOption ? "Zealot · " : "") + entry.performing + " · " + entry.range,
      choice: {
        label: "Prepare " + entry.name,
        checked,
        disabled: automation.readOnly || granted || (!checked && whispers.length >= automation.whisperLimit),
        toggle: () => automation.toggleWhisper(entry.id),
      },
    };
  });
  return <div className="character-sheet-upgrade-choice-page whisper-selector">
    <ChoiceIntro text={intro} help="Select a name to read its effect. Tick the box beside it to prepare it."
      count={whispers.length + " / " + automation.whisperLimit + " prepared"}
      complete={whispers.length === automation.whisperLimit} />
    <SheetReader entries={entries} label="Whisper choices" />
  </div>;
}
