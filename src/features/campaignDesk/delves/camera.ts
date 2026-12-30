import { useEffect, useRef } from "react";
import type { Camera } from "./Chart";

export function focusZoom(
  cam: Camera,
  factor: number,
  x: number,
  y: number,
): Camera {
  const width = Math.min(600, Math.max(3, cam.width * factor));
  return {
    width,
    x: cam.x + x * (cam.width - width),
    y: cam.y + y * (cam.width - width),
  };
}

export function useZoom(cam: Camera, move?: (v: Camera) => void) {
  const stage = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const node = stage.current;
    if (!node || !move) return;
    function wheel(e: WheelEvent) {
      if (e.defaultPrevented || e.altKey || e.metaKey) return;
      const box = node!.getBoundingClientRect();
      if (box.width < 1) return;
      e.preventDefault();
      const delta =
        e.deltaY * (e.deltaMode === 1 ? 18 : e.deltaMode === 2 ? 180 : 1);
      move!(
        focusZoom(
          cam,
          Math.exp(Math.max(-0.65, Math.min(0.65, delta * 0.0019))),
          (e.clientX - box.left) / box.width - 0.5,
          (e.clientY - box.top) / box.width - 0.3,
        ),
      );
    }
    node.addEventListener("wheel", wheel, { passive: false });
    return () => node.removeEventListener("wheel", wheel);
  }, [cam, move]);
  return stage;
}
