import type { RefObject } from "react";

/** The in-frame back control: "‹ Back" in the display face, matching the
 * realm header's back link so every "up" reads the same. */
export function CharacterSheetBackButton({
  onClick,
  backRef,
  ariaLabel = "Back",
}: {
  onClick: () => void;
  backRef?: RefObject<HTMLButtonElement | null>;
  ariaLabel?: string;
}) {
  return <button type="button" className="character-sheet-back" ref={backRef} onClick={onClick} aria-label={ariaLabel}>
    <i className="back-chevron" aria-hidden="true">‹</i>
    <span>Back</span>
  </button>;
}
