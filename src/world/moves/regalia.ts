import * as T from "three";
import { brass, carving, gilt, iron, leather, steel } from "./carving";
import { tau } from "./trails";

export function spyglass() {
  const c = carving();
  for (let i = 0; i < 3; i++) {
    const r = 15 + i*5, h = 50*i;
    c.shaft(r, h, h+51, i === 1 ? leather : 0x62402b);
    c.shaft(r+3, h, h+8, brass);
    c.shaft(r+2, h+41, h+50, gilt);
  }
  c.shaft(21, 150, 153, 0x305d8d);
  return c.finish();
}

export function compass() {
  const c = carving();
  c.add(new T.CylinderGeometry(65, 62, 18, 48).rotateX(Math.PI/2), iron);
  c.inset(67, 6, 6, brass);
  c.inset(59, 2, 11, gilt);
  c.inset(41, 2, 12, brass);
  for (let i = 0; i < 16; i++) {
    const a = i*tau/16, x = Math.sin(a), y = Math.cos(a), r = i%2 ? 31 : i%4 ? 45 : 56;
    c.panel([[10*x-y*7,10*y+x*7],[x*r,y*r],[10*x+y*7,10*y-x*7]], i%4 ? brass : gilt, 2, 13, .4);
  }
  c.bead(0, 0, 16, 11, gilt);
  return c.finish();
}

export function needle() {
  const c = carving();
  c.panel([[-9, 0],[0, 59],[9, 0]], 0xe32e37, 4);
  c.panel([[-9, 0],[0, -56],[9, 0]], steel, 4);
  c.bead(0, 0, 2, 7, gilt);
  return c.finish();
}

export function crescent() {
  const c = carving();
  const curve: [number, number][] = [];
  for (let i=0; i<=32; i++) {
    const a = 1.04 + (tau-2.08) * i/32;
    curve.push([74*Math.cos(a), 74*Math.sin(a)]);
  }
  for (let i=1; i<32; i++) {
    const a = Math.PI * (i/32 + .5);
    curve.push([38 + 65*Math.cos(a), -64*Math.sin(a)]);
  }
  c.panel(curve, gilt, 10, 0, 2);
  for (let i=-3; i<=3; i++) {
    const a = i*.39;
    c.bead(-51*Math.cos(a), 54*Math.sin(a), 8, i%2 ? 4 : 7, i%2 ? brass : 0x448dc7);
  }
  return c.finish();
}

export function crown(kind: string) {
  const c = carving(), ice = kind === "winter", bone = kind === "halo";
  const metal = ice ? 0xb3f1ff : bone ? 0xe6d9bd : brass;
  const gem = ice ? 0x469ddb : bone ? 0xa57b53 : 0xda1541;
  if (bone) {
    c.inset(112, 6, 0, metal);
    c.inset(94, 4, 0, brass);
    for (let j=0; j<28; j++) {
      const a = j*tau/28, x = Math.sin(a), y = Math.cos(a), h = j%2 ? 60 : 97;
      c.add(new T.ConeGeometry(9, h, 5), metal, x*(110+h/2), y*(110+h/2), 0, -a);
      c.bead(111*x, 111*y, 0, j%2 ? 9 : 14, metal);
      c.bead(96*x, 96*y, 4, 5, gem);
    }
  } else {
    for (const y of [0,17]) c.add(new T.TorusGeometry(79, 5, 6, 48).rotateX(Math.PI/2), metal, 0, y);
    for (let j=0; j<12; j++) {
      const a = j*tau/12, x = Math.sin(a), z = Math.cos(a), h = j%2 ? 37 : 77;
      c.add(new T.ConeGeometry(14, h, 5).rotateX(.25).rotateY(a), metal, 84*x, h*.5+9, 84*z);
      c.bead(82*x, 11, 82*z, 12, metal);
      c.bead(90*x, 12, 90*z, 9, gem);
    }
  }
  return c.finish();
}

// A curved petal rolls outward at the lip. Different whorls overlap, so
// there is a recognisable bud and calyx from the side as well as above.
export function flower(magic: boolean) {
  const c = carving();
  for (let k=0; k<24; k++) {
    const a = k*2.4, layer = Math.floor(k / 8), r = 19 + 15 * layer;
    const g = new T.SphereGeometry(1, 12, 10).scale(14+6*layer, 20+4*layer, 4);
    const v = g.attributes.position;
    for (let i=0; i<v.count; i++) {
      const u = v.getY(i)/29;
      v.setZ(i, v.getZ(i) + 9*u*u - .017*v.getX(i)**2);
    }
    g.computeVertexNormals();
    g.rotateX(layer*.45 + .21).translate(0, 14 - layer*8, r*.63).rotateY(a);
    const petal = magic ? [0xf6edc2, 0xff96ce, 0xd452b0] : [0xff394d, 0xbf142d, 0x82092d];
    c.add(g, petal[layer]);
  }
  c.bead(0, 27, 0, 10, magic ? gilt : 0xf7894b);
  return c.finish();
}

export function stem() {
  const c = carving();
  c.shaft(4, -68, 97, 0x488852);
  for (const s of [-1,1]) {
    c.panel([[0, 26], [s*11, 58], [s*53, 72], [s*31, 41]], 0x23653f, 3);
    c.cord([[1,26,4],[s*23,49,4],[s*46,66,4]], 1.6, 0x7bc880);
  }
  return c.finish();
}

export function fanSlat() {
  const c = carving();
  c.panel([[-6,21],[-19,165],[0,174],[19,165],[6,21]], 0x8b142c, 2);
  c.panel([[-18,158],[0,166],[18,158],[17,143],[0,151],[-17,143]], brass, 2, 3);
  c.panel([[-11,105],[0,78],[11,105],[0,137]], 0x29162b, 2, 3);
  c.shaft(3.8, -6, 162, gilt);
  c.bead(0, 112, 4, 5, gilt);
  return c.finish();
}
