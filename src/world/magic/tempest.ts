import * as T from "three";
import type { Radiance } from "./radiance";
import { ease, envelope } from "./gesture";
import { bolt } from "./lightning";
import { circle, frost, gold, motes, spray, tau, vapour } from "../moves/trails";

const p = new T.Vector3(), q = new T.Vector3(), tip = new T.Vector3(), centre = new T.Vector3();
const sky = 0x2e8bff, hot = 0xff4a09;
export function stormSpell(fx: Radiance, right: T.Vector3, left: T.Vector3,
  t: number, age: number, power: number, ward: boolean) {
  const lift = ease(age, .24, 1.31);
  centre.lerpVectors(right,left,.5);
  q.set(0,ward ? 629 : 692 + 46*Math.sin(3*t),300);
  centre.lerp(q, lift);
  const radius = (ward ? 205 : 84 + 11*Math.sin(5*t)) * power;
  if (power < .003) return centre;
  for (const palm of [right,left]) bolt(fx,palm,centre,t,19,9,29,power);
  fx.glow(centre, ward ? 229 : 172, sky, (ward ? .62 : .4)*power);
  fx.star(centre, ward ? 91 : 97, 0xe9ffff, .76*power);
  if (ward) {
    // Arcs jump between the moving teeth of the seal, never across the face.
    for (let i=0; i<10; i++) {
      const a = i*tau/10 + t;
      p.set(Math.sin(a)*radius,Math.cos(a)*radius,6).add(centre);
      q.set(Math.sin(a+.61)*radius,Math.cos(a+.61)*radius,6).add(centre);
      bolt(fx,p,q,t+i,11,7,35,power*.84);
      fx.star(p,56,frost,power);
      fx.glow(p,73,sky,power*.76);
    }
    vapour(fx,t,60,sky,power*.77);
  } else {
    fx.glow(centre,43*power,0xe4ffff,power*.72);
    for (let i=0; i<11; i++) {
      const a = t*2.38 + i*2.4, r = radius*(1-.25*Math.cos(a+i));
      p.set(r*Math.cos(a),r*Math.sin(a),radius*Math.sin(a*3+i)).add(centre);
      bolt(fx,centre,p,t+i,12,4,27*power,power*.58);
      fx.star(p,38,frost,power);
    }
    for (let i=0; i<3; i++) circle(fx,centre,radius*1.22,t*1.74+i*1.02,frost,.74*power,5,t+i,4.8);
    motes(fx,centre,t,135,311,sky,power);
  }
  return centre;
}

export function fireSpell(fx: Radiance, right: T.Vector3, left: T.Vector3,
  t: number, age: number, power: number, tornado: boolean) {
  centre.set(0,564,125);
  if (power < .004) return right;
  for (const side of [-1,1]) {
    const hand = side < 0 ? right : left;
    const r = tornado ? 236 : 196;
    for (let j=0; j<44; j++) {
      const u = j/43;
      const a = t * (tornado ? 3.26 : 2.18) - (tornado ? 7.8 : 2.71)*u + side*Math.PI/2;
      if (tornado) {
        const w = (r-75*u)*power;
        p.set(w*Math.sin(a),102+u*657+24*Math.sin(a*2),w*Math.cos(a));
      } else {
        p.set(r*Math.cos(a),602+111*Math.sin(a*2 + side*.39),216+123*Math.sin(a));
        p.lerp(hand,1-ease(age,.53,1.61));
      }
      const heat = (1 - u*.89)*power;
      if (j) fx.thread(q,p,15*heat,hot,.76*heat,19*heat);
      if (j%2===0) {
        tip.copy(p);
        tip.y += 35;
        fx.flame(tip, (tornado ? 62 : 37)*heat, (tornado ? 157 : 98)*heat, .71*heat, j+side);
        fx.glow(p,91,hot,.38*heat);
      }
      if (!j && !tornado) {
        fx.glow(p,102,hot,power);
        fx.glow(p,46,0xffffb1,power);
        fx.star(p,92,gold,power);
      }
      q.copy(p);
    }
    if (tornado) {
      p.set(side*231, 191, -52);
      fx.flame(p,82,222,power,side*31);
      spray(fx,p,age-1.32,gold,power,335);
    }
  }
  motes(fx,centre,t,263,699,gold,power,46);
  const release = envelope(age,1.22,1.5,1.83,2.39);
  if (tornado) {
    centre.set(0,12,0);
    circle(fx,centre,256*power,Math.PI/2,hot,release,18);
    centre.set(0,485,115);
  }
  return centre;
}
