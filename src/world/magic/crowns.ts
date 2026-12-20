import { CatmullRomCurve3, Vector3 } from "three";
import type { Joint, Ring, Tailor } from "../tailor";

export function moonCrown({ joint, loft }: Tailor, head: Joint, neck: Joint) {
  // The ivory horns follow circular arcs. Leave the opening to either side
  // of the braids clear all the way through a profile turn.
  for (const s of [-1, 1]) {
    const horn: Ring[] = [
      [6, 26, .6, .6, -8], [11, 36, 2, 3, -11], [18, 45, 4, 5, -13],
      [29, 54, 5, 6, -12], [39, 59, 6, 7, -9], [50, 61, 7, 10, -4],
      [64, 60, 9, 13, 3], [78, 54, 12, 16, 9], [90, 48, 10, 14, 14],
      [96, 44, 6, 10, 17],
    ];
    for (const ring of horn) ring[1] *= s;
    loft([head], horn, { metal: .68, sides: 40 });
    const earring = joint(s < 0 ? "RightEarring" : "LeftEarring", head, s * 38, 111, 20);
    const x = s * 37;
    loft([earring], [
      [110, x, 2, 2, 20], [119, x, 2.4, 2, 22], [124, x, 1, 1, 24],
      [128, x, 3, 3, 24], [131, x, 1.5, 2, 24], [136, x, 6, 5, 24],
      [141, x, 4, 5, 24], [146, x, 1, 1, 24], [154, x, 1, 1, 24],
      [158, x, 3, 3, 24], [163, x, 1, 1, 24],
    ], { detail: 1, metal: .92, sides: 20 });
  }
  loft([head], [[43, 0, 47, 55, 6], [46, 0, 50, 58, 6], [52, 0, 53, 58, 6],
    [57, 0, 52, 56, 6], [60, 0, 49, 55, 6]], {
    metal: .88, sides: 104,
    shape(p, a) { p.y += 14 * Math.sin(a) ** 2 + 10 * Math.max(0, Math.cos(a)) ** 40; },
  });
  loft([head], [[43, 1, 1, 1, 62], [48, 1, 6, 5, 63],
    [54, 1, 7, 6, 65], [61, 1, 5, 4, 64], [66, 1, 1, 1, 61]],
  { detail: 1, metal: .88, sides: 28 });

  // A gathered veil pinned to the knot behind the crown. Its lower pleats
  // lag behind the head and lift as the moon rises.
  const veil = joint("Veil", neck, 0, 138, -52);
  const hem = joint("VeilHem", veil, 0, 180, -86);
  const rows: Ring[] = [];
  for (let i = 0; i <= 32; i++) {
    const t = i / 32;
    rows.push([72 + t*275, 0, 33 + 86 * t ** .75, 35 + 24*t, -21 - 1.4 * i]);
  }
  loft([head, veil, hem], rows, {
    layer: "hair", sides: 132, folds: .052, gap: 1.13,
    shape(p, a, i) {
      p.y -= (i/32) ** 3 * (15 + 39 * Math.sin(a) ** 2 + 6 * Math.cos(a*9));
      p.x *= 1 + .03 * Math.sin(a * 16 + i / 9);
      p.z += 6 * Math.cos(a) ** 2;
    },
  });
}

