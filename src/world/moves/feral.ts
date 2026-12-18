import * as T from "three";
import { ease, envelope } from "../magic/gesture";
import type { Radiance } from "../magic/radiance";
import { carving, type Equipment } from "./carving";
import type { Pose } from "./pose";
import { blood, circle, frost, gold, motes, spray, tau, vapour } from "./trails";
import { weapon } from "./armoury";

const p = new T.Vector3(), q = new T.Vector3(), source = new T.Vector3();
const rust = 0xff842d, acid = 0x83f349;
const chip = new T.Object3D();

function stone() {
  const c = carving();
  c.add(new T.DodecahedronGeometry(1, 0), 0x927766);
  return c.finish();
}

function bloodMoon() {
  const c = carving();
  c.add(new T.SphereGeometry(169,48,32), 0xda2928);
  for (let j=0; j<22; j++) {
    const r = 142 * Math.sin(j*5.23), a = j*2.4;
    c.bead(r * Math.sin(a),r * Math.cos(a), Math.sqrt(169**2-r**2)-16, 17+11*Math.sin(j)**2, 0xb6292c);
  }
  return c.finish();
}

export function force(kit: Equipment, fx: Radiance, actor: Pose, move: string, t: number, age: number) {
  const power = envelope(age, .2, 1.04, 3.05, 4.32);
  const slam = move === "slam" || move === "quake";
  const hue = move === "howl" ? frost : move === "roar" ? gold : move === "quake" ? 0xe1c6a7 : rust;
  if (power < .005) return;
  if (slam) {
    const u = age - 1.81;
    const pieces = kit.batch("Stone fragments", stone, 39);
    for (const hand of [actor.right,actor.left]) {
      fx.glow(hand,91,hue,power*.56);
      p.copy(hand);
      p.y = 7;
      fx.thread(hand,p,23,hue,envelope(age,1.69,1.92,2.19,2.87),6);
      spray(fx,p,u,hue,.95,369,29);
    }
    if (u <= 0) return;
    source.set(0,9,54);
    for (let j=0; j<3; j++) {
      const f = (u - j*.21) / 1.34;
      if (f > 0 && f < 1) circle(fx,source,74+248*f,Math.PI/2,hue,.95*(1-f),17);
    }
    for (let i=0; i<39; i++) {
      const f = u - (i%7)*.041, a = i*2.4;
      const h = f * ((i%5)*91+350 - 587*f);
      if (h <= 0 || f < 0) continue;
      const r = 109 + 132*f + (i%3)*26;
      chip.position.set(Math.sin(a)*r,18+h,Math.cos(a)*r);
      chip.rotation.set(7*f, a + 2*f, 3*f);
      chip.scale.set(9,14,10).multiplyScalar((.61+.13*(i%7))*Math.min(1,h/35));
      chip.updateMatrix();
      pieces.setMatrixAt(pieces.count++,chip.matrix);
      fx.glow(chip.position,47,hue,.36);
    }
    vapour(fx,t,27,hue,.95*power);
    return;
  }
  const beat = move === "chest", gore = move === "gore";
  const pace = beat ? .43 : .68;
  for (let i=0; i<(gore ? 0 : beat ? 5 : 3); i++) {
    const u = (age - .94 - i*pace)/1.21;
    if (u <= 0 || u >= 1) continue;
    source.copy(beat ? (i%2 ? actor.left : actor.right) : actor.sight);
    source.z += u * 117 + 46;
    source.y -= beat ? 24 : 52;
    if (!beat) source.x = 0;
    const strength = Math.sin(Math.PI*u)*power;
    circle(fx,source,(beat ? 106 : 219)*u+31,.12,hue,.82*strength,12*(1-u)+2);
    fx.star(source,91,hue,strength*.63);
    spray(fx,source,u,hue,strength,173,17);
  }
  if (gore) for (const side of [-1,1]) {
    // Two tapering strokes trace the upward hook of the tusks.
    const attack = envelope(age,1.48,1.91,2.45,3.25);
    for (let j=0; j<=23; j++) {
      const u = (j/23) * ease(age,1.44,2.02);
      p.set(side*(36+294*u-182*u*u),440+384*u*u,246+114*u);
      if (j) fx.thread(q,p,28*(1-u)+1,hue,attack);
      q.copy(p);
    }
    fx.star(p,62,hue,attack);
    spray(fx,p,age-1.96,gold,attack,167,22);
  }
  vapour(fx,t,32,hue,.63*power);
}

