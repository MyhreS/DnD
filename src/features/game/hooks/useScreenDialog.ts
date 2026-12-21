import { useLayoutEffect, useRef } from "react";

/** The session screen's tile is a `<dialog>`: shown in place while small and
 * raised modal, into the top layer, while expanded. The top layer escapes the
 * panel (its backdrop blur would otherwise trap a fixed overlay in it), and
 * gives a backdrop, Escape and a focus trap. The same nodes stay mounted, so a
 * playing film or soundtrack carries on. Focus returns to where it was. */
export function useScreenDialog(expanded: boolean) {
  const dialog = useRef<HTMLDialogElement | null>(null);
  const before = useRef<HTMLElement | null>(null);
  useLayoutEffect(() => {
    const node = dialog.current;
    if (!node) return;
    if (expanded && !node.matches(":modal")) {
      before.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      if (node.open) node.close();
      node.showModal();
    } else if (!expanded && !node.open) {
      // Shown in place without the dialog's focusing steps: nothing moves focus.
      node.setAttribute("open", "");
    } else if (!expanded && node.matches(":modal")) {
      node.close();
      node.setAttribute("open", "");
      if (before.current?.isConnected) before.current.focus({ preventScroll: true });
      before.current = null;
    }
  }, [expanded]);
  return dialog;
}
