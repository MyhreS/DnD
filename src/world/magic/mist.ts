import * as T from "three";
import type { Radiance } from "./radiance";
import type { CastingHand } from "./gesture";

const p = new T.Vector3();
export function mist(fx: Radiance, right: CastingHand, left: CastingHand, t: number, charge: number, witch: boolean) {
  const haze = witch ? 0x49eeb5 : 0xa388fa;
  const accent = witch ? 0xbefb83 : 0xffcf79;
  for (let i = 0; i < 14; i++) {
    const layer = i % 3;
    const a = t*(.37+layer*.054) + i*2.4;
    const lift = (t*.22+i*.267)%1;
    const r = 194 + 33*Math.sin(a*1.17);
    p.set(r*Math.cos(a), 25+lift*(241 + layer*73 + 191*charge), r*Math.sin(a));
    const opacity = Math.sin(Math.PI * lift) * (.38 + .23*charge);
    fx.mist(p, 196 - lift*57, 93 + layer*12, haze, opacity, i*19);
  }
  for (let i = 0; i < 42; i++) {
    const u = (i*.611 + t*(.13 + .053*Math.cos(i)))%1;
    const a = 2.399*i + .77*t;
    const r = 186 + Math.sin(a*3)*54 + charge*36;
    p.set(r*Math.cos(a), 45+u*(560+326*charge), r*Math.sin(a));
    const size = 2.7 + 5 * Math.cos(a*4)**4;
    fx.star(p, size, i%2 ? haze : accent, Math.sin(u*Math.PI)*.86);
  }
  for (const hand of [right, left]) {
    fx.glow(hand.palm, 85+45*charge, haze, .35+.24*charge);
    for (const tip of hand.tips) fx.star(tip, 9, accent, .54);
    for (let i = 0; i < 9; i++) {
      const a = t*1.46+i*2.4;
      p.copy(hand.palm);
      p.x += Math.cos(a)*44;
      p.y += 55*Math.sin(a)+charge*53;
      p.z += Math.cos(a*2)*33;
      fx.star(p, 6 + Math.sin(a)*3, i%2 ? accent : haze, .44+.46*charge);
    }
  }
}