export function shadow(kit: Equipment, fx: Radiance, actor: Pose, move: string, t: number, age: number) {
  const power = envelope(age,.23,1.07,3.04,4.15);
  if (!power) return;
  if (move === "moon") {
    source.set(0, 588 + 236*power, -237);
    const moon = kit.show("Blood moon",bloodMoon,source,power);
    moon.rotation.y = t*.17;
    source.z += 56;
    circle(fx,source,179*power,.03,blood,power,11);
    fx.glow(source,388,blood,power*.86);
    vapour(fx,t,248,blood,.71*power);
    motes(fx,source,t,257,-493,blood,power,46);
  } else if (move === "eye" || move === "drain") {
    const drain = move === "drain";
    const { origin } = actor;
    fx.star(origin,107,gold,power);
    fx.glow(origin,120,rust,power*.59);
    if (!drain) for (let i=0; i<3; i++)
      circle(fx,origin,51+i*19,i*.36,rust,.71*power,7, t*(i%2 ? 1 : -1)+i,4.47);
    for (let i=0; i<4; i++) {
      const angle = t*2.4+i*Math.PI/2, r = drain ? 235 : 107;
      p.set(r*Math.cos(angle), (drain ? 295 : 631)+53*Math.sin(angle*3), 166+r*.41*Math.sin(angle));
      fx.star(p,55,blood,power);
      fx.glow(p,73,rust,power*.52);
      for (let k=1; k<=27; k++) {
        const u = k/27;
        q.copy(p);
        p.lerp(origin,1/(28-k));
        p.x += 7*Math.cos(13*u+angle);
        p.z += 9*Math.sin(11*u+angle);
        fx.thread(q,p,8,blood,power * (.42+.26*Math.sin(10*t-12*u)),6);
        if ((k+Math.floor(t*-17))%9===0) fx.glow(p,26,gold,power);
      }
    }
    if (drain) vapour(fx,t,205,blood,power*.74);
  } else if (move === "smoke" || move === "plague") {
    const plague = move === "plague", hue = plague ? acid : 0x909cd1;
    const rise = ease(age,.62,2.87);
    vapour(fx,t,71,hue,power*.76);
    vapour(fx,t,173+382*rise,hue,power);
    for (const hand of [actor.right,actor.left]) {
      fx.glow(hand,151,hue,power*.83);
      motes(fx,hand,t,113,plague ? -427 : 272,hue,power);
    }
    if (plague) for (let i=0; i<13; i++) {
      const a = i*2.4+t;
      p.set(204*Math.cos(a), 114+((i*179+161*age)%623), 192*Math.sin(a));
      circle(fx,p,6+i%5*3,.12,acid,power*.68,5,0,tau*.48);
      fx.glow(p,37,hue,.41*power);
    }
  } else {
    const dark = move === "strike", grave = move === "rend";
    const hue = dark ? frost : grave ? blood : 0xffac67;
    const cut = envelope(age,1.39,1.89,2.29,3.61);
    if (dark) {
      const dagger = kit.show("Hidden blade",() => weapon("daggers"), actor.right, power);
      dagger.rotation.z = -.7 - 1.39*ease(age,1.35,1.91);
      vapour(fx,t,104,0x848dba,power*.7);
    }
    const n = grave ? 4 : dark ? 2 : 3;
    for (let j=0; j<n; j++) {
      for (let i=0; i<=27; i++) {
        const u = i/27 * ease(age,1.41+j*.041,2.08+j*.079);
        const side = dark && j === 1 ? -1 : 1;
        p.set(side*(224 - 441*u) + (j-(n-1)*.5)*26,
          843 - 411*u - j*28 - 62*Math.sin(u*Math.PI), 334+27*Math.sin(Math.PI*u));
        if (i) fx.thread(q,p,1+18*Math.sin(Math.PI*u),hue,.89*cut);
        q.copy(p);
      }
      spray(fx,p,age-2.01,hue,cut,183,19);
    }
  }
}
