import { useLayoutEffect, useRef, useState } from "react";
import { dress } from "./dress";

// Owned by the campaign, not the Controls panel. Never reuse a named player window.
export function usePrivateWindow() {
  const current = useRef<Window | null>(null);
  const [external, setExternal] = useState<HTMLElement | null>(null);
  const [blocked, setBlocked] = useState(false);
  function popOut() {
    if (current.current && !current.current.closed) {
      current.current.focus();
      return;
    }
    // No features string, like the Session screen: any feature makes a minimal
    // popup. A plain named tab can be dragged onto its own display.
    const win = window.open("", "cs-dm-screen");
    setBlocked(!win);
    if (!win) return;
    current.current = win;
    win.opener = null;
    // The name can find a tab an earlier page left behind: start it clean.
    win.document.head.replaceChildren();
    win.document.body.replaceChildren();
    dress(win.document);
    win.addEventListener("pagehide", () => {
      if (current.current !== win) return;
      current.current = null;
      setExternal(null);
    }, { once: true });
    setExternal(win.document.body);
  }
  useLayoutEffect(() => {
    function close() {
      const win = current.current;
      current.current = null;
      win?.close();
      setExternal(null);
    }
    window.addEventListener("pagehide", close);
    return () => {
      window.removeEventListener("pagehide", close);
      close();
    };
  }, []);
  return { external, popOut, blocked };
}
