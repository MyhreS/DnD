import { point, type Plan } from "./model";
import { roomCells } from "./rooms";
export const effects = [
  "Mist",
  "Dust",
  "Embers",
  "Rain",
  "Snow",
  "Smoke",
  "Moving water",
  "Drips",
  "Glowing fungi",
  "Violet fungi",
  "Eldritch ripples",
] as const;
export type Effect = (typeof effects)[number];
export type Quality = "Off" | "Still" | "Low" | "Full";
type Frame = { x: number; y: number; width: number };
export function areas(
  p: Plan,
  cells: Map<string, number>,
  publicView: boolean,
  frame: Frame,
) {
  return (p.roomBook ?? []).flatMap((room) => {
    const effect = room.effect;
    if (!effect || !effects.includes(effect)) return [];
    const tiles = roomCells(p, room)
      .filter((k) => !publicView || (cells.get(k) ?? 0) > 0)
      .map(point)
      .filter(
        ({ x, y }) =>
          x + 1 > frame.x &&
          x < frame.x + frame.width &&
          y + 1 > frame.y &&
          y < frame.y + frame.width * 0.6,
      );
    return tiles.length
      ? [{ effect, tiles, strength: room.strength ?? 2 }]
      : [];
  });
}
function random(x: number, y: number) {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return n - Math.floor(n);
}
export function atmosphere(
  layer: HTMLCanvasElement,
  p: Plan,
  cells: Map<string, number>,
  publicView: boolean,
  frame: Frame,
  clips: Path2D[],
) {
  const quality = p.atmosphere ?? "Low";
  if (quality === "Off") return;
  const groups = areas(p, cells, publicView, frame);
  if (!groups.length) return;
  const ctx = layer.getContext("2d")!;
  const win = layer.ownerDocument.defaultView!;
  const motion = win.matchMedia("(prefers-reduced-motion: reduce)");
  const size = layer.width / frame.width;
  const budget = quality === "Full" ? 1800 : 600;
  const total = groups.reduce((n, g) => n + g.tiles.length, 0);
  const stride = Math.max(1, Math.ceil((total * 3) / budget));
  const zones = groups.map(({ effect, tiles, strength }) => {
    const path = new Path2D();
    for (const { x, y } of tiles) path.rect(x, y, 1, 1);
    const particles = [];
    for (let i = 0; i < tiles.length * 3; i += stride) {
      const { x, y } = tiles[Math.floor(i / 3)],
        k = i % 3;
      const u = random(x + k + 1, y + 7),
        v = random(x + 17, y - k);
      particles.push({
        x: x + u,
        y: y + v,
        seed: random(x - k, y + 31) * 6.28,
      });
    }
    return { effect, path, particles, strength };
  });
  let timer = 0;
  function paint() {
    win.clearTimeout(timer);
    ctx.clearRect(0, 0, layer.width, layer.height);
    const still = motion.matches || quality === "Still";
    const t = still ? 0 : (Date.now() / 1000) % 10000;
    ctx.save();
    ctx.setTransform(size, 0, 0, size, -frame.x * size, -frame.y * size);
    for (const clip of clips) ctx.clip(clip);
    for (const { effect, path, particles, strength } of zones) {
      ctx.save();
      ctx.clip(path);
      const alpha = strength * 0.24;
      for (const { x, y, seed: s } of particles) {
        const phase = t * (0.08 + s * 0.009) + s,
          wave = Math.sin(phase),
          progress = phase % 1;
        let u = x,
          v = y,
          r = 0.024,
          color = "#f1dfbb";
        ctx.globalAlpha = alpha * (0.62 + 0.34 * wave);
        if (effect === "Violet fungi") {
          if (random(Math.floor(x / 2), Math.floor(y / 2)) > 0.58 || s > 3.7)
            continue;
          // Anchored caps with a slow pulse. Cosmetic only, never a sight source.
          const halo = 0.38 + 0.06 * Math.sin(t * 0.9 + s);
          const glow = ctx.createRadialGradient(x, y, 0, x, y, halo);
          glow.addColorStop(0, "#e0a8ff");
          glow.addColorStop(0.42, "#aa52f0ad");
          glow.addColorStop(1, "#6826cf00");
          ctx.fillStyle = glow;
          ctx.fillRect(x - halo, y - halo, halo * 2, halo * 2);
          ctx.globalAlpha = Math.min(1, alpha * 1.55);
          for (let i = 0; i < 3; i++) {
            const angle = s + i * 2.4;
            const cx = x + Math.cos(angle) * 0.049 * i;
            const cy = y + Math.sin(angle) * 0.049 * i;
            const radius = 0.08 - i * 0.018;
            ctx.beginPath();
            ctx.ellipse(cx, cy, radius, radius * 0.78, angle, 0, Math.PI * 2);
            ctx.fillStyle = "#9c5ed2";
            ctx.fill();
            ctx.strokeStyle = "#e7caff";
            ctx.lineWidth = 0.014;
            ctx.stroke();
            ctx.beginPath();
            ctx.arc(
              cx - radius * 0.28,
              cy - radius * 0.27,
              radius * 0.25,
              0,
              Math.PI * 2,
            );
            ctx.fillStyle = "#fff3ff";
            ctx.fill();
          }
          continue;
        }
        if (
          effect === "Mist" ||
          effect === "Smoke" ||
          effect === "Glowing fungi"
        ) {
          const fungi = effect === "Glowing fungi",
            mist = effect === "Mist";
          u += fungi ? 0 : wave * 0.44;
          v += mist ? 0.12 * Math.cos(phase) : fungi ? 0 : -0.6 * wave;
          r = fungi ? 0.18 + 0.045 * Math.sin(t * 1.3 + s) : mist ? 1.12 : 0.65;
          const g = ctx.createRadialGradient(u, v, 0, u, v, r);
          g.addColorStop(
            0,
            fungi ? "#63ffceaf" : mist ? "#bfcfd62c" : "#14172199",
          );
          g.addColorStop(1, "transparent");
          ctx.fillStyle = g;
          ctx.fillRect(u - r, v - r, 2 * r, 2 * r);
          continue;
        }
        if (effect === "Rain" || effect === "Moving water") {
          const rain = effect === "Rain";
          const d = Math.sin(t * (rain ? 2.1 : 0.6) + s);
          ctx.strokeStyle = rain ? "#b7d9ef" : "#7eccc8";
          ctx.lineWidth = 0.015;
          ctx.beginPath();
          if (rain) {
            const fall = (t * 1.7 + s) % 1;
            ctx.globalAlpha = alpha * Math.sin(fall * Math.PI) * 0.72;
            ctx.moveTo(x - 0.17 * fall, y + fall - 0.5);
            ctx.lineTo(x - 0.17 * fall - 0.04, y + fall - 0.32);
          } else {
            ctx.moveTo(x + d * 0.15, y);
            ctx.quadraticCurveTo(
              x + 0.15 + d * 0.15,
              y + 0.08 * d,
              x + 0.35 + d * 0.15,
              y,
            );
          }
          ctx.stroke();
          continue;
        }
        if (effect === "Drips" || effect === "Eldritch ripples") {
          const deep = effect === "Eldritch ripples",
            f = (phase * (deep ? 0.7 : 2.6)) % 1;
          ctx.strokeStyle = deep ? "#c5a1f1" : "#afdcfa";
          ctx.globalAlpha = alpha * (1 - f) * 0.8;
          ctx.lineWidth = 0.018;
          ctx.beginPath();
          ctx.ellipse(
            x,
            y,
            0.02 + f * (deep ? 0.72 : 0.34),
            0.02 + f * (deep ? 0.72 : 0.2),
            s,
            0,
            Math.PI * 2,
          );
          ctx.stroke();
          continue;
        }
        if (effect === "Dust") {
          u += wave * 0.32;
          v += Math.cos(phase) * 0.23;
          r = 0.012 + s * 0.002;
        } else {
          const snow = effect === "Snow";
          color = snow ? "#e4eff7" : "#ff934e";
          r = snow ? 0.033 : 0.023;
          u += Math.sin(s + t) * 0.09;
          v += (snow ? 1 : -1) * (progress - 0.5) * 1.4;
          ctx.globalAlpha = alpha * Math.sin(progress * Math.PI);
        }
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(u, v, r, 0, 2 * Math.PI);
        ctx.fill();
      }
      ctx.restore();
    }
    ctx.restore();
    if (!still && layer.getClientRects().length && !layer.ownerDocument.hidden)
      timer = win.setTimeout(paint, quality === "Full" ? 50 : 100);
  }
  const observer = new win.IntersectionObserver((entries) => {
    if (entries[0]?.isIntersecting) paint();
    else win.clearTimeout(timer);
  });
  observer.observe(layer);
  motion.addEventListener("change", paint);
  layer.ownerDocument.addEventListener("visibilitychange", paint);
  paint();
  return () => {
    observer.disconnect();
    motion.removeEventListener("change", paint);
    layer.ownerDocument.removeEventListener("visibilitychange", paint);
    win.clearTimeout(timer);
    ctx.clearRect(0, 0, layer.width, layer.height);
  };
}
