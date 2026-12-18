import type { Costume } from "../costume";
import type { Joint, Ring, Tailor } from "../tailor";
import { tuckSleeves } from "../trimmings";

export function gown({ loft, joint }: Tailor, fit: Costume, oracle: boolean, body: Joint[]) {
  const [chest, spine, hips] = body;
  const { waist, depth, shoulder, hem, span, train } = fit;
  const belt = fit.belt!;
  const mantle = joint("Mantle", hips, 0, 189, -46);
  const skirt = joint("Train", mantle, 0, 418, -62);
  const tail = joint("Hem", skirt, 0, 705, -91);
  const cloth = [mantle, skirt, tail];
  const width = shoulder + 1;
  const collarY = oracle ? 143 : 166;
  loft(body, [
    [collarY, 0, 30, 42], [175, 0, 44, 54], [191, 0, width*.9, 68],
    [210, 0, width, depth], [240, 0, width, depth+2, 3], [259, 0, width-4, depth+6, 6],
    [281, 0, width-7, depth+2, 6], [297, 0, waist+6, depth-1, 3],
    [324, 0, waist+1, depth-10, 1], [belt, 0, waist, depth-7, 2],
    [394, 0, waist+9, depth], [427, 0, waist+18, depth+1],
    [457, 0, waist+19, depth-1], [488, 0, waist+8, depth-8],
  ], { sides: 98, linedBodice: true, folds: .019 });
  loft([chest], [
    [collarY-10, 0, 40, 42, 7], [collarY-8, 0, 42, 45, 6], [collarY-4, 0, 40, 43, 5],
    [collarY+13, 0, 38, 50], [187, 0, 52, 59], [204, 0, 70, 72],
    [216, 0, 73, 78],
  ], { metal: .49, gap: .31, sides: 80, shape(p,a) { p.y += Math.cos(a) * 13; } });

  const panels: Ring[] = [], petticoat: Ring[] = [];
  for (let i = 0; i <= 39; i++) {
    const u = i / 39;
    const r = waist + 3 + (span-waist-3) * u ** .91;
    const front = depth + (oracle ? 56 : 65)*u;
    const back = depth + (train-depth)*u;
    const y = belt + u*(hem-belt);
    panels.push([y, 0, r, (front+back)/2, (front-back)/2]);
    petticoat.push([y, 0, r*(1-.17*u), (front+back)/2-10, (front-back)/2]);
  }
  // The gown is open over a second skirt. Gather both layers into
  // different-length cascades so the painted steps have real depth.
  for (let tier = 0; tier < 2; tier++) {
    const rings = tier ? panels : petticoat;
    loft(cloth, rings, {
      layer: tier ? "mantle" : "robe", sides: 160, folds: tier ? .051 : .073,
      aperture: tier ? i => .18 + (oracle ? .26 : .18) * i / 39 : undefined,
      shape(p, a, i) {
        const u = i/39;
        const front = Math.max(0,Math.cos(a));
        const corner = (tier ? 58 : 11) + Math.sin(9*a) * 11 + Math.sin(19*a) * 4;
        const rise = (tier ? 119 : 68) * front ** 4;
        p.y -= u ** 5 * (corner + rise + (oracle ? 0 : 56) * front);
        p.x += 4 * u * Math.cos(a*11 + u*5);
        tuckSleeves(p, fit);
      },
    });
  }
  // Satin sash around the waist, a repoussé clasp and a loose end.
  loft([spine], [[belt-26,0,waist,depth-8], [belt-20,0,waist+5,depth],
    [belt-9,0,waist+6,depth+1], [belt+9,0,waist+6,depth+1],
    [belt+22,0,waist+4,depth], [belt+25,0,waist,depth-5]],
  { folds: .04, shape(p,a) { p.y += 3*Math.sin(5*a); } });
  const sash: Ring[] = [];
  for (let i = 0; i <= 29; i++) {
    const u = i/29;
    sash.push([belt+u*434, 43+u*(oracle ? 23 : 55)+6*Math.sin(8*u), 12+16*u, 10, depth-3+53*u]);
  }
  loft(cloth, sash, { sides: 44, folds: .074, detail: 1, shape(p,a,i) {
    p.y -= (i/29)**3 * (38 + 26*Math.sin(a));
    p.z += 4*Math.cos(a*3);
  } });
  const brooch = (bone: Joint, x: number, y: number, z: number, r: number, d: number) => {
    const jewel: Ring[] = [];
    for (let i = 0; i <= 18; i++) {
      const a = Math.PI*i/18;
      jewel.push([y-r*Math.cos(a),x,1+r*Math.sin(a),1+d*Math.sin(a),z]);
    }
    loft([bone], jewel, { detail: 1, sides: 42, metal: .62 });
  };
  if (oracle) {
    brooch(chest, 4, 244, 85, 26, 14);
    brooch(spine, 44, 359, 67, 20, 9);
    for (const y of [282, 302, 328]) brooch(chest, 4, y, 84 - (y-282)*.38, 9, 6);
    // A narrow panel embroidered with the phases of the moon.
    loft(cloth, panels.map(([y, , ,d, z = 0], i) => [y,0,28+i*.31,9,z-d]), {
      sides: 44, folds: .035, layer: "hair",
      shape(p,a,i) { p.y -= (i/39)**4 * (148 + 71*Math.abs(Math.sin(a))); },
    });
  } else {
    brooch(chest, 0, 214, 74, 14, 8);
    brooch(spine, 44, 382, 69, 14, 9);
    // Each stoppered vial has a suspension ring above its glass body.
    for (const x of [-73,-47,-21]) {
      const y = 429 - (x+73)*.18;
      const z = 91 + x*.18;
      loft([hips], [[y-19,x,5,5,z-8], [y-13,x,8,8,z], [y-6,x,6,6,z+3],
        [y,x,9,9,z+3], [y+5,x,8,8,z+4], [y+10,x,12,10,z+6], [y+64,x,12,11,z+8],
        [y+69,x,11,11,z+8], [y+71,x,9,9,z+8]], { metal: .43, sides: 24, detail: 1 });
    }
  }
  return { skirt, tail };
}

