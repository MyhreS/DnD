import type { ReactNode } from "react";

function present(dialog: HTMLDialogElement | null) {
  if (!dialog) return;
  dialog.showModal();
  return () => dialog.close();
}

interface Props {
  titleId: string;
  descriptionId?: string;
  className?: string;
  busy: boolean;
  onClose: () => void;
  children: ReactNode;
}

/** A modal in the browser's top layer escapes the desk's filtered, scrolling panel. */
export function SessionDialog({ titleId, descriptionId, className = "", busy, onClose, children }: Props) {
  return (
    <dialog ref={present} className={`game-dialog-backdrop ${className}`} aria-modal="true"
      aria-labelledby={titleId} aria-describedby={descriptionId} aria-busy={busy}
      onCancel={event => {
        // Escape belongs to the top dialog, even inside Shop & loot.
        event.preventDefault();
        event.stopPropagation();
        if (!busy) onClose();
      }}
      onMouseDown={event => { if (!busy && event.target === event.currentTarget) onClose(); }}>
      {children}
    </dialog>
  );
}
