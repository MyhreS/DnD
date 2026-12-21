import { useEffect, useState } from "react";

/** A short-lived "Added to DM screen" confirmation. Each add restarts the timer. */
export function useBoardNotice(ms = 4500) {
  const [added, setAdded] = useState<{ title: string; at: number } | null>(null);
  useEffect(() => {
    if (!added) return;
    const timer = setTimeout(() => setAdded(null), ms);
    return () => clearTimeout(timer);
  }, [added, ms]);
  return {
    title: added?.title,
    flash: (title: string) => setAdded({ title, at: Date.now() }),
    dismiss: () => setAdded(null),
  };
}
