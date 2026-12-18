import * as T from "three";
import { envelope, type CastingHand } from "./gesture";
import type { Radiance } from "./radiance";

const ice = 0x53deff, blue = 0x236bff;
const p = new T.Vector3(), q = new T.Vector3(), end = new T.Vector3();
const branch = new T.Vector3(), sky = new T.Vector3();

// A continuous, multi-frequency displacement avoids strobing random
// segments. Pin both ends so the contact point never leaves the finger.
function bolt(fx: Radiance, a: T.Vector3, b: T.Vector3, t: number, steps: number,
  width: number, amplitude: number, energy: number) {
  p.copy(a);
  for (let i = 1; i <= steps; i++) {
    const u = i / steps;
    const r = amplitude * Math.sin(u * Math.PI);
    q.lerpVectors(a, b, u);
    q.x += r * (.63*Math.sin(i*1.71+t*12) + .32*Math.cos(i*5.14-t*15));
    q.y += r * Math.sin(i*3.71+t*16) * .59;
    q.z += r * Math.cos(i*1.94-t*13);
    const w = width * (1 - .46 * u);
    fx.thread(p, q, w, ice, energy);
    if (width > 6) fx.thread(p, q, w * 3.8, blue, energy * .31);
    p.copy(q);
  }
}

function coil(fx: Radiance, hand: CastingHand, s: number, t: number, charge: number) {
  const { palm, wrist, tips } = hand;
  const pulse = .81 + .12 * Math.sin(t * 4 + s) + .07 * Math.sin(t * 7);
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

export function lightning(fx: Radiance, right: CastingHand, left: CastingHand, t: number, age: number, charge: number) {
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
    sky.y = 1350;
    sky.z -= 103;
    bolt(fx, finger, sky, t, 30, 12, 54, strike);
    for (let i = 0; i < 4; i++) {
      branch.lerpVectors(finger, sky, .055 + .085 * i);
      end.copy(branch);
      end.x += (i % 2 ? 1 : -1) * (83 + 71 * Math.sin(t * 5 + i));
      end.y += 178;
      end.z += Math.sin(i * 3.4) * 136;
      bolt(fx, branch, end, t + i, 14, 5, 31, strike * .8);
    }
    fx.glow(finger, 215, blue, .87 * strike);
    fx.glow(finger, 79, ice, strike);
    fx.star(finger, 96, 0xbef6ff, strike);
  }
  return finger;
}
