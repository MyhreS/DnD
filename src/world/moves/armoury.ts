import * as T from "three";
import { brass, carving, gilt, iron, leather, steel } from "./carving";

export function weapon(kind: string) {
  const c = carving();
  const hammer = kind === "sparks", axe = kind === "axe" || kind === "molten";
  const rapier = kind === "rapier", knife = kind === "poison" || kind === "daggers";
  const heavy = axe || hammer;
  const h = heavy ? 212 : 57;
  c.shaft(heavy ? 13 : 10, heavy ? -113 : -58, h, leather, heavy ? 9 : 10);
  for (let i = -4; i <= 4; i++) c.shaft(heavy ? 14 : 11, i * 11, i * 11 + 3, i % 4 ? iron : brass);
  c.bead(0, heavy ? -110 : -58, 0, heavy ? 17 : 15, brass);
  c.shaft(17, h - 10, h + 10, brass);
  if (heavy) {
    c.shaft(16, h + 10, h + 89, iron, 20);
    c.shaft(22, h + 82, h + 101, gilt, 6);
    c.shaft(15, 58, 182, 0x47251c, 11);
    for (const s of [-1, 1]) {
      if (hammer) {
        c.add(new T.BoxGeometry(73, 72, 66), iron, s * 43, h + 44);
        c.add(new T.BoxGeometry(18, 81, 73), steel, s * 74, h + 44);
        c.add(new T.BoxGeometry(8, 78, 69), brass, s * 49, h + 44);
      } else {
        c.panel([[0, 238], [40*s, 222], [77*s, 160], [104*s, 207], [114*s, 265],
          [99*s, 312], [72*s, 335], [58*s, 300], [0, 282]], iron, 20, 0, 4);
        for (const side of [-1, 1]) {
          c.panel([[76*s, 163], [91*s, 239], [85*s, 289], [72*s, 333], [100*s, 311],
            [115*s, 268], [105*s, 205]], kind === "molten" ? 0xff8c37 : steel, 3, side * 14);
          c.cord([[7*s, 246, 16*side], [45*s, 248, 16*side], [70*s, 280, 16*side],
            [62*s, 286, 16*side], [52*s, 274, 16*side]], 3.5, brass);
        }
      }
    }
    c.bead(0, 259, hammer ? 36 : 16, 14, brass);
    return c.finish();
  }
  const w = rapier ? 8 : knife ? 17 : 21;
  const tip = knife ? 205 : rapier ? 366 : 330;
  const edge = kind === "poison" ? 0xb7e895 : kind === "radiance" ? 0xffe8a4 : steel;
  for (const s of [-1, 1]) {
    c.panel([[0, 62], [s*w, 62], [s*w*.72, tip - 64], [0, tip]], s > 0 ? edge : 0x7687a6, 7);
    c.cord([[0, 52, 0], [s*34, 57, 0], [s*54, 47, 0], [s*62, 54, 0]], 7, brass);
    c.bead(64*s, 55, 0, 8, gilt);
    if (rapier) c.cord([[s*48, 56, 0], [s*61, 16, 15], [s*39, -27, 15], [0, -49, 0]], 4, gilt);
    c.panel([[-3, 67], [3, 67], [0, tip - 47]], iron, 1, s * 5.5, 0);
    c.bead(0, 56, s*7, 17, gilt);
    c.bead(0, 56, s*17, 11, kind === "poison" ? 0x2bab54 : 0x9d1725);
  }
  return c.finish();
}

export function shield(kind: string) {
  const c = carving(), kite = kind === "shield";
  const field = kind === "forge" ? 0x6b271e : kite ? 0x303751 : 0x305558;
  const outline: [number, number][] = [[0, 146], [-58, 121], [-119, 116], [-112, 2],
    [-87, -81], [-42, -132], [0, -165], [42, -132], [87, -81], [112, 2], [119, 116], [58, 121]];
  if (kite) {
    c.panel(outline, brass, 18, 0, 5);
    c.panel(outline.map(([x, y]) => [x * .9, y * .9]), field, 9, 14, 2);
  } else {
    c.add(new T.CylinderGeometry(134, 132, 24, 48).rotateX(Math.PI / 2), field);
    for (const r of [97, 118, 133]) c.inset(r, r === 133 ? 7 : 3, 13, brass);
  }
  for (let i = 0; i < 16; i++) {
    const a = i * Math.PI / 8, x = Math.sin(a), y = Math.cos(a);
    if (!kite) c.bead(108*x, 108*y, 13, 5, gilt);
    if (kite && i % 4) continue;
    const h = kite ? (i === 8 ? 136 : 104) : (i % 2 ? 66 : 94);
    c.panel([[27*x - 10*y, 27*y + 10*x], [h*x, h*y], [27*x + 10*y, 27*y - 10*x], [15*x, 15*y]],
      i % 2 ? brass : gilt, 5, 22);
  }
  c.inset(35, 5, 22, brass);
  c.bead(0, 0, 21, 29, steel);
  c.bead(0, 0, 43, 14, brass);
  return c.finish();
}

export function handbell() {
  const c = carving();
  c.shaft(8, -49, 40, leather);
  c.bead(0, 40, 0, 12, brass);
  const rim = [[0,-35],[17,-39],[32,-52],[37,-80],[48,-110],[65,-127],[64,-135],[52,-133],[35,-105],[22,-68],[0,-58]];
  c.add(new T.LatheGeometry(rim.map(([r,y]) => new T.Vector2(r,y)), 40), brass);
  for (const [r,y] of [[31,-54],[43,-98],[64,-129]]) {
    c.add(new T.TorusGeometry(r, 3, 6, 36).rotateX(Math.PI / 2), gilt, 0, y);
  }
  for (const s of [-1, 1]) c.bead(0, -82, s * 37, 9, iron);
  return c.finish();
}

export function clapper() {
  const c = carving();
  c.shaft(4, -74, 0, iron);
  c.bead(0, -82, 0, 15, steel);
  return c.finish();
}
