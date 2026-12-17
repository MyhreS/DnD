import type { ReactNode } from "react";
import { createPortal } from "react-dom";
import { usePaperSheetOpen } from "../../hooks/usePaperSheetOpen";

/** Escape the compact page's size containment without remounting its editor. */
export function CompactDetail({ children }: { children: ReactNode }) {
  usePaperSheetOpen();
  return createPortal(
    <div className="papersheet-modal character-editor-modal character-sheet-modal view-app compact-detail">
      <div className="character-app-sheet">{children}</div>
    </div>,
    document.body,
  );
}
