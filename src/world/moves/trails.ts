import * as T from "three";
import type { Radiance } from "../magic/radiance";

export const gold = 0xffbc52, frost = 0x91dfff, blood = 0xff3a37;
export const tau = 2 * Math.PI;
const p = new T.Vector3(), q = new T.Vector3();

// Trace real arcs around the actor so that the back edge disappears
// behind the body as the player turns the figure.
export function circle(fx: Radiance, centre: T.Vector3, radius: number, tilt: number,
  hue: number, power: number, width = 6, offset = 0, arc = tau) {
  if (power < .004 || radius < .1) return;
  const c = Math.cos(tilt) * radius, s = Math.sin(tilt) * radius;
  const n = Math.ceil(36 * Math.abs(arc) / tau);
  for (let i = 0; i <= n; i++) {
    const a = offset + arc * i / n;
    p.set(radius * Math.cos(a), c * Math.sin(a), s * Math.sin(a)).add(centre);
    if (i) fx.thread(q, p, width, hue, power);
    q.copy(p);
  }
}

// A particle's index determines its velocity. Sampling in seconds makes
// an interrupted, paused or replayed performance safe at any frame rate.
export function spray(fx: Radiance, origin: T.Vector3, age: number, hue: number,
  power: number, speed = 200, count = 32) {
  if (age < 0 || age > 1.55 || power < .004) return;
  for (let i = 1; i <= count; i++) {
    const u = age - (i % 6) * .038;
    if (u <= 0) continue;
    const a = i * 2.4;
    const strength = (1 - u / (.68 + .1 * (i % 7))) * power;
    if (strength <= 0) continue;
    const r = speed * (.52 + .43 * Math.sin(i * 17.6));
    const lift = speed * (.65 + .71 * Math.sin(i * 3.67));
    p.set(r * Math.cos(a) * u, u * (lift - 265*u), r * Math.sin(a) * u).add(origin);
    if (p.y < 1) continue;
    q.set(-.06*r*Math.cos(a), -.06*(lift - 530*u), -.06*r*Math.sin(a)).add(p);
    fx.thread(q, p, 1.2, hue, strength, 5);
    fx.glow(p, 12, hue, strength * .7);
  }
}

export function vapour(fx: Radiance, t: number, height: number, hue: number, power: number, radius = 174) {
  for (let i = 0; i < 24; i++) {
    const a = t * .79 + i * 2.39;
    p.set(Math.cos(a)*radius, height + 66 * Math.cos(2*a) + (i%6) * 25, Math.sin(a)*radius);
    fx.mist(p, 160 + i%4*17, 85 + i%5*19, hue, power * (.32 + .08 * Math.sin(3*a)), i);
  }
}

export function motes(fx: Radiance, centre: T.Vector3, t: number, radius: number,
  height: number, hue: number, power: number, count = 24) {
  for (let i = 0; i < count; i++) {
    const u = (t * .39 + i * .48) % 1;
    const a = i * 2.4 + t * (i % 2 ? 1.12 : -.89);
    const r = radius * (.69 + .28 * Math.sin(4 * u + i));
    p.set(Math.sin(a)*r, height*(u-.3), Math.cos(a)*r).add(centre);
    fx.star(p, 8 + 14 * (i%3), hue, power * Math.sin(u*Math.PI));
  }
}
