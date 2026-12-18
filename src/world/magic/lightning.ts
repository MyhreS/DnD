import * as T from "three";
import { ease, envelope, type CastingHand } from "./gesture";
import type { Radiance } from "./radiance";
import { seal } from "./seal";

const ice = 0x53deff, blue = 0x236bff;
const p = new T.Vector3(), q = new T.Vector3(), end = new T.Vector3();
const branch = new T.Vector3(), sky = new T.Vector3();
const axis = new T.Vector3(), normal = new T.Vector3(), binormal = new T.Vector3();
const forks = Array.from({ length: 4 }, () => new T.Vector3());

// A continuous, multi-frequency displacement avoids strobing random
// segments. Pin both ends so the contact point never leaves the finger.
export function bolt(fx: Radiance, a: T.Vector3, b: T.Vector3, t: number, steps: number,
  width: number, amplitude: number, energy: number, roots?: T.Vector3[]) {
  // Displace across the path, never back along it. This keeps even a
  // near-vertical strike from doubling back into a series of tiny loops.
  axis.subVectors(b, a).normalize();
  normal.set(-axis.y, axis.x, 0);
  if (normal.lengthSq() < .001) normal.set(1, 0, 0);
  normal.normalize();
  binormal.crossVectors(axis, normal);
  p.copy(a);
  for (let i = 1; i <= steps; i++) {
    const u = i / steps;
    const r = amplitude * Math.sqrt(Math.sin(u * Math.PI));
    q.lerpVectors(a, b, u);
    q.addScaledVector(normal, r * (.47*Math.sin(i*.57+t*5.3) + .3*Math.cos(i*1.46-t*7.7)
      + .21*Math.sin(i*i*2.17+t*11)));
    q.addScaledVector(binormal, r * (.53*Math.cos(i*.81-t*6.2) + .31*Math.sin(i*i*4.17+t*9)));
    if (roots && i % 3 === 0) roots[i/3-1]?.copy(q);
    const w = width * (1 - .46 * u);
    fx.thread(p, q, w, ice, energy);
    if (width > 6) fx.thread(p, q, w * 4.2, blue, energy * .31);
    p.copy(q);
  }
}

function coil(fx: Radiance, hand: CastingHand, s: number, t: number, charge: number) {
  const { palm, wrist, tips } = hand;
  const pulse = .62 + .09 * Math.sin(t * 4 + s) + .07 * Math.sin(t * 7);
  fx.glow(palm, 108 + 34 * charge, blue, .5 * pulse);
  fx.glow(palm, 66, ice, .35 * pulse);
  for (let i = 0; i < 5; i++) {
    const tip = tips[i];
    fx.glow(tip, 15, ice, .66);
    if (i < 4) bolt(fx, tip, tips[i+1], t + i, 4, 3.5, 8, pulse);
    end.copy(tip);
    const a = 3*t + i*2.4;
    end.x += Math.sin(a) * 45;
    end.z += Math.cos(a) * 45;
    end.y += 61 + 12 * Math.sin(a);
    bolt(fx, tip, end, t - i, 6, 3.3, 14, .34 * pulse + .36 * charge);
    fx.star(end, 6, ice, pulse * .78);
  }
  for (let i = 0; i < 2; i++) {
    const a = t * 2.32 + i * Math.PI;
    end.copy(wrist);
    end.x += s * (48 + 12*Math.cos(a));
    end.z += 36 * Math.cos(a);
    end.y += 69 + 35 * Math.sin(a);
    bolt(fx, tips[1 + i*2], end, t + s + i, 10, 6, 21, .65 * pulse);
    bolt(fx, end, wrist, t, 6, 4, 15, .63 * pulse);
  }
}

function lightning(fx: Radiance, right: CastingHand, left: CastingHand, t: number, age: number, charge: number) {
  coil(fx, right, -1, t, charge);
  coil(fx, left, 1, t, charge);
  const bridge = envelope(age, .27, .93, 1.16, 1.58);
  const strike = envelope(age, 1.04, 1.41, 1.85, 2.45);
  const finger = right.tips[1];
  if (bridge) {
    bolt(fx, finger, left.tips[1], t, 29, 8.2, 29, .88 * bridge);
    bolt(fx, left.tips[3], right.tips[4], t + .2, 19, 4, 39, .61 * bridge);
    fx.glow(left.palm, 109, ice, .5 * bridge);
  }
  if (strike) {
    // The root follows the raised index finger. Splits spread toward
    // separate vanishing points well above the top of the portrait.
    sky.copy(finger);
    sky.x -= 82 + 47 * Math.cos(4 * t);
    sky.y = 1170;
    sky.z -= 103;
    bolt(fx, finger, sky, t, 19, 11, 41, strike, forks);
    for (let i = 0; i < 4; i++) {
      branch.copy(forks[i]);
      end.copy(branch);
      end.x += (i % 2 ? 1 : -1) * (83 + 71 * Math.sin(t * 5 + i));
      end.y += 178;
      end.z += Math.sin(i * 3.4) * 136;
      bolt(fx, branch, end, t + i, 14, 5, 31, strike * .8);
    }
    fx.glow(finger, 185, blue, .71 * strike);
    fx.glow(finger, 74, ice, .64 * strike);
    fx.star(finger, 85, 0xbef6ff, .81 * strike);
  }
  return finger;
}

