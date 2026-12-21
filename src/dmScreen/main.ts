// Chrome for the private DM screen (dm-screen.html). Like the Session screen it
// opens as a normal browser tab, so the DM can drag it to a display of their
// own. The DM desk fills #board from the opener; this file only shows a
// one-time hint and keeps the tab findable after the DM tab reloads.
import "./dm-screen.css";

const hint = document.getElementById("dm-screen-hint") as HTMLElement;
const seenKey = "dm-screen-hint-seen";

try {
  if (localStorage.getItem(seenKey) !== "1") {
    hint.hidden = false;
    localStorage.setItem(seenKey, "1");
    const retire = () => { hint.hidden = true; };
    for (const type of ["pointerdown", "keydown"]) document.addEventListener(type, retire, { once: true });
    window.setTimeout(retire, 20_000);
  }
} catch { /* storage blocked: skip the hint */ }

// A reloaded (or re-entered) desk asks whether this tab is still here. The
// answer goes through `opener`, which hands the desk this window again.
if (typeof BroadcastChannel !== "undefined") {
  const desk = new BroadcastChannel("cs-dm-screen");
  desk.onmessage = event => {
    if (event.data !== "ping") return;
    try { window.opener?.postMessage("cs-dm-screen-here", location.origin); } catch { /* opener gone */ }
  };
}

// The desk mirrors its tiles here, in memory only, so a reloaded DM tab can
// take them back. Nothing is written to storage: tiles can hold private notes.
(window as Window & { deskTiles?: Record<string, string> }).deskTiles = Object.create(null) as Record<string, string>;
