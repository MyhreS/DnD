import * as T from "three";
import { circle, frost, gold, motes, spray, tau, vapour } from "./trails";
import type { Radiance } from "./radiance";
import { ease, envelope } from "./gesture";

const p = new T.Vector3(), q = new T.Vector3(), target = new T.Vector3(), centre = new T.Vector3();
const tip = new T.Vector3();
const green = 0x59fd9e, violet = 0xac5bff, rose = 0xff77cc;

export function briars(fx: Radiance, right: T.Vector3, left: T.Vector3,
  t: number, age: number, power: number, dance: boolean) {
  centre.lerpVectors(right,left,.5);
  centre.lerp(target.set(0, 678, 273), ease(age,.52,1.28));
  if (power < .003) return centre;
  if (dance) {
    for (let i=0; i<7; i++) {
      const a = i*tau/7 + 1.37*t;
      const lift = ease(age,.37+i*.069,1.24+i*.053);
      p.set(249*Math.cos(a),569+198*Math.sin(2*a)+65*Math.sin(4*t+i),202*Math.sin(a));
      p.lerp(i%2 ? right : left,1-lift);
      fx.star(p,48,0xfffdba,power*lift);
      fx.glow(p,99,green,power*lift*.68);
      motes(fx,p,t+i,28,101,gold,power*lift,8);
    }
    vapour(fx,t,58,green,.73*power);
  } else {
    const opening = envelope(age,.66,1.49,2.23,2.83);
    // Seven filaments unfurl out of the crossing vines.
    for (let i=0; i<7; i++) {
      const angle = tau*i/7 + t*.61;
      q.copy(centre);
      for (let k=1; k<=24; k++) {
        const u = k/24, reach = Math.sin(Math.PI*u)*opening;
        const a = angle + Math.sin(tau*u)*.31;
        p.set(95*reach*Math.cos(a),110*reach*Math.sin(a),46*reach*Math.cos(tau*u)).add(centre);
        fx.thread(q,p,5,rose,power*opening);
        if (k === 12) fx.star(p,39,0xffebbe,power*opening);
        q.copy(p);
      }
    }
    fx.glow(centre,218,rose,.57*power);
    for (let i=0; i<4; i++) {
      const s = i%2 ? 1 : -1;
      const root = i%2 ? left : right;
      for (let j=0; j<=30; j++) {
        const u = j/30*ease(age,.26,1.36);
        const a = t*1.31+i*Math.PI + u*9;
        p.lerpVectors(root,centre,u);
        p.x += s*93*Math.sin(tau*u) + 21*Math.sin(a);
        p.y += (i<2 ? 128 : -198)*Math.sin(u*Math.PI);
        p.z += 44*Math.cos(a);
        if (j) fx.thread(q,p,10,green,.57*power);
        if (j%4===1) {
          fx.star(p,29,gold,power);
        }
        q.copy(p);
      }
    }
    motes(fx,centre,t,203,414,rose,power,55);
  }
  return centre;
}

export function rime(fx: Radiance, right: T.Vector3, left: T.Vector3,
  t: number, age: number, power: number, aurora: boolean) {
  centre.lerpVectors(right,left,.5);
  if (aurora) {
    // A polar curtain folds behind the antlers. The lower fringe runs
    // faster than the tall, faint upper edge.
    centre.set(0,853,-145);
    for (let i=0; i<=86; i++) {
      const u = i / 86;
      const a = tau*u + t*1.47;
      const strength = Math.sin(u*Math.PI)*power;
      p.set(632*(u-.5),785+69*Math.sin(2*a)+91*Math.cos(a*.5+t),-198+68*Math.sin(a));
      tip.set(23+18*Math.sin(4*u+t),165+32*Math.sin(a*6-t),14).add(p);
      fx.thread(p,tip,14,i%4 ? 0x53ffd5 : frost,.42*strength,3);
      if (i) fx.thread(q,p,8,0x63ecfb,strength);
      q.copy(p);
    }
    motes(fx,centre,t,279,341,frost,power,56);
  } else {
    // Wind sweeps from one palm to the other, loosening into a blizzard.
    for (let k=0; k<3; k++) {
      const lift = ease(age,.4+.12*k,1.45+.1*k);
      for (let i=0; i<=48; i++) {
        const u = lift*i/48;
        const a = tau*(u+k/3) - 2.6*t;
        const r = 113*Math.sin(u*Math.PI);
        p.lerpVectors(right,left,u);
        p.y += r*Math.cos(a);
        p.z += r*(1.35+Math.sin(a));
        if (i) fx.thread(q,p,5,k===1 ? 0xd4f8ff : frost,.65*power);
        if (i%6===3) fx.star(p,41,frost,power);
        q.copy(p);
      }
    }
    spray(fx,centre,age-1.21,frost,power,333,43);
  }
  vapour(fx,t,79,frost,.62*power);
  return centre;
}

// Threads of soul light lift off the floor and spiral into the palms.
export function harvest(fx: Radiance, right: T.Vector3, left: T.Vector3, t: number, age: number, power: number) {
  for (let i=0; i<8; i++) {
    const hand = i%2 ? left : right;
    const angle = i*tau/8+t;
    const advance = ease(age,.21+i*.063,1.14+i*.075);
    target.set(265*Math.cos(angle),22,245*Math.sin(angle));
    for (let k=0; k<=30; k++) {
      const u = k/30*advance, r = 62*Math.sin(u*Math.PI);
      const a = t*3 - u*7.8 + angle;
      p.lerpVectors(target,hand,u);
      p.x += r*Math.cos(a);
      p.z += r*Math.sin(a);
      if (k) fx.thread(q,p,2+6*u,violet,power*.72);
      if (k===30 || k===Math.floor(t*28+i*7)%30) fx.star(p,65,rose,power);
      q.copy(p);
    }
  }
  vapour(fx,t,71,violet,power);
  return centre.lerpVectors(right,left,.5);
}

export function gate(fx: Radiance, t: number, age: number, power: number, grave: boolean) {
  const colour = grave ? violet : 0xd5afff;
  centre.set(0,735,-171);
  if (power < .008) return centre;
  const r = 303 * power;
  circle(fx,centre,r,.02,colour,power,12);
  fx.glow(centre,402,colour,.92*power);
  motes(fx,centre,t,r,479,grave ? rose : gold,power,71);
  if (grave) {
    for (let i=0; i<8; i++) {
      const a = i*2.4;
      const rise = envelope(age, .36+i*.063,1.36+i*.051,2.2+i*.04,3.09);
      const size = rise*(.63+.39*Math.sin(a)**2);
      p.set((i%2 ? 1 : -1)*(184+71*Math.sin(a+t)),16+295*rise,178*Math.cos(a+t));
      q.set(14*Math.sin(a+t),-208*rise,22*Math.cos(a+t)).add(p);
      fx.thread(p,q,19,violet,size*.45,1);
      fx.mist(p,112,154,rose,size*.79,i);
      fx.glow(p,107,violet,size*.51);
      fx.star(p,51,rose,size*.72);
    }
    vapour(fx,t,83,violet,power);
  } else {
    for (let i=0; i<9; i++) {
      const a = i*tau/9+t*.54;
      p.set(r*Math.cos(a),r*Math.sin(a),54).add(centre);
      fx.star(p,81,gold,power);
      fx.glow(p,73,colour,power*.71);
      circle(fx,p,25*power,.32,gold,power*.73,5,a,3.8);
    }
  }
  return centre;
}
