import { paperFor } from "./illumination";
import type { Room } from "./page";

type Context = CanvasRenderingContext2D;
type Direction = "forward" | "backward";

const halfArc = Math.PI / 2;

function gradient(p: Context, a: number, b: number, stops: [number, string][]) {
  const g = p.createLinearGradient(a, 0, b, 0);
  for (const [pos, color] of stops) g.addColorStop(pos, color);
  p.fillStyle = g;
}

function foldedEdge(w: number, h: number, angle: number, x: number, r: number) {
  // Trace the perimeter of the verso after bending it around the fold.
  // Its top and bottom edges are curves when a corner is lifted.
  const c = Math.cos(angle),
    s = Math.sin(angle);
  const contour = new Path2D();
  let first = Infinity,
    last = -Infinity;
  const map = (u: number, v: number) => {
    const a = (u - x) / r;
    if (a < halfArc) return;
    const bent = a < Math.PI ? x + r * Math.sin(a) : x + Math.PI * r - (u - x);
    first = Math.min(first, v);
    last = Math.max(last, v);
    contour.lineTo(bent, v);
  };
  for (let i = 0; i < 100; i++) map((w * c * i) / 100, (-w * s * i) / 100);
  for (let i = 0; i < 100; i++) map(w * c + (h * s * i) / 100, -w * s + (h * c * i) / 100);
  for (let i = 100; i >= 0; i--) map((w * c * i) / 100 + h * s, (-w * s * i) / 100 + h * c);
  if (!(first < last)) return;
  contour.lineTo(x + r, last);
  contour.lineTo(x + r, first);
  contour.closePath();
  return contour;
}

function drawVerso(
  p: Context,
  page: HTMLCanvasElement,
  width: number,
  height: number,
  angle: number,
  x: number,
  r: number,
) {
  const span = width + height;
  const edge = x + r;
  const contour = foldedEdge(width, height, angle, x, r);
  if (!contour) return;

  p.save();
  p.shadowBlur = r * 0.35;
  p.shadowOffsetX = -0.08 * r;
  p.shadowColor = "#090403b3";
  p.fillStyle = "#764726";
  p.fill(contour);
  p.restore();

  p.save();
  p.clip(contour);
  // A cylinder projects a distance s measured along the sheet to
  // r*sin(s/r). Unroll each strip with the exact inverse projection.
  // The flat portion needs one draw irrespective of the viewport.
  function strip(from: number, to: number, src: number, srcEnd: number) {
    const k = (to - from) / (srcEnd - src);
    p.save();
    p.beginPath();
    p.rect(from - 0.55, -span, to - from + 1.1, 2 * span);
    p.clip();
    p.translate(from - k * src, 0);
    p.scale(k, 1);
    p.rotate(-angle);
    p.translate(width, 0);
    p.scale(-1, 1);
    p.drawImage(page, 0, 0, width, height);
    p.restore();
  }
  strip(x - span, x, x + Math.PI * r + span, x + Math.PI * r);
  const steps = 36;
  for (let i = 0; i < steps; i++) {
    const a = (halfArc * i) / steps,
      b = (halfArc * (i + 1)) / steps;
    strip(x + r * Math.sin(a), x + r * Math.sin(b), x + r * (Math.PI - a), x + r * (Math.PI - b));
  }
  gradient(p, x - r * 2, edge, [
    [0, "#2914094d"],
    [0.42, "#51280e10"],
    [0.68, "#ffd88726"],
    [0.83, "#ffeba249"],
    [0.9, "#d58c2600"],
    [0.99, "#301304aa"],
    [1, "#ffdb7e"],
  ]);
  p.fillRect(-span, -span, span * 2, span * 2);
  p.restore();
  p.strokeStyle = "#f9d680ad";
  p.lineWidth = 1.3;
  p.stroke(contour);
}

// Both full-resolution paintings stay attached under the leaf, so even
// a live hunter, moving mist and the altar lights remain in the scene.
export function bookTurn(
  canvas: HTMLCanvasElement,
  front: HTMLElement,
  direction: Direction,
  room: Room = "sheet",
) {
  const ctx = canvas.getContext("2d");
  const w = canvas.clientWidth,
    h = canvas.clientHeight;
  if (!ctx || !w || !h) return;
  const scale = Math.min(window.devicePixelRatio, 4096 / Math.max(w, h));
  const paper = paperFor(canvas, room);
  if (!paper) return;
  canvas.width = Math.floor(w * scale);
  canvas.height = Math.floor(h * scale);
  const forward = direction === "forward";
  return {
    draw(progress: number) {
      const eased = progress * progress * (3 - 2 * progress);
      const q = forward ? eased : 1 - eased;
      const angle = (0.17 * (1 - q) + 0.094 * Math.sin(q * Math.PI)) * Math.min(1, w / h);
      const c = Math.cos(angle),
        s = Math.sin(angle);
      const span = w + h;
      const edge = (w * c + h * s) * (1 - q);
      const r = Math.min(w * 0.108, h * 0.21) * (0.58 + 0.48 * Math.sin(q * Math.PI));
      const x = edge - r;
      const alpha = Math.min(1, progress * 15, (1 - progress) * 15);
      const top = edge / c,
        bottom = (edge - h * s) / c;
      const side = forward ? "0" : "100%";
      front.style.clipPath = `polygon(${side} 0, ${top}px 0, ${bottom}px 100%, ${side} 100%)`;
      ctx.setTransform(scale, 0, 0, scale, 0, 0);
      ctx.clearRect(0, 0, w, h);
      if (!alpha) return eased;
      ctx.rotate(angle);
      ctx.globalAlpha = alpha;
      // Shadow on the next page and the narrow, burnished fore-edge.
      gradient(ctx, edge, edge + r * 1.65, [
        [0, "#100805e6"],
        [0.22, "#15090691"],
        [1, "#12060800"],
      ]);
      ctx.fillRect(edge, -span, 2 * r, 2 * span);
      gradient(ctx, x - r * 0.7, edge, [
        [0, "#0000"],
        [0.54, "#381f0c57"],
        [0.94, "#ffd6985c"],
        [1, "#f8d282"],
      ]);
      ctx.fillRect(x - r * 0.7, -span, 1.7 * r, 2 * span);
      drawVerso(ctx, paper, w, h, angle, x, r);
      ctx.fillStyle = "#ffe3a493";
      ctx.fillRect(edge - 1, -span, 1.1, 2 * span);
      return eased;
    },
    dispose() {
      front.style.removeProperty("clip-path");
      canvas.width = canvas.height = 1;
    },
  };
}
