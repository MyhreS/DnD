import { useLayoutEffect, useRef, useState } from "react";
import type { CueChannel } from "../../types";
import { savedScreen, saveScreen, type Screen } from "../lib/screen";

type Target = CueChannel | "battle";
const controls = {
  battle: ".desk-quick-battle",
  music: ".desk-mixer:not(.desk-video)",
};

export const sections = ["Session screen", "Handout", "Shop", "Players"] as const;
export type Section = typeof sections[number];

// The desk is keyed by campaign. Only the two explicit buttons change the
// panel's visibility. Neither a new session nor closing the session screen changes it.
export function useControlPanel(battle?: string) {
  const [collapsed, setCollapsed] = useState(false);
  const [section, setSection] = useState<Section>("Session screen");
  // Session screen (the table controls) or the DM's private board. Kept per device.
  const [screen, setScreen] = useState<Screen>(savedScreen);
  const [lastBattle, setLastBattle] = useState(battle);
  const [scroll, setScroll] = useState<{ to: Target }>();
  const restore = useRef<HTMLButtonElement>(null);
  const rail = useRef<HTMLButtonElement>(null);
  const fold = useRef<HTMLButtonElement>(null);
  const body = useRef<HTMLDivElement>(null);
  const moveFocus = useRef(false);

  useLayoutEffect(() => {
    if (!moveFocus.current) return;
    moveFocus.current = false;
    // Desktop restores from the rail, narrow layouts from the header button.
    const target = collapsed ? [rail.current, restore.current].find(el => el?.checkVisibility?.() ?? !!el?.offsetParent) : fold.current;
    target?.focus({ preventScroll: true });
  }, [collapsed]);

  // Only scroll the dock. A phone may have room for a single track.
  useLayoutEffect(() => {
    const dock = body.current;
    if (!dock || !scroll) return;
    const row = scroll.to !== "screen" && dock.querySelector(controls[scroll.to]);
    const offset = row ? row.getBoundingClientRect().top - dock.getBoundingClientRect().top + dock.scrollTop
      - Math.max(0, dock.clientHeight - row.getBoundingClientRect().height - 8) : 0;
    dock.scrollTo(0, Math.max(0, offset));
  }, [scroll]);

  function show(next: Screen) {
    if (next === screen) return;
    // Instant: switching between the Session and DM screen pages never animates.
    saveScreen(next);
    setScreen(next);
  }

  function choose(next: Section, to: Target = "screen") {
    if (screen !== "session") { saveScreen("session"); setScreen("session"); }
    setSection(next);
    setScroll({ to });
  }

  // Cues follow the table, but never pull the DM off their private board.
  function reveal(target: Target) {
    if (!collapsed && screen === "session") choose("Session screen", target);
  }

  if (lastBattle !== battle) {
    setLastBattle(battle);
    if (battle) reveal("battle");
  }

  function toggle() {
    moveFocus.current = true;
    setCollapsed(!collapsed);
  }

  // A rail icon opens the panel straight on its section.
  function expand(next: Section) {
    choose(next);
    moveFocus.current = true;
    setCollapsed(false);
  }

  // "Add to DM screen" and the rail open the board, expanding Controls if needed.
  function openBoard() {
    if (collapsed) {
      saveScreen("dm");
      setScreen("dm");
      moveFocus.current = true;
      setCollapsed(false);
    } else show("dm");
  }

  return { collapsed, section, screen, show, openBoard, restore, rail, fold, body, choose, toggle, expand, reveal };
}
