import { useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";

// At 1301px the chapter still has 912px, the usable width of the smallest
// desktop layout. Keep this breakpoint in step with panel.css.
const wide = "(min-width: 1301px)";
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
