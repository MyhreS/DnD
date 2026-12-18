import hallStyles from "../hall.css?inline";
import styles from "../table.css?inline";
import battleStyles from "../table-battle-controls.css?inline";

export interface TableWindow {
  host: HTMLElement;
  focus: () => void;
  available: () => boolean;
  close: () => void;
}

export function openWindow(
  source: HTMLIFrameElement | null,
  lost: () => void,
  retryPlayback: () => void,
): TableWindow | null {
  let tv: Window | null = null;
  try {
    if (!source?.contentWindow) return null;
    tv = window.open.call(source.contentWindow, "", "_blank", "popup,width=1280,height=720");
    if (!tv || tv === window || tv === source.contentWindow || tv.closed) return null;
    tv.opener = null;
    if (tv.opener !== null || tv.location.href !== "about:blank") {
      tv.close();
      return null;
    }
    const popup = tv;
    const doc = popup.document;
    doc.documentElement.lang = "en";
    doc.title = "Table display";
    const policy = doc.createElement("meta");
    policy.httpEquiv = "Content-Security-Policy";
    policy.content = "default-src 'none'; style-src 'unsafe-inline'; img-src blob:; media-src blob:; form-action 'none'; base-uri 'self'";
    const base = doc.createElement("base");
    base.href = window.location.origin + "/";
    const viewport = doc.createElement("meta");
    viewport.name = "viewport";
    viewport.content = "width=device-width, initial-scale=1";
    const referrer = doc.createElement("meta");
    referrer.name = "referrer";
    referrer.content = "no-referrer";
    const style = doc.createElement("style");
    style.textContent = styles + "\n" + battleStyles + "\n" + hallStyles;
    doc.head.append(policy, base, viewport, referrer, style);
    const host = doc.createElement("main");
    doc.body.append(host);

    const available = () => {
      try {
        return !popup.closed && popup.document === doc && host.isConnected;
      } catch {
        return false;
      }
    };

    // A gesture can unlock blocked audio. The browser owns window sizing.
    doc.addEventListener("click", retryPlayback);
    let dismissed = false;
    const dismiss = () => {
      dismissed = true;
      lost();
    };
    popup.addEventListener("pagehide", dismiss);
    // Some browsers skip pagehide when closing a popup from the tab strip.
    const poll = window.setInterval(() => { if (!available()) dismiss(); }, 750);
    return {
      host,
      available,
      focus: () => popup.focus(),
      close: () => {
        window.clearInterval(poll);
        doc.removeEventListener("click", retryPlayback);
        host.hidden = true;
        // Do not close a second time while the browser is unloading the TV.
        if (dismissed || !available()) return;
        popup.removeEventListener("pagehide", dismiss);
        popup.close();
      },
    };
  } catch {
    if (tv && tv !== window) tv.close();
    return null;
  }
}
