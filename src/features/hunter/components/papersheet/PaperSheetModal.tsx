import { useState } from "react";
import { createPortal } from "react-dom";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { useUrlState } from "@/hooks/common/useUrlState";
import type { HunterCard } from "@/types";
import { usePaperSheetAutosave } from "../../hooks/usePaperSheetAutosave";
import { usePaperSheetFocus } from "../../hooks/usePaperSheetFocus";
import { usePaperSheetOpen } from "../../hooks/usePaperSheetOpen";
import { useHunterDelete } from "../../hooks/useHunterDelete";
import { AppCharacterSheet } from "../appsheet/AppCharacterSheet";
import type { CharacterSheetPanel } from "../character-sheet/CharacterSheetHome";
import { CharacterDeleteDialog } from "./CharacterDeleteDialog";
import { HunterDeleteContext } from "./hunterDeleteContext";
import "../character-editor.css";

/** Shared full-screen editor for the app's canonical character sheet. */
export function PaperSheetModal({ card, onClose, onDelete, readOnly = false, create = false }: {
  card: HunterCard;
  onClose: () => void;
  /** Lets the owner delete this hunter from inside the editor. */
  onDelete?: (card: HunterCard) => Promise<boolean>;
  readOnly?: boolean;
  create?: boolean;
}) {
  const { data, setField, setFields, workingCard, saveMsg, flushChanges } = usePaperSheetAutosave(card, { readOnly, create });
  // The open section lives in the address (?panel=…) so a reload or app update
  // returns to it. A half-finished upgrade is not restorable, so while it is
  // open the address says Insight & Level, where the upgrade is resumed.
  const [panelParam, setPanelParam] = useUrlState("panel");
  const [upgradeOpen, setUpgradeOpen] = useState(false);
  const panel = (upgradeOpen ? "upgrade" : panelParam === "upgrade" ? "progress" : panelParam) as CharacterSheetPanel | null;
  const setPanel = (next: CharacterSheetPanel | null) => {
    setUpgradeOpen(next === "upgrade");
    setPanelParam(next === "upgrade" ? "progress" : next);
  };
  const close = () => {
    setPanelParam(null);
    onClose();
  };
  const [appEditPending, setAppEditPending] = useState(false);
  const [confirmingClose, setConfirmingClose] = useState(false);
  const [creationFinished, setCreationFinished] = useState(false);
  const creating = !readOnly
    && !creationFinished
    && (create || workingCard.sheetAutomation?.setupComplete === false);

  const deletion = useHunterDelete({ card: workingCard, flush: flushChanges, onDelete, onDeleted: close });
  const canDelete = deletion.available && !readOnly && !creating;

  const closeEditor = () => {
    if (appEditPending) {
      setConfirmingClose(true);
      return;
    }
    close();
  };
  const handleBack = () => {
    if (deletion.open) {
      deletion.cancel();
      return;
    }
    if (confirmingClose) {
      setConfirmingClose(false);
      return;
    }
    if (panel) {
      setPanel(null);
      return;
    }
    closeEditor();
  };

  usePaperSheetOpen();
  const backRef = usePaperSheetFocus(handleBack);

  return createPortal(
    <div className={`papersheet-modal character-editor-modal character-sheet-modal view-app${creating ? " creating-hunter" : ""}`} role="dialog" aria-modal="true" aria-label="Character sheet">
      <HunterDeleteContext value={canDelete ? deletion.request : null}>
      <AppCharacterSheet
        data={data}
        setField={setField}
        setFields={setFields}
        card={workingCard}
        readOnly={readOnly}
        onPendingEditChange={setAppEditPending}
        creating={creating}
        onCreationComplete={() => setCreationFinished(true)}
        onBack={handleBack}
        backRef={backRef}
        saveMsg={readOnly ? "" : saveMsg}
        panel={panel}
        onPanelChange={setPanel}
      />
      </HunterDeleteContext>
      {deletion.open && (
        <CharacterDeleteDialog
          characterName={deletion.name}
          deletePhrase={deletion.phrase}
          confirmation={deletion.confirmation}
          deleting={deletion.deleting}
          error={deletion.error}
          onConfirmationChange={deletion.setConfirmation}
          onCancel={deletion.cancel}
          onConfirm={(event) => void deletion.confirm(event)}
        />
      )}
      {confirmingClose && (
        <ConfirmDialog
          title="Discard changes?"
          description="These previewed character changes have not been applied. Closing now will leave the saved character unchanged."
          confirmLabel="Discard changes"
          onCancel={() => setConfirmingClose(false)}
          onConfirm={close}
        />
      )}
    </div>,
    document.body,
  );
}
