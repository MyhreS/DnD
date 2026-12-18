import { useEffect, useRef, useState } from "react";
import { duration, stillMs } from "../actionClock";
import type { sceneRotation } from "../useHunterScene";

export function useFigureAction(rotation: typeof sceneRotation) {
  const [playing, setPlaying] = useState<number>();
  const [preview, setPreview] = useState<number>();
  const timeout = useRef(0);
  const frame = useRef(0);
  function cancel() {
    cancelAnimationFrame(frame.current);
    clearTimeout(timeout.current);
  }
  useEffect(() => cancel, []);
  function play(action: number) {
    cancel();
    rotation.setState(s => ({ cast: s.cast + 1, action }));
    setPlaying(action);
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    frame.current = requestAnimationFrame(() => {
      timeout.current = window.setTimeout(() => setPlaying(undefined), reduced ? stillMs : duration * 1000);
    });
  }
  return { playing, preview, setPreview, play };
}
