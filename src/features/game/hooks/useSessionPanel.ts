import { useEffect, useEffectEvent, useState, type RefObject } from "react";

/** The panel's sections, top to bottom. */
export type SessionSection = "screen" | "battle" | "shop" | "notes" | "card" | "rules";

const screenKey = "cs-session-screen";
const foldKey = "cs-session-collapsed";
const levelKey = "cs-screen-volume";

function read(key: string) {
  try { return window.localStorage.getItem(key); } catch { return null; }
}
function write(key: string, value: string) {
  try { window.localStorage.setItem(key, value); } catch { /* storage may be unavailable */ }
}

/** The player's session panel, laid out as the DM's Controls: every section
 * stacked in one scrolling column. Tracks whether the session screen is on,
 * whether the desktop panel is folded into its rail and, on phones, which
 * section the slide-up sheet was opened on. The screen and the fold are
 * remembered on this device; the panel starts open, the screen off.
 * `body` is the panel's scrolling column, scrolled to a chosen section.
 * Outside a live session the screen, shop and notes are disabled: the panel
 * starts folded, its fold is not remembered and the screen stays off. */
export function useSessionPanel(body: RefObject<HTMLDivElement | null>, live: boolean) {
  const [screen, setScreen] = useState(() => read(screenKey) === "1");
  const [expanded, setExpanded] = useState(false);
  const [sheet, setSheet] = useState<SessionSection | null>(null);
  const [folded, setFolded] = useState(() => read(foldKey) === "1");
  const [idleOpen, setIdleOpen] = useState(false);
  const collapsed = live ? folded : !idleOpen;
  const [jump, setJump] = useState<{ to: SessionSection; smooth: boolean } | null>(null);
  useSectionJump(body, jump);
  // Escape slides the phone sheet down. The expanded screen is a modal
  // dialog: it takes Escape itself, before the sheet.
  useEscapeToClose(sheet ? () => setSheet(null) : null);
  function fold(next: boolean) {
    if (!live) return setIdleOpen(!next);
    setFolded(next);
    write(foldKey, next ? "1" : "0");
  }
  function turnScreen(next: boolean) {
    setScreen(next);
    setExpanded(false);
    write(screenKey, next ? "1" : "0");
  }
  return {
    screen, expanded, sheet, collapsed,
    /** A rail entry on desktop: unfolds the panel at that section. The
     * screen's entry also turns the screen on. */
    open(section: SessionSection) {
      if (section === "screen" && !screen && live) turnScreen(true);
      setJump({ to: section, smooth: !collapsed });
      if (collapsed) fold(false);
    },
    /** A bar entry on phones: slides the sheet up at that section, or down
     * again when it is already open there. */
    toggleSheet(section: SessionSection) {
      const next = sheet === section ? null : section;
      setSheet(next);
      if (next) setJump({ to: next, smooth: sheet !== null });
    },
    toggleCollapsed: () => fold(!collapsed),
    closeSheet: () => setSheet(null),
    toggleScreen: () => turnScreen(!screen),
    toggleExpanded: () => setExpanded(!expanded),
  };
}

export type SessionPanelState = ReturnType<typeof useSessionPanel>;

/** Escape closes the panel's overlay, unless a modal dialog above it takes the key. */
function useEscapeToClose(close: (() => void) | null) {
  const run = useEffectEvent(() => close?.());
  const active = close !== null;
  useEffect(() => {
    if (!active) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || event.defaultPrevented || document.querySelector("dialog:modal")) return;
      run();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [active]);
}

/** Scrolls the panel's column so the chosen section starts at its top. */
function useSectionJump(body: RefObject<HTMLDivElement | null>, jump: { to: SessionSection; smooth: boolean } | null) {
  useEffect(() => {
    const box = body.current;
    const target = jump && box?.querySelector<HTMLElement>(`[data-section="${jump.to}"]`);
    if (!box || !target) return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const top = box.scrollTop + target.getBoundingClientRect().top - box.getBoundingClientRect().top + 1;
    box.scrollTo({ top, behavior: jump.smooth && !still ? "smooth" : "auto" });
  }, [body, jump]);
}

/** A local volume on top of the DM's. Sound itself always starts off. */
export function useSessionScreenVolume() {
  const [level, setLevel] = useState(() => {
    const saved = Number(read(levelKey));
    return read(levelKey) !== null && Number.isFinite(saved) ? Math.min(1, Math.max(0, saved)) : 1;
  });
  return {
    level,
    setLevel: (next: number) => { setLevel(next); write(levelKey, String(next)); },
  };
}
