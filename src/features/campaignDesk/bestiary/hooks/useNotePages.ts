import { useLayoutEffect, useRef, useState } from "react";

/** The browser lays the text into equal-width columns on desktop. On phones
 * there is only a single column and the document follows the full text. */
export function useNotePages(note: string | null, tactics?: string) {
  const body = useRef<HTMLDivElement>(null);
  const [pages, setPages] = useState(1);
  const [index, setIndex] = useState(0);

  useLayoutEffect(() => {
    const element = body.current!;
    const measure = () => {
      if (!element.clientWidth) return;
      const count = Math.max(1, Math.round(element.scrollWidth / element.clientWidth));
      setPages(count);
      setIndex((page) => Math.min(page, count - 1));
    };
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    document.fonts.addEventListener("loadingdone", measure);
    measure();
    return () => {
      observer.disconnect();
      document.fonts.removeEventListener("loadingdone", measure);
    };
  }, [note, tactics]);

  return { body, pages, index, setIndex };
}
