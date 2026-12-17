import { useLayoutEffect, useRef } from "react";

/** Open after React has placed the choices. A returning player should see
 * the saved selection even if it's far down a narrow phone gallery. */
export function useAppearanceDialog(open: boolean) {
  const dialog = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const node = dialog.current;
    if (!node || !open) return;
    node.showModal();
    const current = node.querySelector<HTMLButtonElement>('.look-choices [aria-pressed="true"]');
    current?.focus({ preventScroll: true });
    current?.scrollIntoView({ block: "nearest" });
  }, [open]);
  return dialog;
}
