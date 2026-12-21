import { useLayoutEffect, useRef } from "react";
import { hunterArt } from "@/world/hunterArt";
import { arrangeHunters, type Place } from "../lib/hall";
import { paint } from "../lib/painting";
import type { animateHall } from "../lib/hallScene";

export function usePortrait(look: string) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const art = hunterArt(look);
    if (ref.current && art) return paint(ref.current, art, "--portrait");
  }, [look]);
  return ref;
}

export function useHall(looks: string[]) {
  const group = useRef<HTMLDivElement>(null);
  const lineup = looks.join(",");
  useLayoutEffect(() => {
    const host = group.current;
    const screenWindow = host?.ownerDocument.defaultView;
    if (!host || !screenWindow || !lineup) return;
    const ids = lineup.split(",");
    const figures = Array.from(host.querySelectorAll<HTMLElement>(".hall-hunter"));
    const still = screenWindow.matchMedia("(prefers-reduced-motion: reduce)");
    let scene: ReturnType<typeof animateHall>;
    let places: Place[] = [];
    let mounted = true;

    function position() {
      if (!host || !host.clientWidth || !host.clientHeight) return;
      places = arrangeHunters(ids, host.clientWidth / host.clientHeight);
      // Share the same floor line and scale with the foreground mist.
      const { feet, height } = places[0];
      host.style.setProperty("--boot-line", 100 * feet + "%");
      host.style.setProperty("--figure-height", 100 * height + "%");
      places.forEach(({ x }, i) => { figures[i].style.left = 100 * x + "%"; });
      scene?.resize(places);
    }

    // Keep the illustrations visible while the rigs load. Big parties
    // use the same full-length illustrations to bound GPU/texture usage.
    function motion() {
      if (!host || ids.length > 6 || still.matches) {
        scene?.dispose();
        scene = undefined;
        return;
      }
      void import("../lib/hallScene").then(({ animateHall }) => {
        if (!mounted || !host || scene || still.matches) return;
        scene = animateHall(host, figures, ids);
        scene?.resize(places);
      }).catch(() => { /* The illustrated lineup also works without 3D. */ });
    }

    const resize = new screenWindow.ResizeObserver(position);
    resize.observe(host);
    position();
    still.addEventListener("change", motion);
    motion();
    return () => {
      mounted = false;
      host.style.removeProperty("--boot-line");
      host.style.removeProperty("--figure-height");
      resize.disconnect();
      still.removeEventListener("change", motion);
      scene?.dispose();
    };
  }, [lineup]);

  return group;
}
