import { useLayoutEffect, useRef } from "react";

/** The browser flows the handout into full-width columns using the actual
 * session screen font and viewport. Only the DM gets a page control. */
export function useHandoutPages(text: string, page: number, countPages: (pages: number) => void) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const leaf = ref.current;
    if (!leaf) return;
    const fit = () => {
      if (!leaf.clientWidth) return;
      const pages = Math.max(1, Math.round(leaf.scrollWidth / leaf.clientWidth));
      countPages(pages);
      leaf.scrollLeft = page * leaf.clientWidth;
    };
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(leaf);
    return () => observer.disconnect();
  }, [text, page, countPages]);
  return ref;
}
