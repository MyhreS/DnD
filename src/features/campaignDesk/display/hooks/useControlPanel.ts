import { useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";

// Leave the workshop at least as much usable space as a 980px desktop.
// Smaller displays get a temporary drawer only when the DM asks for it.
const wide = "(min-width: 1440px)";
function subscribe(notify: () => void) {
  const query = window.matchMedia(wide);
  query.addEventListener("change", notify);
  return () => query.removeEventListener("change", notify);
}

export function useControlPanel(enabled: boolean) {
  const roomy = useSyncExternalStore(subscribe, () => window.matchMedia(wide).matches);
  const [collapsed, setCollapsed] = useState(false);
  const [drawer, setDrawer] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const docked = enabled && roomy && !collapsed;
  const overlay = enabled && !roomy && drawer;
  // A closed TV or a larger layout ends a temporary drawer. Opening a TV
  // again must not cover the current chapter without another click.
  if (drawer && !overlay) setDrawer(false);

  function close() {
    if (docked) {
      setCollapsed(true);
      trigger.current?.focus();
    }
    setDrawer(false);
  }

  function toggle() {
    if (roomy) setCollapsed(!collapsed);
    else setDrawer(true);
  }

  return { enabled, trigger, docked, overlay, toggle, close };
}

export function useDrawer() {
  const dialog = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => element?.close();
  }, []);
  return dialog;
}
