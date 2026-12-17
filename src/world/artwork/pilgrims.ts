import { type Brush, glow, wave } from "./air";

// Seen across the gorge, a pair of travellers bring a light home. Project
// their gait on the rising bridge deck. The far end is almost a third the
// apparent size of the near end, so steps compress as they approach the gate.
export function pilgrims(c: Brush, t: number) {
  for (let i = 0; i < 2; i++) {
    const age = (t + 34 - 2.03 * i) % 66;
    if (age > 57) continue;
    const progress = age / 57;
    const u = (1 - progress) / (1 + 1.62 * progress);
    const x = 686 + 318 * u;
    const y = 267 + 99 * u + 19 * u * u;
    const phase = age * 5.7;
    const size = 0.52 + 0.93 * u;
    const shade = Math.min(1, 20 * (1 - progress));
    c.save();
    c.globalAlpha = shade;
    c.translate(x, y);
    c.scale(size, size);
    glow(c, 0, 0, 8, 1.9, "#090a10", 0.73);
    c.rotate(0.31);
    for (const direction of [-1, 1]) {
      const stride = wave(phase) * direction;
      c.strokeStyle = "#161923";
      c.lineWidth = 1.35;
      c.beginPath();
      c.moveTo(0, -4);
      c.lineTo(stride * 1.87, -0.5 - Math.max(0, direction * Math.cos(phase)));
      c.stroke();
    }
    c.rotate(-0.31);
    c.translate(0, -0.36 * wave(phase * 2));
    c.fillStyle = "#10151b";
    c.beginPath();
    c.moveTo(-1.4, -1.4);
    c.quadraticCurveTo(-2.3, -8, -1.4, -11.7);
    c.quadraticCurveTo(-0.4, -13.6, 0.6, -11.3);
    c.lineTo(1.1, -9.4);
    c.quadraticCurveTo(2.3, -6, 3.5 + wave(phase * 1.8), -2.3);
    c.closePath();
    c.fill();
    if (i === 0) {
      const a = -4.4 + wave(phase) * 0.61;
      c.strokeStyle = "#302522";
      c.lineWidth = 0.81;
      c.beginPath();
      c.moveTo(-1, -7);
      c.lineTo(a, -9);
      c.lineTo(a - 0.6, -13);
      c.stroke();
      c.globalCompositeOperation = "screen";
      glow(c, a, -13, 12, 13, "#ff812a", 0.55 + 0.18 * wave(13 * t));
      glow(c, a, -13, 3, 3.9, "#ffb73d", 0.91);
      glow(c, a + 1, 0, 5, 1, "#f69639", 0.69);
      c.fillStyle = "#fff1b0";
      c.beginPath();
      c.moveTo(a - 1, -12);
      c.quadraticCurveTo(a - 1.3, -13, a - 1.4 + 0.47 * wave(12 * t), -16.3);
      c.quadraticCurveTo(a + 1, -13, a, -12);
      c.fill();
    }
    c.restore();
  }
}
