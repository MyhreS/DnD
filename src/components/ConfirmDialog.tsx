import { useId, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { useModalDialog } from "@/hooks/common/useModalDialog";

export function ConfirmDialog({
  title,
  description,
  confirmLabel,
  cancelLabel = "Keep editing",
  onConfirm,
  onCancel,
  confirmDisabled,
  children,
}: {
  title: string;
  description: string;
  confirmLabel: string;
  cancelLabel?: string;
  onConfirm: () => void;
  onCancel: () => void;
  confirmDisabled?: boolean;
  /** Extra content between the description and the buttons (e.g. a type-to-confirm field). */
  children?: ReactNode;
}) {
  const dialogRef = useModalDialog(onCancel);
  const id = useId();
  const titleId = `${id}-title`;
  const descriptionId = `${id}-description`;

  return createPortal(
    <div
      className="confirm-dialog-backdrop"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onCancel();
      }}
    >
      <section
        ref={dialogRef}
        className="confirm-dialog"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={descriptionId}
        tabIndex={-1}
      >
        <p className="eyebrow">Please confirm</p>
        <h2 id={titleId}>{title}</h2>
        <p id={descriptionId} className="confirm-dialog-description">{description}</p>
        {children}
        <div className="confirm-dialog-actions">
          <button type="button" className="btn btn-ghost" data-dialog-initial-focus onClick={onCancel}>
            {cancelLabel}
          </button>
          <button data-haptic="warning" type="button" className="btn confirm-dialog-confirm" disabled={confirmDisabled} onClick={onConfirm}>
            {confirmLabel}
          </button>
        </div>
      </section>
    </div>,
    document.body,
  );
}
