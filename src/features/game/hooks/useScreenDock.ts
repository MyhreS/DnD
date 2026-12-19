import { useEffect, useState } from "react";

const openKey = "cs-see-screen";
const levelKey = "cs-screen-volume";
// Matches the panel's collapse transition, so its content fades out in place.
const closeMs = 320;

function read(key: string) {
  try { return window.localStorage.getItem(key); } catch { return null; }
}
function write(key: string, value: string) {
  try { window.localStorage.setItem(key, value); } catch { /* storage may be unavailable */ }
}

/** The player's shared-screen panel. Closed by default; the choice is remembered.
 * `mounted` stays true for one transition after closing so the panel can fade. */
export function useScreenDock() {
  const [open, setOpen] = useState(() => read(openKey) === "1");
  const [closing, setClosing] = useState(false);
  useEffect(() => {
    if (!closing) return;
    const timer = setTimeout(() => setClosing(false), closeMs);
    return () => clearTimeout(timer);
  }, [closing]);
  function toggle() {
    const next = !open;
    setOpen(next);
    setClosing(!next);
    write(openKey, next ? "1" : "0");
  }
  return { open, mounted: open || closing, toggle };
}

/** A local volume on top of the DM's. Sound itself always starts off. */
export function useScreenVolume() {
  const [level, setLevel] = useState(() => {
    const saved = Number(read(levelKey));
    return read(levelKey) !== null && Number.isFinite(saved) ? Math.min(1, Math.max(0, saved)) : 1;
  });
  return {
    level,
    setLevel: (next: number) => { setLevel(next); write(levelKey, String(next)); },
  };
}