export function capes(loft: Tailor["loft"], arm: Joint[], s: number, oracle: boolean) {
  const [collar, shoulder] = arm;
  const panels: Ring[] = oracle ? [
    [184,58,14,24], [191,79,26,59], [199,85,32,70], [222,88,33,77],
    [257,92,37,79], [281,96,39,84], [298,96,40,85],
    [311,96,37,83], [334,98,36,71], [366,106,35,62], [388,109,31,48],
  ] : [
    [199,63,15,21], [212,71,32,59], [224,86,39,77], [246,91,42,83],
    [267,94,43,86], [282,98,42,84], [301,103,40,87], [335,112,40,89],
    [367,119,39,92], [382,121,43,93], [389,124,44,93],
  ];
  for (const panel of panels) panel[1] *= s;
  loft([collar, shoulder], panels, {
    sides: 96, folds: oracle ? .047 : .03,
    shape(p,a,i) {
      const edge = Math.sin(a)*s;
      const extent = i/10;
      p.y += (edge-1) * extent * (oracle ? 44 : 57);
      p.y += extent**6 * 4*Math.cos(19*a);
      p.z -= 7*Math.cos(a*3);
    },
  });
  if (!oracle) {
    // A scalloped fur collar overlaps the upper edge of the wing.
    loft([collar, shoulder], [[190,s*58,11,26], [203,s*71,35,64], [224,s*87,42,79],
      [246,s*92,43,86], [267,s*94,40,83], [278,s*102,29,80]], {
      sides: 86, folds: .109, shape(p,a,i) {
        p.y += i*(4*s*Math.sin(a) + 2*Math.sin(a*21) - 2);
      },
    });
  }
}
