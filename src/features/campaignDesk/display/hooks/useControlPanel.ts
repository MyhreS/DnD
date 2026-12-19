import { useLayoutEffect, useRef, useState } from "react";
import type { CueChannel } from "../../types";

type Target = CueChannel | "battle";
const controls = {
  battle: ".desk-quick-battle",
  music: ".desk-mixer",
};

export const sections = ["Display", "Handout", "Players"] as const;
type Section = typeof sections[number];

// The desk is keyed by campaign. Only the two explicit buttons change the
// panel's visibility. Neither a new session nor closing the TV changes it.
export function useControlPanel(battle?: string) {
  const [collapsed, setCollapsed] = useState(false);
  const [section, setSection] = useState<Section>("Display");
  const [lastBattle, setLastBattle] = useState(battle);
  const [scroll, setScroll] = useState<{ to: Target }>();
  const restore = useRef<HTMLButtonElement>(null);
  const fold = useRef<HTMLButtonElement>(null);
  const body = useRef<HTMLDivElement>(null);
  const moveFocus = useRef(false);

  useLayoutEffect(() => {
    if (!moveFocus.current) return;
    moveFocus.current = false;
    (collapsed ? restore : fold).current?.focus({ preventScroll: true });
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

  function choose(next: Section, to: Target = "screen") {
    setSection(next);
    setScroll({ to });
  }

  function reveal(target: Target) {
    if (!collapsed) choose("Display", target);
  }

  if (lastBattle !== battle) {
    setLastBattle(battle);
    if (battle) reveal("battle");
  }

  function toggle() {
    moveFocus.current = true;
    setCollapsed(!collapsed);
  }

  return { collapsed, section, restore, fold, body, choose, toggle, reveal };
}
