// Chrome for the table display window (screen.html). Browsers always show a
// URL bar on a normal or popup window, so fullscreen is how the TV gets a
// clean picture. The DM desk fills #table from the opener; this file only
// owns the fullscreen controls.
import "./screen.css";

type Webkit = { webkitFullscreenElement?: Element | null; webkitExitFullscreen?: () => void };
type WebkitRoot = { webkitRequestFullscreen?: (options?: FullscreenOptions) => void };
interface PlacedScreen { availLeft: number; availTop: number; availWidth: number; availHeight: number }
interface ScreenDetails { screens: PlacedScreen[]; currentScreen: PlacedScreen }
type Placement = Window & { getScreenDetails?: () => Promise<ScreenDetails> };

const doc = document as Document & Webkit;
const root = document.documentElement as HTMLElement & WebkitRoot;
const button = document.getElementById("screen-fullscreen") as HTMLButtonElement;
const other = document.getElementById("screen-other") as HTMLButtonElement;
const hint = document.getElementById("screen-hint") as HTMLElement;
const seenKey = "screen-hint-seen";

const current = () => doc.fullscreenElement ?? doc.webkitFullscreenElement ?? null;

function enter(options?: FullscreenOptions): Promise<void> {
  try {
    if (root.requestFullscreen) return root.requestFullscreen(options);
    if (root.webkitRequestFullscreen) return Promise.resolve(root.webkitRequestFullscreen(options));
  } catch (error) {
    return Promise.reject(error);
  }
  return Promise.reject(new Error("Fullscreen unavailable"));
}

function exit() {
  if (doc.exitFullscreen) void doc.exitFullscreen().catch(() => {});
  else doc.webkitExitFullscreen?.();
}

const toggle = () => { if (current()) exit(); else void enter().catch(() => {}); };

/** Chrome's Window Management API can put the screen on a second display. */
const canPlace = () => "getScreenDetails" in window
  && (screen as Screen & { isExtended?: boolean }).isExtended === true;

if (typeof root.requestFullscreen !== "function" && !root.webkitRequestFullscreen) button.hidden = true;
other.hidden = !canPlace();

// One-time hint for the first launch on this browser.
try {
  if (localStorage.getItem(seenKey) !== "1") {
    hint.hidden = false;
    localStorage.setItem(seenKey, "1");
  }
} catch { /* storage blocked: skip the hint */ }

// Auto-hide the controls (and cursor) after a few still seconds.
let timer = 0;
function wake() {
  document.body.classList.remove("screen-idle");
  clearTimeout(timer);
  timer = window.setTimeout(() => document.body.classList.add("screen-idle"), hint.hidden ? 3000 : 8000);
}
for (const type of ["mousemove", "pointerdown", "keydown", "touchstart"]) {
  document.addEventListener(type, wake, { passive: true });
}
wake();

function sync() {
  const full = !!current();
  button.textContent = full ? "Exit fullscreen" : "Fullscreen";
  if (full) hint.hidden = true;
  other.hidden = full || !canPlace();
  wake();
}
document.addEventListener("fullscreenchange", sync);
document.addEventListener("webkitfullscreenchange", sync);

button.addEventListener("click", toggle);
document.addEventListener("dblclick", event => {
  if (event.target instanceof Element && event.target.closest("button")) return;
  toggle();
});
document.addEventListener("keydown", event => {
  if (event.key !== "f" && event.key !== "F") return;
  if (event.metaKey || event.ctrlKey || event.altKey || event.repeat) return;
  event.preventDefault();
  toggle();
});

other.addEventListener("click", () => {
  const placement = window as Placement;
  void (async () => {
    try {
      const details = await placement.getScreenDetails!();
      const target = details.screens.find(s => s !== details.currentScreen) ?? details.currentScreen;
      try {
        window.moveTo(target.availLeft, target.availTop);
        window.resizeTo(target.availWidth, target.availHeight);
      } catch { /* the browser may refuse to move the window */ }
      await enter({ screen: target } as FullscreenOptions);
    } catch {
      // Permission denied or the click's activation was spent: use this display.
      await enter().catch(() => {});
    }
  })();
});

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
}
