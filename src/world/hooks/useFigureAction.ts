import { useEffect, useRef, useState } from "react";
import { duration, stillMs } from "../actionClock";
import type { sceneRotation } from "../useHunterScene";

export function useFigureAction(rotation: typeof sceneRotation) {
  const [playing, setPlaying] = useState<number>();
  const [preview, setPreview] = useState<number>();
  const timeout = useRef(0);
  useEffect(() => () => clearTimeout(timeout.current), []);
  function play(action: number) {
    rotation.setState(s => ({ cast: s.cast + 1, action }));
    clearTimeout(timeout.current);
    setPlaying(action);
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    timeout.current = window.setTimeout(() => setPlaying(undefined), reduced ? stillMs : duration * 1000);
  }
  return { playing, preview, setPreview, play };
}
