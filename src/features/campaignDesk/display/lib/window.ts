import hallStyles from "../hall.css?inline";
import styles from "../table.css?inline";
import battleStyles from "../table-battle.css?inline";

export interface SessionScreenWindow {
  host: HTMLElement;
  focus: () => void;
  available: () => boolean;
  close: () => void;
  /** Let go of the window without closing it (the DM tab is reloading). */
  detach: () => void;
}

interface Opening {
  focus: () => void;
  cancel: () => void;
}

interface Handlers {
  /** The screen page finished loading and the host is attached. */
  ready: (screenWindow: SessionScreenWindow) => void;
  /** The window never loaded (closed early or timed out). */
  failed: () => void;
  /** An open window was closed or navigated away. */
  lost: () => void;
  retryPlayback: () => void;
}

const route = "/screen.html";
/** The window's name lets a reloaded DM tab find the same session screen window again. */
const name = "cs-table-screen";
const channelName = "cs-table-screen";

/** A screen window left open by an earlier DM page: its handle when it
 * answered through `opener`, or "named" when only its name can find it. */
export type ExistingSessionScreen = Window | "named";

/** Ask whether a screen window is still open from an earlier DM page. */
export function findSessionScreen(): Promise<ExistingSessionScreen | null> {
  if (typeof BroadcastChannel === "undefined") return Promise.resolve(null);
  return new Promise(resolve => {
    const channel = new BroadcastChannel(channelName);
    let named = false;
    const done = (found: ExistingSessionScreen | null) => {
      clearTimeout(timer);
      channel.close();
      window.removeEventListener("message", answer);
      resolve(found);
    };
    // Same-origin answer from the screen page via window.opener.
    function answer(event: MessageEvent) {
      if (event.origin === window.location.origin && event.data === "cs-screen-here" && event.source) {
        done(event.source as Window);
      }
    }
    window.addEventListener("message", answer);
    const timer = setTimeout(() => done(named ? "named" : null), 400);
    channel.onmessage = event => { if (event.data === "here") named = true; };
    channel.postMessage("ping");
  });
}

/** Hear every screen page that finishes loading, including the DM's own
 * screen window coming back from a reload. */
export function watchSessionScreens(loaded: () => void): () => void {
  if (typeof BroadcastChannel === "undefined") return () => {};
  const channel = new BroadcastChannel(channelName);
  channel.onmessage = event => {
    if (event.data === "waiting" || (typeof event.data === "object" && event.data?.opened)) loaded();
  };
  return () => channel.close();
}

/** Open the session screen at its real route (never about:blank), so the
 * window shows the right URL and title from the first frame. The DM desk
 * still renders into it: the page is same-origin and fills in once loaded. */
export function openWindow(
  source: HTMLIFrameElement | null, title: string, handlers: Handlers, existing: ExistingSessionScreen | null = null,
): Opening | null {
  let screenWindow: Window | null = null;
  try {
    if (!source?.contentWindow) return null;
    const url = window.location.origin + route;
    const launcher = source.contentWindow;
    // An empty URL finds the named window without reloading it (and keeps
    // its fullscreen). A new one loads the screen route directly.
    // No features string: any feature (even a size) makes browsers open a
    // minimal popup whose macOS green button only zooms. Without one, every
    // browser opens a normal tab the DM drags to the TV, where native
    // fullscreen works. The name still finds it again after a DM reload.
    screenWindow = typeof existing === "object" && existing ? existing
      : existing ? window.open("", name)
      : withoutReferrer(() => window.open.call(launcher, url, name));
    if (!screenWindow || screenWindow === window || screenWindow === source.contentWindow || screenWindow.closed) return null;
    if (existing && screenWindow.location.pathname !== route) {
      // The old window is gone: never leave a blank one behind.
      screenWindow.close();
      return null;
    }
    // The screen keeps `opener` (it is our own same-origin page) so it can
    // hand its window back to the DM tab after a reload or an app update.
  } catch {
    if (screenWindow && screenWindow !== window) screenWindow.close();
    return null;
  }
  const popup = screenWindow;
  const started = Date.now();
  let done = false;
  const wait = window.setInterval(() => {
    if (done) return;
    try {
      if (popup.closed || Date.now() - started > 15_000) {
        finish();
        if (!popup.closed) popup.close();
        handlers.failed();
        return;
      }
      const doc = popup.document;
      const host = doc.getElementById("table");
      if (popup.location.pathname !== route || doc.readyState !== "complete" || !host) return;
      finish();
      handlers.ready(attach(popup, host, title, handlers));
    } catch {
      // Still on the initial document, or the page went away.
    }
  }, 25);
  function finish() {
    done = true;
    window.clearInterval(wait);
  }
  return {
    focus: () => popup.focus(),
    cancel: () => {
      finish();
      // A window from an earlier DM page stays for the next one to take over.
      if (!existing && !popup.closed) popup.close();
    },
  };
}

/** Browsers take a navigating window.open's referrer from the calling page,
 * so drop the DM route (campaign and session ids) for just this call. */
export function withoutReferrer<T>(open: () => T): T {
  const previous = document.querySelector<HTMLMetaElement>('meta[name="referrer"]')?.content || "strict-origin-when-cross-origin";
  const policy = document.createElement("meta");
  policy.name = "referrer";
  policy.content = "no-referrer";
  document.head.append(policy);
  try {
    return open();
  } finally {
    policy.content = previous;
    policy.remove();
  }
}

function attach(popup: Window, host: HTMLElement, title: string, { lost, retryPlayback }: Handlers): SessionScreenWindow {
  const doc = popup.document;
  doc.title = title ? title + " — Session screen" : "Session screen";
  // Drop whatever an earlier (reloaded) DM page left behind.
  for (const node of [...doc.querySelectorAll("[data-desk]"), ...doc.body.children]) {
    if (node !== host && !["session-screen-controls", "screen-controls"].includes(node.id) && node.tagName !== "SCRIPT") node.remove();
  }
  host.replaceChildren();
  host.removeAttribute("style");
  host.hidden = false;
  const style = doc.createElement("style");
  style.dataset.desk = "";
  style.textContent = styles + "\n" + battleStyles + "\n" + hallStyles;
  doc.head.append(style);

  const available = () => {
    try {
      return !popup.closed && popup.document === doc && host.isConnected;
    } catch {
      return false;
    }
  };

  // A gesture can unlock blocked audio. The browser owns window sizing.
  // The browser remembers it for the window's lifetime, so later cues play
  // with sound.
  doc.addEventListener("click", retryPlayback);
  doc.addEventListener("keydown", retryPlayback);
  let dismissed = false;
  const dismiss = () => {
    dismissed = true;
    lost();
  };
  popup.addEventListener("pagehide", dismiss);
  // Some browsers skip pagehide when closing a popup from the tab strip.
  const poll = window.setInterval(() => { if (!available()) dismiss(); }, 750);
  const release = () => {
    window.clearInterval(poll);
    doc.removeEventListener("click", retryPlayback);
    doc.removeEventListener("keydown", retryPlayback);
    host.hidden = true;
  };
  return {
    host,
    available,
    focus: () => popup.focus(),
    detach: () => {
      release();
      popup.removeEventListener("pagehide", dismiss);
    },
    close: () => {
      release();
      // Do not close a second time while the browser is unloading the session screen.
      if (dismissed || !available()) return;
      popup.removeEventListener("pagehide", dismiss);
      popup.close();
    },
  };
}
