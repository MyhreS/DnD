import type { AppSheetModel } from "../appsheet/appSheetShared";
import { sheetText } from "../appsheet/appSheetValues";
import { useCharacterAutomation } from "../papersheet/characterAutomationContext";
import { CharacterSheetSessionNotes } from "./CharacterSheetSessionNotes";
import { SheetSections } from "./SheetSections";

export function CharacterSheetNotes({ model, saveMsg = "", entry }: {
  model: AppSheetModel;
  saveMsg?: string;
  entry?: string;
}) {
  const { card } = useCharacterAutomation();
  const notes = sheetText(model.data, "pageNotes") || card.notes || "";
  const words = notes.trim() ? notes.trim().split(/\s+/).length : 0;
  const status = model.readOnly ? "Read only" : saveMsg === "…" ? "Saving…"
    : saveMsg === "Save failed" ? "Couldn’t save — check your connection" : "Saves automatically";

  return <div className="character-sheet-notes">
    <SheetSections label="Choose notes" initial={entry} sections={{
      Personal: <section className="character-sheet-notes-paper">
        <label htmlFor="character-sheet-personal-notes">Personal journal</label>
        <textarea
          id="character-sheet-personal-notes"
          data-testid="appsheet-notes"
          data-f="pageNotes"
          value={notes}
          readOnly={model.readOnly}
          placeholder={model.readOnly ? "No personal notes." : "Thoughts, clues and promises…"}
          onChange={event => model.setFields({ pageNotes: event.target.value }, { notes: event.target.value })}
        />
        <footer><span aria-live="polite">{status}</span><span>{words} word{words === 1 ? "" : "s"}</span></footer>
      </section>,
      Sessions: <CharacterSheetSessionNotes card={card} readOnly={model.readOnly} />,
    }} />
  </div>;
}
