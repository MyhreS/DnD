import * as T from "three";
import { ease, envelope } from "../magic/gesture";
import type { Radiance } from "../magic/radiance";
import type { Pose } from "./pose";
import { circle, frost, gold, motes, spray, tau, vapour } from "./trails";

const p = new T.Vector3(), q = new T.Vector3(), c = new T.Vector3(), seed = new T.Vector3();
const blue = 0x429bff, sea = 0x37dbcf;
const chart = [[-212,747],[-144,790],[-96,713],[-15,695],[54,738],[131,683],[96,577],[3,586],[54,738]];

export function water(fx: Radiance, actor: Pose, move: string, t: number, age: number) {
  const power = envelope(age, .17, 1.1, 3.18, 4.26);
  if (!power) return;
  if (move === "lantern" || move === "lights" || move === "fog") {
    const { origin } = actor;
    fx.glow(origin, 176, blue, power * .76);
    fx.star(origin, 117, 0xe2ffff, power);
    motes(fx, origin, t, 78, 335, frost, power);
    if (move === "lantern") {
      // A cone of lamplight falls from the swaying glass onto the stones.
      for (let i=0; i<16; i++) {
        const a = tau*i/16;
        p.copy(origin);
        p.x += 119*Math.sin(a);
        p.y = 4;
        p.z += 119*Math.cos(a);
        fx.thread(origin, p, 8, blue, .056*power, 57);
      }
      c.set(origin.x, 9, origin.z);
      circle(fx, c, 102, Math.PI/2, frost, .69*power, 9);
      vapour(fx, t, 29, blue, power*.52);
    } else if (move === "lights") {
      for (let j=0; j<7; j++) {
        const a = j * tau / 7 + t * 1.41, h = ease(age, .31+j*.11, 1.41+j*.14);
        p.set(212*Math.cos(a), 724+193*Math.cos(2*a)+36*Math.sin(3*t+j), 204*Math.sin(a));
        p.lerp(origin, 1-h);
        fx.glow(p, 85, blue, .94*power*h);
        fx.star(p, 53, 0xffffdf, power*h*.79);
        fx.glow(p, 19, 0xffffff, power*h);
        q.copy(p);
        for (let i=1; i<=9; i++) {
          const v = a - .049*i;
          c.set(212*Math.cos(v), 724+193*Math.cos(2*v)+36*Math.sin(3*t+j-.13*i), 204*Math.sin(v));
          c.lerp(origin, 1-h);
          fx.thread(q,c,10-i,frost,power*h*.53);
          q.copy(c);
        }
      }
    } else {
      const part = ease(age, .84, 2.44);
      for (let j=0; j<54; j++) {
        const a = j*2.4+t;
        p.set((j%2 ? 1 : -1)*(211*part + 69*Math.sin(a)), 89+(j%8)*62+53*Math.sin(a), 118+68*Math.cos(a));
        fx.mist(p,171,141,0x8aaff2,.32*power,j);
      }
      for (const hand of [actor.right,actor.left]) spray(fx,hand, age-1.39, frost, power, 117);
    }
    return;
  }
  if (move === "chart") {
    c.set(0,681,234);
    for (let i=0; i<3; i++) circle(fx,c,160+i*24,.4+i*.32,i%2 ? frost : gold,.46*power,4,t*.2+i,5.2);
    for (const [i,[x,y]] of chart.entries()) {
      const shine = power * ease(age, .5+i*.13, 1.05+i*.13);
      p.set(x,y+8*Math.sin(t*2+i),263+25*Math.cos(t+i));
      if (i) fx.thread(q,p,6,gold,shine);
      fx.star(p,47,0xffffea,.8*shine);
      fx.glow(p,31,blue,.57*shine);
      q.copy(p);
    }
    motes(fx,c,t,209,424,frost,power);
    return;
  }
  const surge = move === "wave";
  const rise = ease(age, .44, 2.42) * (1 - ease(age, 2.76, 4.17));
  for (let j=0; j<4; j++) {
    for (let i=0; i<=43; i++) {
      const u = i/43, a = u*tau + t*1.8 + j*1.62;
      const radius = 151 + 68*u + 23*Math.cos(3*a+t);
      const h = 94 + 41 * Math.sin(3*a+t) + j*42 + (surge ? 581*rise*u : 26 * Math.sin(a*2));
      p.set(radius*Math.cos(a),h,radius*Math.sin(a));
      const w = power * Math.sin(Math.PI*u);
      if (i) fx.thread(q,p,11+j*2, j%2 ? blue : sea, .72*w);
      if (i%3===0) {
        fx.glow(p,64,sea,.32*w);
        seed.copy(p);
        seed.y += 34 + 51*Math.sin(4*t+i)**2;
        fx.star(seed,12,frost,w);
      }
      q.copy(p);
    }
  }
  vapour(fx,t,46,sea,.72*power);
}
