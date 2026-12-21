import type { Tile } from "./Board";
import { withoutReferrer } from "../display/lib/window";

const route = "/dm-screen.html";
/** The tab's name lets a reloaded DM tab find the same DM screen again. */
const name = "cs-dm-screen";

/** Open the DM screen at its own route, as a normal tab: no features string,
 *  which would make a minimal popup that cannot go fullscreen on macOS. */
export function openDmScreen(): Window | null {
  try {
    const win = withoutReferrer(() => window.open(window.location.origin + route, name));
    return win && win !== window ? win : null;
  } catch {
    return null;
  }
}

/** Ask whether a DM screen tab opened by an earlier desk is still around. */
export function findDmScreen(): Promise<Window | null> {
  if (typeof BroadcastChannel === "undefined") return Promise.resolve(null);
  return new Promise(resolve => {
    const channel = new BroadcastChannel(name);
    const done = (found: Window | null) => {
      clearTimeout(timer);
      channel.close();
      window.removeEventListener("message", answer);
      resolve(found);
    };
    function answer(event: MessageEvent) {
      if (event.origin === window.location.origin && event.data === "cs-dm-screen-here" && event.source) {
        done(event.source as Window);
      }
    }
    window.addEventListener("message", answer);
    const timer = setTimeout(() => done(null), 400);
    channel.postMessage("ping");
  });
}

/** The board's mount once the page has loaded, else null (loading, closed or gone). */
export function hostOf(win: Window): HTMLElement | null {
  try {
    if (win.closed || win.location.pathname !== route || win.document.readyState !== "complete") return null;
    return win.document.getElementById("board");
  } catch {
    return null;
  }
}

/** The DM screen page keeps the board's tiles in its own memory (never in
 *  storage: they can hold private notes), so a reloaded DM tab gets them back. */
type Memory = { deskTiles?: Record<string, string> };

export function recall(win: Window, key: string): Tile[] | null {
  try {
    const raw = (win as Window & Memory).deskTiles?.[key];
    const tiles: unknown = raw ? JSON.parse(raw) : null;
    return Array.isArray(tiles) && tiles.length ? tiles as Tile[] : null;
  } catch {
    return null;
  }
}

export function remember(win: Window, key: string, tiles: Tile[]) {
  try {
    const memory = (win as Window & Memory).deskTiles;
    if (memory) memory[key] = JSON.stringify(tiles);
  } catch { /* the tab is closing */ }
}
