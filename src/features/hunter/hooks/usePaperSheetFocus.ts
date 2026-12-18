import { useEffect, useLayoutEffect, useRef } from "react";
import { containSheetTab, hasSheetDialog } from "./useOverlayFocus";

/** Dialog basics for the sheet overlay: focus lands on the Back button when
 * it opens (keyboard users aren't stranded on the hidden page behind it) and
 * Escape closes it. Returns the ref to put on the Back button. */
export function usePaperSheetFocus(onClose: () => void) {
  const backRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    // The editor mounts under the turning page. Hidden controls cannot
    // receive focus until the sheet is the visible page of the book.
    const book = backRef.current?.closest(".view-app") ? document.querySelector(".artwork-world") : null;
    const focus = () => {
      if (book && !book.matches('[data-room="sheet"]:not([data-moving])')) return;
      observer.disconnect();
      backRef.current?.focus({ preventScroll: true });
    };
    const observer = new MutationObserver(focus);
    if (book) observer.observe(book, { attributeFilter: ["data-moving", "data-room"] });
    focus();
    return () => observer.disconnect();
  }, []);

  useLayoutEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || hasSheetDialog() || document.querySelector(".artwork-world[data-moving], .character-sheet-page-stack")) return;
      const root = backRef.current?.closest<HTMLElement>(".character-sheet-modal");
      if (root) containSheetTab(root, e);
      if (e.key !== "Escape") return;
      // The roster dialog may reopen synchronously. Don't let the browser
      // apply this same Escape to the newly visible dialog too.
      e.preventDefault();
      onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  return backRef;
}
