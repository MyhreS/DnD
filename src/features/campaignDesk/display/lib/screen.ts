export type Screen = "session" | "dm";
const key = "desk.controls.screen";

/** The last Controls screen chosen on this device. */
export function savedScreen(): Screen {
  try { return localStorage.getItem(key) === "dm" ? "dm" : "session"; } catch { return "session"; }
}

export function saveScreen(screen: Screen) {
  try { localStorage.setItem(key, screen); } catch { /* private mode: keep it for this page only */ }
}

/** Resize Controls with a view transition: the browser animates snapshots with
 *  transforms, so neither the chapter nor the board reflows on every frame. */
export function morph(update: () => void) {
  const root = document.documentElement;
  if (!document.startViewTransition || matchMedia("(prefers-reduced-motion: reduce)").matches) { update(); return; }
  root.dataset.deskMorph = "";
  const transition = document.startViewTransition(update);
  void transition.finished.finally(() => { delete root.dataset.deskMorph; });
}
