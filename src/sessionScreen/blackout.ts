// Only the presentation window owns this flag. It contains no map or session data.
const flag = "cs-player-blackout";
export function setBlackout(doc: Document, active: boolean) {
  doc.documentElement.toggleAttribute("data-blackout", active);
  doc.body.inert = active;
  try {
    const storage = doc.defaultView?.sessionStorage;
    if (active) storage?.setItem(flag, "1");
    else storage?.removeItem(flag);
  } catch { /* Blocked storage still allows immediate concealment. */ }
}

export function restoreBlackout(doc: Document) {
  try {
    if (doc.defaultView?.sessionStorage.getItem(flag) === "1") setBlackout(doc, true);
  } catch { /* Storage disabled. */ }
}
