import { useSyncExternalStore } from "react";

const query = "(max-width: 979px)";

export function compactEquipment() {
  return window.matchMedia(query).matches;
}

function subscribe(onChange: () => void) {
  const media = window.matchMedia(query);
  media.addEventListener("change", onChange);
  return () => media.removeEventListener("change", onChange);
}

export function useCompactEquipment() {
  return useSyncExternalStore(subscribe, compactEquipment);
}
