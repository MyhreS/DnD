import { useLayoutEffect, useRef } from "react";

export function useFollowTable(change: unknown, latest = false) {
  const ref = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    const list = ref.current;
    if (!list) return;
    const follow = () => {
      if (latest) list.scrollTop = list.scrollHeight;
      else {
        const turn = list.querySelector<HTMLElement>("[aria-current]");
        if (turn) list.scrollTop = turn.offsetTop - Math.max(0, (list.clientHeight - turn.offsetHeight) / 2);
      }
    };
    follow();
    const observer = new ResizeObserver(follow);
    observer.observe(list);
    return () => observer.disconnect();
  }, [change, latest]);
  return ref;
}

/** The browser flows the handout into full-width columns using the actual
 * TV font and viewport. Only the DM gets a page control. */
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
