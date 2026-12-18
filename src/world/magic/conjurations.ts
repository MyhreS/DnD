import * as T from "three";
import { brass, carving, gilt, iron } from "../moves/carving";

export function lantern() {
  const c = carving();
  c.add(new T.OctahedronGeometry(23).scale(1,1.67,1), 0x91f280);
  for (let j=0; j<4; j++) {
    const x = 26 * Math.sin(j*Math.PI/2), z = 26 * Math.cos(j*Math.PI/2);
    c.cord([[0,39,0], [x,8,z], [x,-7,z], [0,-39,0]], 3, brass);
  }
  c.shaft(12,30,43,gilt,5);
  c.shaft(4,-49,-29,brass,12);
  c.add(new T.TorusGeometry(9,2.6,6,16),gilt,0,50);
  c.bead(0,-52,0,6,0xffda60);
  return c.finish();
}

export function leaf() {
  const c = carving();
  c.panel([[0,0],[-12,24],[-11,41],[0,60],[14,36],[12,19]],0x44a96a,2);
  c.shaft(1.5,0,56,0xddea5b);
  return c.finish();
}

// Individual phalanges curl beyond the edge of a grave gate.
export function revenant() {
  const c = carving(), bone = 0xefe0cc;
  for (const s of [-1,1]) {
    c.cord([[14*s,-42,0],[9*s,62,0],[9*s,113,9]], 8, bone);
    c.bead(9*s,109,9,13,bone);
  }
  for (let i=0; i<5; i++) {
    const x = (i-2)*14, h = 58 - (i-2)**2*5;
    const dx = i === 0 ? -1.42 : (i-2)*.08;
    const row: [number,number,number][] = [
      [x*.49,114,9], [x,113+h,12], [x+dx*17,124+h*1.41,18],
      [x+dx*22,129+h*1.59,29], [x+dx*19,125+h*1.61,43],
    ];
    for (const [j,v] of row.entries()) {
      if (j<4) c.cord([v,row[j+1]],j>1?4:5,bone);
      c.bead(...v, j<3 ? 6.4 : 4.5, bone);
    }
  }
  c.shaft(21,72,85,iron);
  c.shaft(23,79,83,brass);
  return c.finish();
}

export function crystal() {
  const c = carving();
  c.add(new T.CylinderGeometry(.93,.48,.63,6,1,true).translate(0,.315,0),0x5ecbfa);
  c.add(new T.ConeGeometry(.93,.37,6).translate(0,.815,0),0xc7ffff);
  c.add(new T.ConeGeometry(.48,.11,6).rotateX(Math.PI).translate(0,-.055,0),0x348ce0);
  return c.finish();
}
