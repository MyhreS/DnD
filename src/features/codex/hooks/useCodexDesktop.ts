import { useSyncExternalStore } from "react";

const desktop = window.matchMedia("(min-width: 980px)");

function subscribe(notify: () => void) {
  desktop.addEventListener("change", notify);
  return () => desktop.removeEventListener("change", notify);
}

export function useCodexDesktop() {
  return useSyncExternalStore(subscribe, () => desktop.matches);
}