function witchHat({ loft }: Tailor, head: Joint) {
  // Bend the crown along its centreline, including the fold where the tip
  // doubles back down. Cross sections follow the tangent through the bend.
  const path = new CatmullRomCurve3([
    [0, 105, 0], [0, 79, -4], [4, 60, -15], [13, 40, -36], [36, 30, -61],
    [58, 20, -86], [76, 31, -107], [94, 43, -124], [103, 63, -136], [119, 89, -146],
  ].map(([x,y,z]) => new Vector3(x,y,z)));
  const widths = [62, 57, 48, 38, 23, 17, 14, 10, 6, .5];
  const rows: Ring[] = [];
  const frames: { pivot: Vector3; u: Vector3; v: Vector3 }[] = [];
  for (let i = 0; i <= 54; i++) {
    const t = i / 54;
    const tangent = path.getTangent(t);
    const u = tangent.clone().cross(new Vector3(0, 0, 1)).normalize();
    const v = u.clone().cross(tangent);
    frames.push({ pivot: path.getPoint(t), u, v });
    const j = Math.min(widths.length-2, Math.floor(i/6));
    const r = widths[j] + (widths[j+1]-widths[j]) * (i/6-j);
    rows.push([i,0,r,r]);
  }
  loft([head], rows, {
    sides: 68, metal: .06,
    shape(p, a, i) {
      const { pivot, u, v } = frames[i];
      const crease = .058 * Math.sin(18*a + i*.5) + .09 * Math.cos(i*1.7 + 3*a);
      const r = rows[i][2] * (1 + crease);
      p.copy(pivot).addScaledVector(u, r*Math.sin(a)).addScaledVector(v, r*Math.cos(a));
      p.y = Math.max(4, p.y);
    },
  });
  // A rolled lip around a tilted, slightly warped felt brim.
  loft([head], [[97,0,47,53], [98,0,72,74], [101,-2,99,99], [106,-5,133,116],
    [108,-5,143,124], [111,-5,144,126], [113,-5,141,125],
    [111,-5,113,106], [109,-2,94,92], [107,0,48,52]], {
    sides: 146, metal: .18, layer: "solid",
    // Above and below the rim, keep the felt clear of the painted
    // forehead and silver hair as the brim turns edge-on.
    texel(p,a,i) {
      if (i < 6) return [1238 + 49*Math.sin(a*2) + p.x*.21, 146 + (i-2)*3 + 4*Math.cos(a*7)];
      return [181+12*Math.sin(a*4) + i, 127 + 8*Math.cos(a) + 3*Math.sin(a*9)];
    },
    shape(p,a) {
      p.y += 18 + .118*p.x - .316*p.z + 5*Math.sin(3*a-.9) + 3*Math.cos(5*a);
    },
  });
  // Thorn-wrapped band and the brooch between its wings.
  loft([head], [[51,0,47,55,-14], [58,0,53,59,-10], [72,0,64,64,-6],
    [83,0,67,70,-3], [87,0,64,68]], {
    sides: 96, metal: .5,
    shape(p) { p.y += 17 + p.x*.15 - p.z*.29; },
  });
  for (const s of [-1,1]) loft([head], [[45,s*19,2,1,52], [49,s*15,8,4,52], [56,s*11,9,6,57],
    [64,s*8,6,6,62], [71,s*9,6,5,61], [74,s*12,1,1,63]], { detail: 1, metal: .52, sides: 32 });
}

export function witchesHair(cut: Tailor, head: Joint, neck: Joint) {
  witchHat(cut, head);
  const { joint, loft } = cut;
  for (const s of [-1,1]) {
    const lock = joint(s < 0 ? "RightCurl" : "LeftCurl", neck, s*44, 131, 24);
    for (let j = 0; j < 8; j++) {
      const tress: Ring[] = [];
      for (let i = 0; i <= 30; i++) {
        const u = i / 30;
        const a = u*14 + j*.33;
        const w = (.7 + .3 * Math.sin(a)) * (1-u**5) + .028;
        const x = 32 + j*2.5 + 12*Math.sin(2.5*u) + 3*Math.sin(a);
        const z = 8 - j*5 + 20*u + 52*Math.max(0, (u-.44)/.56)**1.5 + 6*Math.cos(a);
        tress.push([82 + u*(159+5*j), x*s, 8*w, 10*w, z]);
      }
      loft([head, lock], tress, {
        layer: "solid", sides: 14, metal: .06, folds: .13,
        texel(p,a) {
          const wave = Math.sin(p.y*.081 + j*.32);
          return [294 + s*(43 + j*.94 + wave*3 + Math.sin(a)*5), Math.min(236, 111 + (p.y-82)*.72)];
        },
      });
    }
  }
  const waves: Ring[] = [];
  for (let i = 0; i <= 30; i++) {
    const u = i / 30;
    waves.push([94 + 295*u, 8*Math.sin(11*u), 52 + 28*Math.sin(Math.PI*u) - 31*u*u, 47-18*u, -38 - 68*u]);
  }
  const ends = joint("Hair", neck, 0, 202, -59);
  loft([head, neck, ends], waves, {
    layer: "hair", sides: 82, folds: .105,
    shape(p,a,i) {
      p.x += 5*Math.cos(i*.73 + a*7);
      p.y -= (i/30)**4 * (28 + 27*Math.sin(7*a));
    },
  });
}
