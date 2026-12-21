import { useState } from "react";

export type SessionView = "notes" | "shop";

const viewKey = "cs-session-view";
const screenKey = "cs-session-screen";
const foldKey = "cs-session-collapsed";
const levelKey = "cs-screen-volume";

function read(key: string) {
  try { return window.localStorage.getItem(key); } catch { return null; }
}
function write(key: string, value: string) {
  try { window.localStorage.setItem(key, value); } catch { /* storage may be unavailable */ }
}

/** The player's session panel: which page it shows (notes or shop), whether
 * the session screen is on, whether the desktop panel is folded into its rail
 * and, on phones, whether the slide-up sheet is open. The page, the screen and
 * the fold are remembered on this device; the panel starts open, the screen
 * off and minimized. */
export function useSessionPanel() {
  const [view, setView] = useState<SessionView>(() => read(viewKey) === "shop" ? "shop" : "notes");
  const [screen, setScreen] = useState(() => read(screenKey) === "1");
  const [expanded, setExpanded] = useState(false);
  const [sheet, setSheet] = useState(false);
  const [collapsed, setCollapsed] = useState(() => read(foldKey) === "1");
  function fold(next: boolean) {
    setCollapsed(next);
    write(foldKey, next ? "1" : "0");
  }
  return {
    view, screen, expanded, sheet, collapsed,
    /** Rail press: opens the panel on that page. On phones, pressing the open page again closes the sheet. */
    show(next: SessionView) {
      setSheet(!(sheet && next === view));
      setView(next);
      write(viewKey, next);
      if (collapsed) fold(false);
    },
    toggleCollapsed: () => fold(!collapsed),
    closeSheet: () => setSheet(false),
    toggleScreen() {
      const next = !screen;
      setScreen(next);
      setExpanded(false);
      write(screenKey, next ? "1" : "0");
      if (next && collapsed) fold(false);
    },
    toggleExpanded: () => setExpanded(!expanded),
  };
}

export type SessionPanelState = ReturnType<typeof useSessionPanel>;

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
