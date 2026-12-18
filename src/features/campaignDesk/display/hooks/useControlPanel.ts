import { useLayoutEffect, useRef, useState } from "react";
import type { CueChannel } from "../../types";

type Target = CueChannel | "battle";
const controls = {
  battle: ".desk-quick-battle",
  music: '.desk-playback[aria-label="Music"]',
  ambience: '.desk-playback[aria-label="Ambience"]',
  effect: '.desk-playback[aria-label="Sound effect"]',
};

export const sections = ["Display", "Handout", "Chat"] as const;
type Section = typeof sections[number];

// The desk is keyed by campaign. Only the two explicit buttons change the
// panel's visibility. Neither a new session nor closing the TV changes it.
export function useControlPanel(incoming?: string, battle?: string) {
  const [collapsed, setCollapsed] = useState(false);
  const [section, setSection] = useState<Section>("Display");
  const [read, setRead] = useState<string>();
  const [lastBattle, setLastBattle] = useState(battle);
  const [scroll, setScroll] = useState<{ to: Target }>();
  const restore = useRef<HTMLButtonElement>(null);
  const fold = useRef<HTMLButtonElement>(null);
  const body = useRef<HTMLDivElement>(null);
  const moveFocus = useRef(false);
  const chatVisible = !collapsed && section === "Chat";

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
    const offset = row ? row.getBoundingClientRect().bottom - dock.getBoundingClientRect().bottom + dock.scrollTop + 8 : 0;
    dock.scrollTo(0, Math.max(0, offset));
  }, [scroll]);

  function choose(next: Section, to: Target = "screen") {
    if (chatVisible) setRead(incoming);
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
    if (chatVisible) setRead(incoming);
    moveFocus.current = true;
    setCollapsed(!collapsed);
  }

  const unread = !chatVisible && !!incoming && incoming !== read;
  return { collapsed, section, chatVisible, unread, restore, fold, body, choose, toggle, reveal };
}
