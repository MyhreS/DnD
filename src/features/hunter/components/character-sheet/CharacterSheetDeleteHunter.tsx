import { useHunterDeleteRequest } from "../papersheet/hunterDeleteContext";

/** The editor's destructive action, kept at the foot of "Hunter & build". */
export function CharacterSheetDeleteHunter() {
  const requestDelete = useHunterDeleteRequest();
  if (!requestDelete) return null;
  return <section className="character-sheet-delete-hunter" aria-labelledby="character-sheet-delete-hunter-title">
    <div>
      <h4 id="character-sheet-delete-hunter-title">Delete hunter</h4>
      <p>Remove this hunter from your list. You will be asked to confirm.</p>
    </div>
    <button type="button" data-haptic="warning" onClick={requestDelete}>Delete hunter</button>
  </section>;
}
