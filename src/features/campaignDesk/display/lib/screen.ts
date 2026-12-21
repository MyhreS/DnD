export type Screen = "session" | "dm";
const key = "desk.controls.screen";

/** The DM screen is off by default. It stays open across a reload of the same
 *  tab, but a new tab or a new visit starts on the Session screen controls. */
export function savedScreen(): Screen {
  try { return sessionStorage.getItem(key) === "dm" ? "dm" : "session"; } catch { return "session"; }
}

export function saveScreen(screen: Screen) {
  try { sessionStorage.setItem(key, screen); } catch { /* private mode: keep it for this page only */ }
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
