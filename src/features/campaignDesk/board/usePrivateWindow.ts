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
    const win = window.open("", "_blank", "popup,width=1200,height=820,resizable=yes");
    setBlocked(!win);
    if (!win) return;
    current.current = win;
    win.opener = null;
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
