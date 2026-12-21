import { useEffect, useState } from "react";

/** Whether a scroll box has more content below its visible edge, so it can show
 * a fade there. Pass the element through `ref` (a callback ref). */
export function useScrollMore() {
  const [el, ref] = useState<HTMLElement | null>(null);
  const [more, setMore] = useState(false);

  useEffect(() => {
    if (!el) return;
    const check = () => setMore(el.scrollHeight - el.scrollTop - el.clientHeight > 2);
    check();
    el.addEventListener("scroll", check, { passive: true });
    const resize = new ResizeObserver(check);
    resize.observe(el);
    const mutate = new MutationObserver(check);
    mutate.observe(el, { childList: true, subtree: true, characterData: true });
    return () => {
      el.removeEventListener("scroll", check);
      resize.disconnect();
      mutate.disconnect();
    };
  }, [el]);

  return { ref, more };
}