export function storm(parent: T.Object3D) {
  const ground = seal(parent, 0x479fff);
  ground.ring.rotation.x = -Math.PI / 2;
  ground.ring.position.y = 7;
  const foot = new T.Vector3(), fork = new T.Vector3(), crown = new T.Vector3();
  return {
    cast(fx: Radiance, right: CastingHand, left: CastingHand, t: number, age: number, charge: number) {
      const centre = lightning(fx, right, left, t, age, charge);
      const life = envelope(age, .08, .89, 2.16, 3.19);
      const returnStroke = envelope(age, 1.18, 1.59, 1.88, 2.51);
      const radius = 133 + life * 142 + 54 * ease(age, 1.27, 1.73);
      ground.show(t, life, radius);
      if (!life) return centre;
      // Charge climbs both sides of the coat. The answering fork comes
      // down on the open palm and runs out to two points on the seal.
      for (const s of [-1, 1]) {
        const hand = s < 0 ? right : left;
        const rise = ease(age, .22, 1.01);
        const angle = .71 * t + s * Math.PI / 4;
        foot.set(s * radius * (.77 + .045*Math.cos(angle)), 11, 72 * Math.sin(angle));
        fork.lerpVectors(foot, hand.palm, rise);
        fork.x += s * Math.sin(rise * Math.PI) * 62;
        if (rise > .01) {
          branch.lerpVectors(foot, fork, .49 + s*.13);
          branch.x += s * (54 + 32 * Math.sin(t*3.7+s)) * rise;
          branch.z -= 93 * rise;
          const current = .42 * life + .34 * returnStroke;
          bolt(fx, foot, branch, t+s, 17, 7.7, 33*rise, current);
          bolt(fx, branch, fork, t-s, 21, 7.7, 44*rise, current, forks);
          for (let i = 0; i < 3; i++) {
            end.copy(forks[i]);
            end.y -= (56+i*42)*rise;
            end.x += (i%2 ? -77 : 52)*rise*s;
            end.z += 83*Math.sin(i+angle)*rise;
            bolt(fx, forks[i], end, t+i, 10, 4.5, 19*rise, current*.84);
          }
          fx.star(fork, 24, ice, life);
        }
        fx.glow(foot, 119, blue, .67 * life);
        fx.star(foot, 46, ice, life);
        if (s > 0 && returnStroke) {
          crown.set(247 + 49*Math.cos(t*4), 1153, -39);
          bolt(fx, crown, hand.tips[3], t+.7, 24, 9, 53, returnStroke, forks);
          fork.copy(forks[3]);
          crown.x -= 101;
          bolt(fx, fork, crown, t-1, 13, 5, 27, .8 * returnStroke);
        }
        for (let i = 0; i < 5; i++) {
          const u = (t*1.87+i*.39)%1;
          p.copy(foot);
          p.x += s * Math.sin(3.1+i*1.5)*u*68;
          p.z += Math.cos(i*3.7)*u*91;
          p.y += u*(136+57*Math.sin(i)) - 112*u*u;
          fx.star(p, 9, ice, (1-u)*life);
          q.set(s*(158+91*Math.cos(i+angle)), 34+55*i, 155*Math.sin(i+angle));
          fx.mist(q, 194, 89, blue, (.6-.081*i)*life, s*7+i);
        }
      }
      // Wind drives the drops across the figure. Leave the middle of
      // the portrait clear even while turning through the rain.
      for (let i = 0; i < 57; i++) {
        const u = (t*(.89+.21*Math.sin(i))+i*.383)%1;
        const a = 2.4*i + .53*t + .26*u;
        const r = 223 + 93*Math.sin(i)**2;
        p.set(r*Math.cos(a), (1-u)*1051, r*Math.sin(a));
        q.set(p.x+11,p.y+29+i%25,p.z+8);
        fx.thread(p,q,3.6,ice,life*.49*Math.sin(u*Math.PI),.88);
      }
      return centre;
    },
    dispose: ground.dispose,
  };
}
