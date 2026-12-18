import { useEffect, useRef, useState } from "react";

export function useTableBattlePanel() {
  const dock = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);

  // The pop-out owns a different document. Reveal the controls when the DM
  // moves the pointer and let them fade out of the audience's view at rest.
  useEffect(() => {
    const element = dock.current;
    if (!element) return;
    const doc = element.ownerDocument;
    let timer: number;
    const reveal = () => {
      if (!element.hasAttribute("data-awake")) element.dataset.awake = "";
      window.clearTimeout(timer);
      timer = window.setTimeout(() => { delete element.dataset.awake; }, 3500);
    };
    const dismiss = (event: PointerEvent) => {
      if (!element.contains(event.target as Node)) setOpen(false);
      reveal();
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || !element.querySelector("[aria-expanded=true]")) return;
      setOpen(false);
      trigger.current?.focus();
    };
    reveal();
    doc.addEventListener("pointermove", reveal);
    doc.addEventListener("pointerdown", dismiss);
    doc.addEventListener("keydown", escape);
    return () => {
      window.clearTimeout(timer);
      doc.removeEventListener("pointermove", reveal);
      doc.removeEventListener("pointerdown", dismiss);
      doc.removeEventListener("keydown", escape);
    };
  }, []);

  return { dock, trigger, open, setOpen };
}
