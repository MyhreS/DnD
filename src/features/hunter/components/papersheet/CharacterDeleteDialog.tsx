import type { FormEvent } from "react";
import { createPortal } from "react-dom";
import { useModalDialog } from "@/hooks/common/useModalDialog";
import "../character-editor.css";

export function CharacterDeleteDialog({
  characterName,
  deletePhrase,
  confirmation,
  deleting,
  error,
  onConfirmationChange,
  onCancel,
  onConfirm,
}: {
  characterName: string;
  deletePhrase: string;
  confirmation: string;
  deleting: boolean;
  error: string;
  onConfirmationChange: (value: string) => void;
  onCancel: () => void;
  onConfirm: (event: FormEvent<HTMLFormElement>) => void;
}) {
  const dialogRef = useModalDialog(onCancel);
  const matches = confirmation.trim() === deletePhrase;
  const displayName = characterName || "this unnamed character";

  // The roster's backdrop filter would otherwise contain the fixed overlay.
  return createPortal(
    <div
      className="character-delete-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onCancel();
      }}
    >
      <section
        ref={dialogRef}
        tabIndex={-1}
        className="character-delete-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="character-delete-title"
        aria-describedby="character-delete-description"
      >
        <form onSubmit={onConfirm}>
          <h2 id="character-delete-title">Delete {characterName || "this hunter"}?</h2>
          <p id="character-delete-description">
            <strong>{displayName}</strong> will disappear from your hunter list. The GM can recover the character from the archive until it is cleared.
          </p>
          <label htmlFor="character-delete-confirmation">
            Type <strong>{deletePhrase}</strong> to confirm
          </label>
          <input
            data-dialog-initial-focus
            id="character-delete-confirmation"
            data-testid="character-delete-confirmation"
            value={confirmation}
            disabled={deleting}
            autoComplete="off"
            spellCheck={false}
            onChange={(event) => onConfirmationChange(event.target.value)}
          />
          {error && <p className="character-delete-error" role="alert">{error}</p>}
          <div className="character-delete-actions">
            <button type="button" className="character-delete-cancel" disabled={deleting} onClick={onCancel}>
              Cancel
            </button>
            <button data-haptic="error" type="submit" className="character-delete-confirm" disabled={!matches || deleting}>
              {deleting ? "Deleting…" : "Delete hunter"}
            </button>
          </div>
        </form>
      </section>
    </div>,
    document.body,
  );
}
