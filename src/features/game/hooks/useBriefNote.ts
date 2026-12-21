import { useEffect, useState } from "react";

/** A short message that clears itself after a few seconds. */
export function useBriefNote(duration = 3200) {
  const [note, setNote] = useState<{ text: string; at: number } | null>(null);
  useEffect(() => {
    if (!note) return;
    const timer = setTimeout(() => setNote(null), duration);
    return () => clearTimeout(timer);
  }, [note, duration]);
  return { note: note?.text ?? "", show: (text: string) => setNote({ text, at: Date.now() }) };
}
