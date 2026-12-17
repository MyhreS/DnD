// A reusable, hand-drawn endpaper. All markings live in paper coordinates,
// so the ink, gilding and fibres move together as the sheet curls.
import { paths } from "./seals";
import type { Room } from "./page";

type Pen = CanvasRenderingContext2D;
const tau = Math.PI * 2;
const ink = "#33201b";
const gold = "#eabe70";
const red = "#732c20";

function circle(pen: Pen, x: number, y: number, radius: number, color: string, weight = 1) {
  pen.strokeStyle = color;
  pen.lineWidth = weight;
  pen.beginPath();
  pen.arc(x, y, radius, 0, tau);
  pen.stroke();
}

function star(pen: Pen, x: number, y: number, radius: number, color: string) {
  pen.beginPath();
  for (let i = 0; i < 8; i++) {
    const theta = (i * tau) / 8;
    const r = i % 2 ? radius * 0.2 : radius;
    pen.lineTo(x + r * Math.cos(theta), y + r * Math.sin(theta));
  }
  pen.fillStyle = color;
  pen.fill();
}

function rose(p: Pen, x: number, y: number, r: number) {
  p.save();
  p.translate(x, y);
  p.scale(r / 300, r / 300);
  p.fillStyle = "#9e5c2c36";
  p.beginPath();
  p.arc(0, 0, 299, 0, tau);
  p.fill();
  circle(p, 0, 0, 300, ink, 4);
  circle(p, 0, 0, 296, gold, 3);
  circle(p, 0, 0, 277, red, 2);
  circle(p, 0, 0, 272, ink, 2);
  circle(p, 0, 0, 246, ink, 1.5);
  circle(p, 0, 0, 241, ink, 4);
  circle(p, 0, 0, 236, gold, 3);
  for (let i = 0; i < 144; i++) {
    p.rotate(tau / 144);
    p.fillStyle = ink;
    p.fillRect(-0.7, 278, 1.4, i % 6 ? 9 : 16);
    if (i % 6 === 0) star(p, 0, 259, 11, i % 12 ? ink : red);
  }
  for (let i = 0; i < 24; i++) {
    p.rotate(tau / 24);
    circle(p, 0, 125, 109, "#3d1d1982", 1.35);
    circle(p, 0, 125, 105, "#3d1d194c", 0.9);
  }
  // Curved tracery around the rose of the cathedral, under the compass.
  for (let i = 0; i < 12; i++) {
    p.rotate(tau / 12);
    p.beginPath();
    p.moveTo(0, 231);
    p.bezierCurveTo(65, 157, 34, 103, 0, 48);
    p.bezierCurveTo(-34, 103, -65, 157, 0, 231);
    p.closePath();
    p.strokeStyle = ink;
    p.lineWidth = 2.4;
    p.stroke();
    p.fillStyle = i % 3 === 2 ? "#4b241958" : "#1f323b69";
    p.fill();
    star(p, 0, 193, 14, gold);
  }
  for (let i = 0; i < 8; i++) {
    p.rotate(tau / 8);
    const top = i % 2 ? 268 : 168;
    for (const s of [-1, 1]) {
      p.beginPath();
      p.moveTo(0, top);
      p.lineTo(s * 33, 77);
      p.lineTo(0, 0);
      p.closePath();
      p.fillStyle = s > 0 ? gold : ink;
      p.strokeStyle = ink;
      p.lineWidth = 1.6;
      p.fill();
      p.stroke();
    }
  }
  p.fillStyle = red;
  p.beginPath();
  p.arc(0, 0, 90, 0, tau);
  p.fill();
  circle(p, 0, 0, 90, ink, 4);
  circle(p, 0, 0, 84, gold, 2.5);
  circle(p, 0, 0, 76, gold, 1.5);
  for (let i = 0; i < 24; i++) {
    p.rotate(tau / 24);
    p.fillStyle = gold;
    p.fillRect(-1, 77, 2, 6);
  }
  p.restore();
}

function stamp(p: Pen, x: number, y: number, r: number, room: Room) {
  const sign =
    room === "council"
      ? paths.dm
      : room === "chapel"
        ? paths.hunter
        : room === "archive"
          ? paths.codex
          : null;
  p.save();
  p.translate(x, y);
  p.scale(r / 300, r / 300);
  const enamel = p.createRadialGradient(-29, -41, 5, 4, 6, 91);
  enamel.addColorStop(0, room === "archive" ? "#435268" : room === "chapel" ? "#385345" : "#96311e");
  enamel.addColorStop(1, ink);
  p.fillStyle = enamel;
  p.beginPath();
  p.arc(0, 0, 74, 0, tau);
  p.fill();
  if (sign) {
    p.scale(3.8, 3.8);
    p.translate(-16, -16);
    p.strokeStyle = gold;
    p.lineWidth = 1.65;
    p.lineJoin = "round";
    p.lineCap = "round";
    p.shadowColor = "#160704";
    p.shadowBlur = 2;
    p.shadowOffsetY = 2;
    p.stroke(new Path2D(sign));
    p.restore();
    return;
  }
  // A gilded, eclipsed moon and its companion.
  p.fillStyle = gold;
  p.beginPath();
  p.arc(0, 0, 56, 0.21 * tau, 0.79 * tau);
  p.arc(23, 0, 55, 0.72 * tau, 0.28 * tau, true);
  p.fill();
  star(p, 21, 0, 35, gold);
  p.restore();
}

