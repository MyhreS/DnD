import { useLayoutEffect, useRef } from "react";

// Keep the type legible. Only shorten descriptions if the full text overflows.
// The exact rule is always available locally, even in the most compact view.
export function useProfileFit() {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const box = ref.current;
    if (!box) return;
    function fit() {
      if (!box || !box.clientHeight) return;
      box.removeAttribute("data-fit");
      if (window.innerWidth < 980) return;
      for (const mode of ["tight", "short", "brief", "dense"]) {
        if (box.scrollWidth <= box.clientWidth + 2 && box.scrollHeight <= box.clientHeight + 2) break;
        box.dataset.fit = mode;
      }
    }
    let active = true;
    const monitor = new ResizeObserver(fit);
    monitor.observe(box);
    fit();
    void document.fonts.ready.then(() => { if (active) fit(); });
    return () => { active = false; monitor.disconnect(); };
  });
  return ref;
}
