import { useEffect, useRef } from "react";
import { type Brush, height, lightShaft, mist, width, incense, goldLeaf } from "./air";
import { behindGlass, highlands } from "./sky";
import { pilgrims } from "./pilgrims";
import { firelight } from "./firelight";
import type { Room } from "./page";

type Plate = Exclude<Room, "sheet">;

function illuminate(c: Brush, name: Plate, t: number) {
  c.clearRect(0, 0, width, height);
  if (name === "citadel") {
    pilgrims(c, t);
    highlands(c, t);
  } else if (name === "chapel") {
    lightShaft(c, t, 196, 98, 297, 242, 107);
    incense(c, t, 92, 284, 1.14);
    incense(c, t, 670, 278, 0.84);
    incense(c, t, 931, 270, 0.97);
    mist(c, t * 1.17, 319, 354, 446, 69, 0.21);
    mist(c, t + 1, 699, 376, 371, 59, 0.079);
  } else if (name === "council") {
    behindGlass(c, t);
    incense(c, t, 165, 369, 1.28);
    lightShaft(c, t, 637, 156, -53, 214, 177);
  } else {
    goldLeaf(c, t);
    incense(c, t, 620, 293, 0.93);
    incense(c, t, 212, 309, 0.75);
    lightShaft(c, t, 352, 85, 214, 249, 82);
    mist(c, t, 323, 381, 161, 28, 0.16);
  }
  firelight(c, name, t);
}

export function LivingPaint({ name }: { name: Plate }) {
  const surface = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = surface.current!;
    const c = canvas.getContext("2d");
    if (!c) return;
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    let frame = 0;
    let last = 0;
    const animate = (now: number) => {
      if (now - last >= 1000 / 30 - 0.5) {
        last = now;
        illuminate(c, name, now / 1000);
      }
      frame = requestAnimationFrame(animate);
    };
    const sync = () => {
      cancelAnimationFrame(frame);
      if (motion.matches || document.hidden) {
        canvas.width = canvas.height = 1;
        return;
      }
      const scale = Math.min(3, (canvas.clientWidth * devicePixelRatio) / width);
      canvas.width = Math.ceil(width * scale);
      canvas.height = Math.ceil(height * scale);
      c.setTransform(canvas.width / width, 0, 0, canvas.height / height, 0, 0);
      last = 0;
      animate(performance.now());
    };
    const resize = new ResizeObserver(sync);
    resize.observe(canvas);
    document.addEventListener("visibilitychange", sync);
    motion.addEventListener("change", sync);
    return () => {
      resize.disconnect();
      document.removeEventListener("visibilitychange", sync);
      motion.removeEventListener("change", sync);
      cancelAnimationFrame(frame);
    };
  }, [name]);
  return <canvas ref={surface} className="artwork-light" width="1" height="1" />;
}
