import type { Joint, Ring, Tailor } from "../tailor";

// Individual metacarpals leave spaces between the bones. Use one narrow
// strip of clean ivory for the sides hidden in the turnaround.
function bone(loft: Tailor["loft"], chain: Joint[], rings: Ring[]) {
  loft(chain, rings, {
    layer: "solid", metal: .12, sides: 16,
    texel(p,a,i) {
      const u = i/(rings.length-1);
      return [130 + 2.84*Math.sin(a), 493 + 37*u + .5*Math.sin(.8*p.y)];
    },
  });
}

export function wristBones(loft: Tailor["loft"], hand: Joint, x: number, y: number, s: number) {
  bone(loft,[hand],[[y-8,x,11,16,40],[y+3,x,12,18,41],[y+12,x,10,16,44],[y+17,x,9,15,47]]);
  for (let i=0;i<5;i++) {
    const z = 55 + (i === 0 ? 23 : (2.5-i)*12);
    const dx = i === 0 ? x - 12*s : x+6*s;
    const end = y+(i === 0 ? 17 : 38);
    bone(loft,[hand],[[y+3,x,6,5,41+.3*(z-55)], [y+9,x+2*s,6,6,43+.5*(z-55)],
      [y+13,x+3*s,4,4,46+.65*(z-55)], [end-5,dx,4,4,z],
      [end-2,dx,6,6,z],[end+1,dx,5,5,z]]);
  }
}

export function phalanges(loft: Tailor["loft"], digits: Joint[], x: number, y: number, z: number,
  s: number, length: number, finger: number) {
  const joints = [0,.43,.74,1];
  const profile = finger ? [0,-3,-10,-18] : [0,-3,-6,-9];
  for (let k=0; k<3; k++) {
    const rows: Ring[] = [];
    for (const [u,r] of [[0,5.3],[.14,5.7],[.36,3.6],[.72,3.5],[.9,4.8],[1,4.4]]) {
      const d = (1-u)*joints[k] + u*joints[k+1];
      const dx = profile[k]*(1-u) + profile[k+1]*u;
      const taper = (k === 2 ? 1-.86*u : 1)*(1-k*.07);
      rows.push([y+d*length,x+s*dx,r*taper,r*taper,z]);
    }
    bone(loft,digits,rows);
  }
  if (finger === 3) {
    loft(digits, [[y+4,x,6,7,z],[y+7,x,8,8,z],[y+12,x,9,8,z],[y+17,x-s*2,6,7,z]], {
      layer: "solid", metal: .91, sides: 26, texel(_,a,i) { return [121+Math.sin(a)*6,535+i*4]; },
    });
  }
}
