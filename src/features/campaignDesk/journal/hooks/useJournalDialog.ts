import { useEffect, useRef } from "react";

/** Let the browser trap focus, handle Escape and restore the opener. */
export function useJournalDialog() {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => element?.close();
  }, []);
  return dialog;
}
