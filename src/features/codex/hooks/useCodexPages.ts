import { useLayoutEffect, useRef, useState } from "react";
import type { CodexEntry } from "@/data/codex";
import { paginate, type ReadingPage } from "../lib/paginate";

export function useCodexPages(entry: CodexEntry) {
  const leaf = useRef<HTMLDivElement>(null);
  const [layout, setLayout] = useState<{ entry: CodexEntry; pages: ReadingPage[] }>();

  useLayoutEffect(() => {
    const element = leaf.current!;
    const measure = () => {
      if (element.clientHeight && element.clientWidth) setLayout({ entry, pages: paginate(element, entry) });
    };
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    document.fonts.addEventListener("loadingdone", measure);
    return () => {
      observer.disconnect();
      document.fonts.removeEventListener("loadingdone", measure);
    };
  }, [entry]);

  return { leaf, pages: layout?.entry === entry ? layout.pages : [] };
}