function grain(p: Pen, w: number, h: number, random: () => number) {
  const tile = document.createElement("canvas");
  const brush = tile.getContext("2d");
  if (!brush) return;
  for (const size of [24, 129, 520]) {
    tile.width = tile.height = size;
    const data = brush.createImageData(size, size);
    for (let i = 0; i < data.data.length; i += 4) {
      const t = random() - 0.5;
      data.data[i] = t > 0 ? 255 : 27;
      data.data[i + 1] = t > 0 ? 225 : 12;
      data.data[i + 2] = t > 0 ? 165 : 10;
      data.data[i + 3] = Math.abs(t) * 81;
    }
    brush.putImageData(data, 0, 0);
    p.drawImage(tile, 0, 0, w, h);
  }
  for (let i = 0; i < 4000; i++) {
    const x = random() * w,
      y = random() * h,
      r = 0.1 + random() ** 5 * 1.6;
    p.fillStyle = i % 2 ? "#fff5c12d" : "#26100537";
    p.fillRect(x, y, r * (1 + random() * 3), r);
  }
}

function bind(p: Pen, w: number, h: number) {
  for (const [padding, weight, color] of [
    [9, 3, ink],
    [13, 2, gold],
    [20, 1, ink],
    [28, 7, red],
    [28, 2, gold],
    [38, 2, ink],
    [43, 1, ink],
  ] as const) {
    p.lineWidth = weight;
    p.strokeStyle = color;
    p.strokeRect(padding, padding, w - 2 * padding, h - 2 * padding);
  }
  for (const x of [0, w]) {
    for (const y of [0, h]) {
      p.save();
      p.translate(x, y);
      p.scale(x ? -1 : 1, y ? -1 : 1);
      for (let i = 0; i < 2; i++) {
        p.fillStyle = ink;
        p.beginPath();
        p.moveTo(42, 42);
        p.lineTo(230, 42);
        p.bezierCurveTo(198, 54, 157, 42, 101, 79);
        p.bezierCurveTo(158, 48, 224, 84, 95, 85);
        p.lineTo(42, 134);
        p.fill();
        for (let k = 0; k < 6; k++) star(p, 62 + 22 * k, 51, 7 - k * 0.65, gold);
        p.transform(0, 1, 1, 0, 0, 0);
      }
      circle(p, 67, 67, 23, gold, 2);
      star(p, 67, 67, 18, gold);
      p.restore();
    }
  }
}

function endpaper(aspect: number) {
  const page = document.createElement("canvas");
  const width = (page.width = Math.round(Math.min(2700, Math.max(830, aspect * 1320))));
  const height = (page.height = Math.round(Math.min(4096, width / aspect)));
  const p = page.getContext("2d");
  if (!p) return;
  let seed = 3012;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const base = p.createLinearGradient(0, 0, width, height * 0.25);
  base.addColorStop(0, "#69371f");
  base.addColorStop(0.045, "#b9814c");
  base.addColorStop(0.24, "#cca774");
  base.addColorStop(0.68, "#be9053");
  base.addColorStop(1, "#89502c");
  p.fillStyle = base;
  p.fillRect(0, 0, width, height);
  const r = Math.min(width * 0.243, height * 0.313);
  const x = Math.max(r + 65, width * 0.25);
  const y = height * 0.5;
  p.save();
  p.translate(x, y);
  for (let i = 1; i < 17; i++)
    circle(p, 0, 0, r * (1.08 + 0.21 * i), i % 4 ? "#3c221a66" : red, i % 4 ? 0.9 : 1.7);
  for (let i = 0; i < 48; i++) {
    p.rotate(tau / 48);
    p.fillStyle = "#38181160";
    p.fillRect(0, 0, i % 3 ? 0.65 : 1.3, 3600);
    star(p, 0, r * 1.29, i % 3 ? 8 : 17, ink);
  }
  p.restore();
  for (let i = 0; i < 98; i++) {
    const a = random() * width,
      b = random() * height;
    star(p, a, b, 3 + random() * 7, ink);
    if (i % 4 === 0) circle(p, a, b, 13, red, 1.2);
  }
  rose(p, x, y, r);
  bind(p, width, height);
  grain(p, width, height, random);
  let stamped: Room | undefined;
  return {
    aspect,
    print(room: Room) {
      if (stamped !== room) stamp(p, x, y, r, room);
      stamped = room;
      return page;
    },
  };
}

// One reusable sheet per turn surface. When that element goes away its
// paper is collectable too. The inner book and full page can turn separately.
const bindings = new WeakMap<HTMLCanvasElement, ReturnType<typeof endpaper>>();
export function paperFor(canvas: HTMLCanvasElement, room: Room) {
  const aspect = canvas.clientWidth / canvas.clientHeight;
  if (!Number.isFinite(aspect) || !aspect) return;
  let paper = bindings.get(canvas);
  if (paper?.aspect !== aspect) {
    paper = endpaper(aspect);
    bindings.set(canvas, paper);
  }
  return paper?.print(room);
}
