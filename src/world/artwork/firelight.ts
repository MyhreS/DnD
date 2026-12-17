import { type Brush, glow, sequence, wave } from "./air";
import type { Room } from "./page";

// Location at the *base* of each flame and its height. These coordinates
// also drive the light cast on the stone, books, map and puddles.
const wicks = {
  citadel: [
    [417, 265, 3],
    [525, 231, 3],
    [605, 218, 3],
    [667, 256, 6],
    [674, 256, 5],
    [708, 256, 7],
    [786, 288, 5],
    [871, 310, 5],
    [918, 353, 9],
    [951, 338, 12],
  ],
  chapel: [
    [66, 292, 8],
    [74, 287, 10],
    [84, 292, 7],
    [101, 294, 8],
    [135, 261, 6],
    [142, 263, 5],
    [663, 288, 6],
    [669, 289, 7],
    [746, 266, 9],
    [752, 266, 12],
    [761, 270, 11],
    [844, 255, 7],
    [851, 253, 12],
    [861, 255, 8],
    [923, 281, 7],
    [932, 275, 8],
    [944, 281, 7],
    [956, 277, 10],
    [965, 272, 8],
    [973, 279, 6],
  ],
  council: [
    [6, 270, 14],
    [22, 261, 13],
    [60, 366, 50],
    [117, 312, 33],
    [178, 372, 29],
    [216, 151, 13],
    [327, 252, 9],
    [342, 235, 9],
    [353, 252, 7],
    [402, 244, 11],
    [902, 260, 11],
    [916, 249, 9],
    [931, 228, 11],
    [944, 244, 11],
    [960, 260, 12],
  ],
  archive: [
    [154, 77, 9],
    [160, 74, 11],
    [181, 62, 10],
    [193, 83, 9],
    [205, 92, 11],
    [580, 310, 11],
    [594, 299, 12],
    [608, 291, 13],
    [619, 302, 11],
    [631, 315, 10],
    [645, 331, 10],
    [869, 239, 13],
    [892, 221, 18],
    [924, 185, 22],
    [945, 216, 13],
    [960, 227, 14],
    [975, 219, 15],
  ],
};

function flicker(t: number) {
  return 0.54 * wave(5.71 * t) + 0.32 * wave(13.6 * t) + 0.14 * wave(28.26 * t);
}

function flame(c: Brush, t: number, x: number, y: number, h: number, draught: number) {
  c.save();
  c.translate(x, y);
  const f = flicker(t);
  const lean = 0.15 * flicker(t * 0.94) + draught;
  c.scale(h, h * (0.98 + f * 0.19));
  const g = c.createLinearGradient(0, 0, 0, -1);
  g.addColorStop(0, "#ffa0228a");
  g.addColorStop(0.27, "#fffde0");
  g.addColorStop(0.52, "#fff6a9");
  g.addColorStop(1, "#ff6b03ae");
  c.fillStyle = g;
  c.beginPath();
  c.moveTo(0, 0);
  c.bezierCurveTo(-0.21, -0.1, -0.09, -0.57, lean, -1.14);
  c.bezierCurveTo(lean + 0.01, -0.83, 0.27, -0.13, 0, 0);
  c.fill();
  c.restore();
}

function hearth(c: Brush, t: number) {
  const f = flicker(0.8 * t);
  glow(c, 82, 267, 138, 99, "#fd700d", 0.24 + 0.09 * f);
  glow(c, 322, 379, 335, 88, "#f09c52", 0.13 + 0.09 * f);
  const random = sequence(261);
  for (let i = 0; i < 27; i++) {
    const p = (t * (0.64 + random()) + random()) % 1;
    const x = random() * 50 - 25;
    const y = (1 - Math.abs(x * 0.017)) * p;
    c.globalAlpha = wave(p * Math.PI) * 0.65;
    flame(c, t + i, 85 + x + wave(i + t * 3) * y * 5, 279 - y * 51, 26 - p * 20, 0.22 * wave(t * 6 + i));
  }
  c.fillStyle = "#ffde76";
  for (let i = 0; i < 36; i++) {
    const p = (t * (0.44 + random() * 0.73) + random()) % 1;
    const x = 82 + (random() - 0.5) * 62 + p * wave(i + 5 * t) * 7;
    c.globalAlpha = wave(p * Math.PI);
    c.fillRect(x, 285 - p * 88, 0.9, 1.6);
  }
  c.globalAlpha = 1;
}

function windows(c: Brush, t: number) {
  // A figure crosses one lit casement at a time.
  const windows = [
    [506, 203],
    [539, 190],
    [555, 187],
    [574, 177],
    [578, 174],
    [614, 157],
    [629, 149],
    [633, 146],
    [645, 138],
    [671, 131],
    [675, 127],
    [680, 132],
    [669, 181],
    [674, 181],
    [681, 177],
    [686, 178],
  ];
  for (const [x, y] of windows) {
    const p = (t * 0.13 + x * 0.13 + y * 0.59) % 1;
    const shade = Math.max(0, 1 - Math.abs(0.5 - p) * 13);
    glow(c, x, y, 6, 13, "#ffaf45", (0.16 + 0.09 * wave(t * 0.87 + x)) * (1 - shade));
    if (shade > 0) glow(c, x, y, 3, 10, "#100806", 0.79 * shade);
  }
}

export function firelight(c: Brush, name: Exclude<Room, "sheet">, t: number) {
  if (name === "citadel") windows(c, t);
  c.save();
  c.globalCompositeOperation = "screen";
  if (name === "council") hearth(c, t);
  if (name === "archive") {
    glow(c, 704, 360, 107, 54, "#ffb851", 0.19 + 0.08 * flicker(t * 0.42));
    glow(c, 858, 352, 60, 72, "#f4bc66", 0.09 + 0.06 * flicker(t * 0.48 + 8));
  }
  const wind = name === "citadel" ? -0.23 + 0.16 * wave(t * 3) : 0.048 * wave(1.12 * t);
  for (const [x, y, h] of wicks[name]) {
    const phase = t + x * 0.197;
    const f = flicker(phase);
    const radius = 10 + 1.26 * h;
    glow(c, x, y - h / 2, radius, radius * 1.19, "#ff860e", 0.28 + f * 0.16);
    glow(c, x, y - h * 0.47, h * 0.69, h * 0.86, "#ffb22b", 0.51 + f * 0.26);
    flame(c, phase, x, y, h, wind);
    if (name === "chapel" && (x > 580 || x === 84)) {
      glow(c, x, x === 84 ? 506 : 419, radius, 82, "#ffae60", 0.052 + 0.042 * f);
    }
  }
  c.restore();
}
