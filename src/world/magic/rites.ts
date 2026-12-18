import * as T from "three";
import type { Equipment } from "../moves/carving";
import { circle, frost, gold, motes, spray, tau, vapour } from "../moves/trails";
import { crown, flower } from "../moves/regalia";
import { crystal, lantern, leaf, revenant } from "./conjurations";
import type { Radiance } from "./radiance";
import { ease, envelope } from "./gesture";

const p = new T.Vector3(), q = new T.Vector3(), target = new T.Vector3(), centre = new T.Vector3();
const part = new T.Object3D(), direction = new T.Vector3();
const green = 0x59fd9e, violet = 0xac5bff, rose = 0xff77cc;

export function briars(kit: Equipment, fx: Radiance, right: T.Vector3, left: T.Vector3,
  t: number, age: number, power: number, dance: boolean) {
  centre.lerpVectors(right,left,.5);
  centre.lerp(target.set(0, 678, 273), ease(age,.52,1.28));
  if (power < .003) return centre;
  if (dance) {
    const lights = kit.batch("Spirit lanterns", lantern, 7);
    for (let i=0; i<7; i++) {
      const a = i*tau/7 + 1.37*t;
      const lift = ease(age,.37+i*.069,1.24+i*.053);
      p.set(249*Math.cos(a),569+198*Math.sin(2*a)+65*Math.sin(4*t+i),202*Math.sin(a));
      p.lerp(i%2 ? right : left,1-lift);
      part.position.copy(p);
      part.rotation.set(.07,t,.31*Math.cos(t*3+a));
      part.scale.setScalar(power*lift);
      part.updateMatrix();
      lights.setMatrixAt(lights.count++,part.matrix);
      p.z += 27;
      fx.star(p,48,0xfffdba,power*lift);
      fx.glow(p,99,green,power*lift*.68);
      motes(fx,p,t+i,28,101,gold,power*lift,8);
    }
    vapour(fx,t,58,green,.73*power);
  } else {
    const opening = envelope(age,.66,1.49,2.23,2.83);
    const bloom = kit.show("Briar bloom", () => flower(true), centre, opening*1.54);
    bloom.rotation.set(1.06+.17*Math.sin(3*t),t*.92,.08*Math.cos(4*t));
    fx.glow(centre,218,rose,.57*power);
    const leaves = kit.batch("Briar leaves",leaf,32);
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
          part.position.copy(p);
          part.rotation.set(.47*Math.sin(a),.13*Math.cos(a),s * (i<2 ? -.81 : 2.1) + Math.sin(a));
          part.scale.setScalar(power*(.63+.19*Math.cos(a)));
          part.updateMatrix();
          leaves.setMatrixAt(leaves.count++,part.matrix);
          fx.star(p,29,gold,power);
        }
        q.copy(p);
      }
    }
    motes(fx,centre,t,203,414,rose,power,55);
  }
  return centre;
}

export function rime(kit: Equipment, fx: Radiance, right: T.Vector3, left: T.Vector3,
  t: number, age: number, power: number, coronation: boolean) {
  centre.lerpVectors(right,left,.5);
  if (power < .004) return centre;
  const shards = kit.batch("Lance shards", crystal, 32);
  function spire(a: T.Vector3, b: T.Vector3, width: number) {
    direction.subVectors(b,a);
    part.position.copy(a);
    part.scale.set(width,direction.length(),width);
    part.quaternion.setFromUnitVectors(part.up,direction.normalize());
    part.updateMatrix();
    shards.setMatrixAt(shards.count++,part.matrix);
    fx.thread(a,b,width*.35,frost,.79*power);
    fx.star(b,width*2.37,0xffffff,power);
  }
  if (coronation) {
    centre.set(0,951+29*power,21);
    const diadem = kit.show("Crown of winter", () => crown("winter"),centre,power);
    diadem.rotation.y = t * 1.31;
    circle(fx,centre,173*power,1.37,frost,.83*power);
    fx.glow(centre,198,frost,.68*power);
    for (let i=0; i<24; i++) {
      const a = i*tau/24 + t*.74;
      const y = 547+159*Math.sin(2*a) + 19*Math.sin(i+t);
      const r = 256-29*Math.sin(2*a);
      p.set(Math.sin(a)*r,y,Math.cos(a)*r);
      q.set(44*Math.sin(a), 113+37*Math.cos(i), 44*Math.cos(a)).multiplyScalar(power).add(p);
      spire(p,q,(i%2 ? 13 : 25)*power);
    }
  } else {
    const u = ease(age,1.39,2.18);
    p.copy(right);
    p.y -= 145;
    q.set(212+81*u,761-172*u,252+103*u);
    centre.lerpVectors(p,q,.54);
    p.lerp(q,.77*u);
    spire(p,q,36*power);
    for (let i=0; i<9; i++) {
      const a = i*2.4+3*t, r = (64+106*u)*power;
      target.lerpVectors(p,q,(i%5)*.17);
      target.y += r*Math.sin(a);
      target.z += r*Math.cos(a);
      target.x += r*.42*Math.cos(a);
      const tip = part.position.copy(target);
      direction.set(66+26*Math.cos(a),43-83*u,0).multiplyScalar(power);
      target.add(direction);
      spire(tip,target,9*power);
    }
    spray(fx,q,age-1.71,frost,power,322,36);
  }
  vapour(fx,t,79,frost,.62*power);
  return centre;
}

export function gate(kit: Equipment, fx: Radiance, t: number, age: number, power: number, grave: boolean) {
  const colour = grave ? violet : 0xd5afff;
  centre.set(0,735,-171);
  if (power < .008) return centre;
  const r = 303 * power;
  circle(fx,centre,r,.02,colour,power,12);
  fx.glow(centre,402,colour,.92*power);
  motes(fx,centre,t,r,479,grave ? rose : gold,power,71);
  if (grave) {
    const hands = kit.batch("Hands of the dead",revenant,8);
    for (let i=0; i<8; i++) {
      const a = i*2.4;
      const rise = envelope(age, .36+i*.063,1.36+i*.051,2.2+i*.04,3.09);
      const size = rise*(.63+.39*Math.sin(a)**2);
      part.position.set((i%2 ? 1 : -1)*(184+71*Math.sin(a)), -53+86*rise, 178*Math.cos(a));
      part.rotation.set(.19*Math.sin(t*3+i),a+t*.41,.27*Math.sin(3*t+i));
      part.scale.set(1.34*size,1.18*size,1.2*size);
      part.updateMatrix();
      hands.setMatrixAt(hands.count++,part.matrix);
      p.set(0,185,0).applyMatrix4(part.matrix);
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
