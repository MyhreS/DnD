import * as T from "three";
import { ease, envelope, release, type CastingHand } from "./gesture";
import type { Radiance } from "./radiance";

const flame = 0xff540a, gold = 0xffbe4d;
const p = new T.Vector3(), q = new T.Vector3(), fireball = new T.Vector3();
const origin = new T.Vector3(-128, 800, 266);

// Use a parameterised arc so the tail and the sparks follow exactly the
// same trajectory on a slow phone as they do on a high refresh display.
function flight(f: number, out: T.Vector3) {
  return out.set(origin.x + f * 385, origin.y + 132 * f - 244 * f * f, origin.z + 103 * f - 165 * f * f);
}

function blaze(fx: Radiance, hand: CastingHand, s: number, t: number, charge: number) {
  const scale = 1 + .25 * charge + .06 * Math.sin(9 * t + s);
  fx.glow(hand.palm, 123 * scale, flame, .51);
  for (let i = 0; i < 5; i++) {
    const tip = hand.tips[i];
    fx.glow(tip, 18, gold, .38);
    fx.thread(hand.palm, tip, 4, flame, .76, 1.2);
    p.copy(tip);
    p.y += scale * (22 + 9 * Math.sin(t * 6 + i));
    fx.flame(p, scale * 12, scale * 43, .52, i * 4 + s);
  }
  for (let i = -1; i <= 1; i++) {
    p.copy(hand.palm);
    p.x += i * 26;
    p.y += scale * (31 + i * 8);
    p.z += i * 19;
    fx.flame(p, 32 * scale, (75 + 19 * Math.sin(t * 4 + s + i)) * scale, .68, i + s);
  }
  for (let i = 0; i < 19; i++) {
    const seed = i * 2.4 + s;
    const u = (t * (.76 + .19 * Math.cos(seed)) + .47 * i) % 1;
    const angle = seed * 4.1 + u * 1.6;
    p.copy(hand.palm);
    p.x += Math.sin(angle) * (30 + u * 54);
    p.z += Math.cos(angle) * (30 + u * 54);
    p.y += (162 + Math.cos(seed) * 47) * scale * u;
    q.copy(p);
    q.y += 6 + u * 5;
    q.x += 3 * Math.sin(seed);
    fx.thread(p, q, 3.5, gold, (1 - u) * .92, .5);
  }
}

export function embers(fx: Radiance, right: CastingHand, left: CastingHand, t: number, age: number, charge: number) {
  blaze(fx, right, -1, t, charge);
  blaze(fx, left, 1, t, charge);
  const energy = envelope(age, .24, 1.05, 2.05, 2.5);
  if (!energy) return right.palm;
  const f = ease(age, release, 2.14);
  if (age <= release) {
    fireball.copy(right.palm);
    fireball.y += 65;
    fireball.lerp(origin, ease(age, 1.09, release));
  } else {
    flight(f, fireball);
    for (let i = 0; i < 22; i++) {
      const u = i / 22;
      flight(Math.max(0, f - u * .51), p);
      p.y += Math.sin(t * 17 + i) * u * 24;
      p.z += 16 * Math.cos(i * 1.6);
      fx.glow(p, 56 - u * 38, i % 2 ? flame : gold, (1-u) * energy * .26 * f);
      if (i % 3 === 0) fx.flame(p, 41 - 32*u, 58 - 43*u, (1-u) * energy * f, i);
    }
  }
  const r = (48 + 3 * Math.sin(t * 8)) * energy;
  fx.glow(fireball, r * 3.2, flame, .63);
  fx.glow(fireball, r * 1.4, gold, .93);
  fx.star(fireball, r * 1.8, 0xffdb71, .64);
  for (let i = 0; i < 8; i++) {
    const a = i * Math.PI / 4 + t * 4;
    p.copy(fireball);
    p.x += r * Math.cos(a) * .53;
    p.y += r * (.44 + .5 * Math.sin(a));
    p.z += r * Math.sin(a - t * 2) * .56;
    fx.flame(p, r * .85, r * 1.4, energy * .57, i + 1);
  }
  // Radial burst with gravity after the projectile breaks apart.
  const burst = ease(age, 2.03, 2.54);
  for (let i = 0; i < 44; i++) {
    const a = i * 2.4, speed = 57 + 76 * Math.abs(Math.cos(i * 21));
    p.copy(fireball);
    p.x += Math.sin(a) * (r * .66 + burst * speed);
    p.y += Math.cos(a) * (r * .66 + burst * speed) - 48 * burst * burst;
    p.z += Math.sin(a * 4 + t) * (r + burst * speed);
    fx.star(p, 3 + 6 * Math.sin(a) ** 2, i % 3 ? gold : flame, energy);
  }
  return fireball;
}
