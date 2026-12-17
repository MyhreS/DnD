// The coordinates of all effects are on the illustrator's sheet, before the
// frame is cropped. Work in floating point so a wick doesn't jump on zoom.
export type Brush = CanvasRenderingContext2D;
export const width = 985;
export const height = (width * 941) / 1672;
export const wave = Math.sin;

export function sequence(seed: number) {
  return () => (seed = (seed * 16807) % 2147483647) / 2147483647;
}

export function glow(c: Brush, x: number, y: number, rx: number, ry: number, rgb: string, opacity: number) {
  c.save();
  c.translate(x, y);
  c.scale(rx, ry);
  const g = c.createRadialGradient(0, 0, 0, 0, 0, 1);
  g.addColorStop(0, rgb + "ff");
  g.addColorStop(0.38, rgb + "64");
  g.addColorStop(1, rgb + "00");
  c.fillStyle = g;
  c.globalAlpha *= opacity;
  c.fillRect(-1, -1, 2, 2);
  c.restore();
}

// Bake a bank of cloudlets once. Layers of the same mist move at different
// speeds through the rocks. Do not animate or resample the paintings.
let vapor: HTMLCanvasElement | undefined;
function makeCloud() {
  const canvas = document.createElement("canvas");
  canvas.width = 600;
  canvas.height = 180;
  const c = canvas.getContext("2d");
  if (!c) return canvas;
  const random = sequence(798);
  for (let i = 0; i < 720; i++) {
    const u = random() * 2 - 1;
    const r = (5 + 56 * random() ** 3) * (1 - u * u);
    const x = 300 + u * 264;
    const y = 90 + (random() * 80 - 40) * (1 - u * u) + 14 * wave(4 * u);
    glow(c, x, y, r * 1.75, r * 0.94, "#b7cedf", 0.075);
  }
  return canvas;
}

export function mist(c: Brush, t: number, x: number, y: number, w: number, h: number, opacity: number) {
  vapor ??= makeCloud();
  c.save();
  for (let i = 0; i < 3; i++) {
    const life = (t * (0.029 + 0.006 * i) + (i + 1) * 0.37) % 1;
    c.globalAlpha = opacity * wave(Math.PI * life) ** 2;
    c.drawImage(
      vapor,
      x - w * (life * 0.58 + 0.2),
      y - h * (0.36 + 0.05 * i + 0.19 * life),
      w,
      h * (0.8 + i * 0.13),
    );
  }
  c.restore();
}

export function lightShaft(
  c: Brush,
  t: number,
  x: number,
  y: number,
  dx: number,
  dy: number,
  breadth: number,
) {
  c.save();
  c.translate(x, y);
  c.rotate(Math.atan2(dy, dx));
  const length = Math.hypot(dx, dy);
  c.globalCompositeOperation = "screen";
  const random = sequence(894);
  // Overlapping, feathered bands, broken up by the window tracery.
  for (let i = 0; i < 11; i++) {
    c.save();
    const a = (random() - 0.5) * breadth;
    c.translate(-5, a);
    c.rotate((a * 1.15) / length + 0.014 * wave(0.18 * t + i));
    const power = 0.009 + 0.021 * (1 + wave(0.59 * t + 1.7 * i));
    glow(c, length * 0.36, 0, length * 0.67, 2 + 0.15 * breadth * random(), "#cae6ff", power);
    c.restore();
  }
  c.fillStyle = "#ffefd3";
  for (let i = 0; i < 145; i++) {
    const age = (t * (0.049 + 0.08 * random()) + random()) % 1;
    const u = random();
    const phase = t * (0.35 + random()) + i * 9.3;
    const size = 0.21 + 0.73 * random() ** 4;
    const a = u * length + 9 * wave(phase) + 21 * age;
    const b = (random() - 0.5) * (1 + 1.2 * u) * breadth + 6 * wave(phase * 1.3);
    c.globalAlpha = (0.29 + 0.2 * wave(phase * 3)) * wave(age * Math.PI) ** 2;
    c.beginPath();
    c.arc(a, b, size, 0, Math.PI * 2);
    c.fill();
  }
  c.restore();
}

export function rainPools(c: Brush, t: number) {
  const random = sequence(268);
  c.save();
  c.strokeStyle = "#e6f2ff";
  c.lineWidth = 0.43;
  for (let i = 0; i < 100; i++) {
    const progress = (random() + t * (0.6 + random())) % 1;
    const d = random();
    const y = 331 + d * 222;
    const x = 171 + d * 85 + random() * (70 + d * 108);
    if (progress > 0.68) continue;
    c.globalAlpha = 0.58 * (1 - progress / 0.68) ** 2;
    const r = (0.75 + d) * (0.53 + progress * 7);
    c.beginPath();
    c.ellipse(x, y, r, r * 0.18, -0.027, 0, Math.PI * 2);
    if (progress < 0.24) {
      const h = 100 * progress * (0.24 - progress);
      c.moveTo(x - r, y - h);
      c.lineTo(x - r, y - h - 0.75);
      c.moveTo(x + 0.5 * r, y - 0.5 * h);
      c.lineTo(x + 0.5 * r, y - 0.5 * h - 0.75);
    }
    c.stroke();
  }
  c.restore();
}

// Soft strands from the censers rise into the shaft of light before
// dispersing. Follow the air at the time each curl left the censer.
export function incense(c: Brush, t: number, x: number, y: number, scale: number) {
  c.save();
  c.translate(x, y);
  c.scale(scale, scale);
  c.globalCompositeOperation = "screen";
  c.strokeStyle = "#bfc6d6";
  c.lineCap = "round";
  for (let i = 0; i < 4; i++) {
    const path = new Path2D();
    const phase = i * 0.33 + x * 0.178;
    path.moveTo(0, 0);
    for (let j = 1; j < 38; j++) {
      const u = j / 38;
      const age = t - 4.3 * u;
      const bend = wave(age * 1.22 + phase) + wave(0.67 * t - 6.4 * u) + 0.53 * wave(age * 3.54 + phase);
      path.lineTo(u * (21 + 12 * bend), -u * 77 + u * wave(phase + 16 * u + t * 2) * 4.2);
    }
    const g = c.createLinearGradient(0, 0, 0, -77);
    g.addColorStop(0, "#acb1bd00");
    g.addColorStop(0.19, "#e5dcd925");
    g.addColorStop(0.45, "#d9e2f41d");
    g.addColorStop(1, "#aac3ef00");
    c.strokeStyle = g;
    c.lineWidth = 0.64 + i * 1.17;
    c.globalAlpha = 0.51 - 0.084 * i;
    c.stroke(path);
  }
  c.restore();
}

export function goldLeaf(c: Brush, t: number) {
  // A narrow gleam follows the perspective of the illuminated manuscript.
  // Keep each glint intermittent and small enough to read as reflected light.
  const points = [
    [705, 341],
    [724, 322],
    [745, 305],
    [784, 348],
    [803, 359],
    [849, 337],
    [855, 374],
    [869, 321],
    [818, 306],
  ];
  c.save();
  c.globalCompositeOperation = "screen";
  for (const [x, y] of points) {
    const q = (t * 0.12 + x / 690 + y / 371) % 1;
    if (q > 0.11) continue;
    c.globalAlpha = wave((Math.PI * q) / 0.11) ** 2;
    glow(c, x, y, 14, 8, "#ffb74b", 0.32);
    glow(c, x, y, 1.4, 2.1, "#fff6b7", 0.94);
    glow(c, x, y, 5.6, 0.54, "#ffffff", 0.69);
  }
  c.restore();
}
