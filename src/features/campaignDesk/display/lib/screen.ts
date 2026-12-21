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
