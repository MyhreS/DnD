// Chrome for the session screen (screen.html). It opens as a normal browser
// tab (never a popup), so the DM drags it to the TV and uses the browser's
// own fullscreen (the macOS green button). The DM desk fills #table from the
// opener; this file only shows a one-time hint and keeps the window findable.
import "./session-screen.css";
import { restoreBlackout } from "./blackout";
restoreBlackout(document);

const hint = document.getElementById("session-screen-hint") as HTMLElement;
const seenKey = "screen-hint-seen";

// One-time hint for the first launch on this browser. It goes at the first
// click or key, or after a while.
try {
  if (localStorage.getItem(seenKey) !== "1") {
    hint.hidden = false;
    localStorage.setItem(seenKey, "1");
    const retire = () => { hint.hidden = true; };
    for (const type of ["pointerdown", "keydown"]) document.addEventListener(type, retire, { once: true });
    window.setTimeout(retire, 20_000);
  }
} catch { /* storage blocked: skip the hint */ }

// A reloaded DM tab asks whether this window is still here. Answering
// through `opener` hands it this window, so it re-attaches instead of
// opening a second one. If another screen window opens, this one retires.
if (typeof BroadcastChannel !== "undefined") {
  const desk = new BroadcastChannel("cs-table-screen");
  const id = Math.random().toString(36).slice(2);
  // Opened from a frame inside the DM tab: keep the tab itself, which
  // outlives a reload (the frame does not).
  let deskTab: Window | null = null;
  try { deskTab = window.opener?.top ?? window.opener; } catch { /* no opener */ }
  desk.onmessage = event => {
    if (event.data === "ping") {
      try { (deskTab ?? window.opener)?.postMessage("cs-screen-here", location.origin); } catch { /* opener gone */ }
      desk.postMessage("here");
    } else if (typeof event.data === "object" && event.data?.opened && event.data.opened !== id) {
      window.close();
    }
  };
  desk.postMessage({ opened: id });
  // After a reload no desk fills this page until its DM tab notices. Keep
  // asking for a little while, in case the DM tab was itself still loading.
  const started = Date.now();
  const waiting = window.setInterval(() => {
    if (document.querySelector("style[data-desk]") || Date.now() - started > 30_000) window.clearInterval(waiting);
    else desk.postMessage("waiting");
  }, 1000);
}
