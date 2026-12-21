import { useEffect, useRef, useState, type Dispatch, type RefObject, type SetStateAction } from "react";
import type { Tile } from "./Board";
import { dress } from "./dress";
import { findDmScreen, hostOf, openDmScreen, recall, remember } from "./window";

interface Tab {
  key: string;
  current: RefObject<Window | null>;
  watch: RefObject<number>;
  kept: RefObject<Tile[]>;
  setTiles: Dispatch<SetStateAction<Tile[]>>;
  setExternal: Dispatch<SetStateAction<HTMLElement | null>>;
}

/** The DM screen tab (dm-screen.html). Owned by the campaign, not the Controls
 *  panel. Like the Session screen it is never closed from here: leaving the
 *  workshop, switching campaign or reloading only lets go, and the next desk
 *  finds the same tab again and fills it. The tiles live here too, mirrored
 *  into the tab's memory, so a reloaded desk gets its board back. */
export function usePrivateWindow(key: string) {
  const current = useRef<Window | null>(null);
  const watch = useRef(0);
  const kept = useRef<Tile[]>([]);
  const [external, setExternal] = useState<HTMLElement | null>(null);
  const [blocked, setBlocked] = useState(false);
  const [tiles, setTiles] = useState<Tile[]>([]);
  const tab: Tab = { key, current, watch, kept, setTiles, setExternal };

  function popOut() {
    const win = current.current;
    if (win && !win.closed) {
      win.focus();
      return;
    }
    const opened = openDmScreen();
    setBlocked(!opened);
    if (opened) follow(opened, tab);
  }

  useEffect(() => {
    let live = true;
    void findDmScreen().then(win => {
      if (live && win && !current.current) follow(win, { key, current, watch, kept, setTiles, setExternal });
    });
    // A DM tab going away leaves the board empty, so the page shows its note
    // instead of dead controls. bfcache keeps React alive: leave it then.
    function hide(event: PageTransitionEvent) {
      const win = current.current;
      if (!event.persisted && win) hostOf(win)?.replaceChildren();
    }
    // Let go of the tab (the latest poll included), never close it.
    function release() {
      window.clearInterval(watch.current);
      current.current = null;
    }
    window.addEventListener("pagehide", hide);
    return () => {
      live = false;
      window.removeEventListener("pagehide", hide);
      release();
    };
  }, [key]);
  return { external, popOut, blocked, tiles, keep: (next: Tile[]) => keep(tab, next) };
}

function keep({ key, current, kept, setTiles }: Tab, next: Tile[]) {
  kept.current = next;
  setTiles(next);
  const win = current.current;
  if (win) remember(win, key, next);
}

/** Follow the tab: fill each page it loads, notice when it closes. */
function follow(win: Window, tab: Tab) {
  const { key, current, watch, kept, setExternal } = tab;
  current.current = win;
  window.clearInterval(watch.current);
  let host: HTMLElement | null = null;
  let since = Date.now();
  watch.current = window.setInterval(() => {
    if (current.current !== win) return;
    const next = hostOf(win);
    if (next && next !== host) {
      host = next;
      dress(win.document);
      next.replaceChildren();
      const saved = recall(win, key);
      if (saved && !kept.current.length) keep(tab, saved);
      else remember(win, key, kept.current);
      setExternal(next);
    } else if (!next && host) {
      host = null;
      since = Date.now();
      setExternal(null);
    }
    if (!next && (win.closed || Date.now() - since > 15_000)) {
      window.clearInterval(watch.current);
      current.current = null;
    }
  }, 200);
}
