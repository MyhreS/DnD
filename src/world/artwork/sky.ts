import { type Brush, wave, mist, rainPools, sequence, glow } from "./air";

// Wing tips trail the elbow. After a short burst of wingbeats the birds
// glide and bank on the updraft, with a slight delay between flock mates.
function rook(c: Brush, t: number, i: number) {
  const phase = t * (19 + i * 0.41) + 0.87 * i;
  const beat = Math.min(1, Math.max(0, 0.9 + 1.8 * wave(t * 2.6 + i * 0.6)));
  const elbow = 0.43 + 0.37 * beat * wave(phase);
  const wingtip = 0.14 + beat * wave(phase - 0.83) * 0.86;
  c.fillStyle = "#091320";
  c.beginPath();
  c.moveTo(-1.3, 0);
  c.lineTo(-0.8, -0.07);
  c.quadraticCurveTo(-0.2, -0.28, 0.9, 0.01);
  c.lineTo(1.36, -0.035);
  c.lineTo(1.3, 0.13);
  c.quadraticCurveTo(-0.5, 0.19, -1.3, 0);
  c.fill();
  for (const side of [-1, 1]) {
    c.save();
    c.scale(side * (side < 0 ? 0.68 : 1.13), 1);
    c.beginPath();
    c.moveTo(-0.15, 0.07);
    c.quadraticCurveTo(0.21, -elbow * 1.5, 0.59, -elbow);
    c.quadraticCurveTo(1, -elbow * 0.84, 1.37, -wingtip);
    c.quadraticCurveTo(0.92, -0.55 * wingtip - 0.17, 0.51, -elbow + 0.18);
    c.lineTo(0.07, 0.09);
    c.fill();
    c.restore();
  }
}

function flock(c: Brush, t: number, x: number, y: number, direction: number, scale: number) {
  for (let i = 0; i < 5; i++) {
    const progress = ((t + 32 - 0.69 * i) % 30) / 10;
    if (progress >= 1) continue;
    c.save();
    const a = Math.PI * progress;
    c.translate(
      x - direction * (progress - 0.5) * 263 + 9 * wave(1.5 * i),
      y + i * 4 + 9 * wave(t * 0.49 + i * 2.3) - 42 * wave(a) - 25 * progress,
    );
    c.rotate(0.16 * wave(t * 1.37 + i));
    const r = scale * (1 + 0.73 * wave(a)) * (1 - 0.085 * i);
    c.scale(direction * r, r);
    c.globalAlpha = 0.84 * Math.min(1, wave(a) * 3);
    rook(c, t, i);
    c.restore();
  }
}

export function highlands(c: Brush, t: number) {
  glow(c, 739, 39, 113, 80, "#fff8df", 0.12 + 0.1 * wave(t * 0.37));
  mist(c, t * 0.83, 889, 108, 362, 98, 0.16);
  mist(c, t + 8, 417, 165, 233, 54, 0.23);
  mist(c, t, 428, 339, 328, 113, 0.34);
  mist(c, t + 5, 719, 362, 364, 79, 0.31);
  mist(c, t + 12, 809, 465, 564, 214, 0.36);
  flock(c, t, 791, 178, 1, 1.95);
  flock(c, t + 15, 477, 146, -1, 1.43);
  rainPools(c, t);
}

// Keep rain, cloud banks and the far flock behind the individual mullions
// and the silhouettes of the chairs, including the gap under the banner.
export function behindGlass(c: Brush, t: number) {
  c.save();
  c.beginPath();
  for (const [left, right, y, base] of [
    [464, 497, 62, 249],
    [501, 532, 71, 259],
    [536, 564, 78, 279],
    [568, 592, 79, 275],
    [649, 678, 76, 241],
    [683, 718, 75, 239],
    [729, 758, 79, 262],
    [763, 795, 66, 279],
    [855, 874, 48, 274],
    [878, 900, 44, 230],
  ]) {
    c.rect(left, y, right - left, base - y);
  }
  c.clip();
  mist(c, t + 9, 625, 165, 511, 122, 0.43);
  flock(c, t + 0.3, 625, 161, -1, 1.82);
  const random = sequence(23);
  c.strokeStyle = "#e1e7f055";
  c.lineWidth = 0.46;
  c.beginPath();
  for (let i = 0; i < 225; i++) {
    const speed = 0.6 + random();
    const y = (random() * 300 + t * 329 * speed) % 300;
    const x = 429 + random() * 548 - y * 0.25;
    c.moveTo(x, y);
    c.lineTo(x - speed * 2, y + speed * 8);
  }
  c.stroke();
  c.restore();
}
