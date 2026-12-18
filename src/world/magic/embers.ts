import * as T from "three";
import { ease, envelope, release, type CastingHand } from "./gesture";
import type { Radiance } from "./radiance";
import { raptor } from "./raptor";

const flame = 0xff540a, gold = 0xffbe4d;
const p = new T.Vector3(), q = new T.Vector3(), fireball = new T.Vector3();
const origin = new T.Vector3(-128, 800, 266);

// Use a parameterised arc so the tail and the sparks follow exactly the
// same trajectory on a slow phone as they do on a high refresh display.
function flight(f: number, out: T.Vector3) {
  const dive = Math.sin(Math.PI*f);
  return out.set(origin.x + f * 385, origin.y - 108*f - 112*dive, origin.z + 44*dive - 114*f*f);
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
    fx.flame(p, scale * 12, scale * 43, .36, i * 4 + s);
  }
  for (let i = -1; i <= 1; i++) {
    p.copy(hand.palm);
    p.x += i * 26;
    p.y += scale * (31 + i * 8);
    p.z += i * 19;
    fx.flame(p, 32 * scale, (75 + 19 * Math.sin(t * 4 + s + i)) * scale, .51, i + s);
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

function throwFire(fx: Radiance, right: CastingHand, left: CastingHand, t: number, age: number, charge: number) {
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
  const r = (46 + 3 * Math.sin(t * 8)) * energy;
  fx.glow(fireball, r * 3.2, flame, .63);
  fx.glow(fireball, r * 1.4, gold, .61);
  fx.star(fireball, r * 1.8, 0xffdb71, .48);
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

export function embers(parent: T.Object3D) {
  const phoenix = raptor(parent, true);
  const { bird } = phoenix;
  return {
    cast(fx: Radiance, right: CastingHand, left: CastingHand, t: number, age: number, charge: number) {
      const centre = throwFire(fx, right, left, t, age, charge);
      const wings = envelope(age, 1.28, 1.58, 1.85, 2.2);
      const travel = ease(age, release, 2.14);
      const size = wings * (1.06-.44*travel);
      phoenix.fly(t, size, ease(age,1.32,1.6));
      if (!bird.visible) return centre;
      bird.position.copy(centre);
      bird.position.z += 43*size;
      bird.rotation.set(-.09 + .17*Math.sin(t*7.8), .24+.83*travel, .14-.37*travel);
      // The fire clings to the trailing edge. Follow the same downstroke
      // as the outer feathers, then shed the sparks into the wake.
      for (const s of [-1,1]) for (let i = 0; i < 12; i++) {
        const u = i/12;
        const beat = t*7.8 - .85*ease(u,.27,1);
        const phase = .43*Math.sin(beat);
        const x = 22 + u*177;
        p.set(s*x*Math.cos(phase), u*86+(x-19)*Math.sin(phase),-31+32*u*Math.cos(beat));
        p.multiplyScalar(size).applyQuaternion(bird.quaternion).add(bird.position);
        fx.flame(p,(22+13*u)*size,(46+27*u)*size,.59*wings,i*1.9+s);
        fx.glow(p,(41+38*u)*size,flame,.31*wings);
        q.copy(p);
        q.x -= (32+42*u)*size;
        q.y += (38 + 76*Math.sin(i*2.7+t*5))*size;
        fx.star(q,(6+5*u)*size,gold,wings);
      }
      return centre;
    },
    dispose: phoenix.dispose,
  };
}
