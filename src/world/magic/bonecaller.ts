import type { Joint, Ring, Tailor } from "../tailor";

export function boneHood({ loft, joint }: Tailor, head: Joint, neck: Joint) {
  // Recess the back of the hood into the space behind the cheekbones.
  loft([head, neck], [[80,0,28,32], [110,0,43,42], [142,0,51,37,-5],
    [179,0,61,46,-8], [214,0,52,62]], {
    sides: 60, metal: .02, texel(p,a) { return [264+Math.sin(a)*5, 144+Math.min(32,p.y*.09)]; },
  });
  const opening: Ring[] = [
    [61,0,16,24], [72,0,39,46,2], [84,0,51,61,2], [96,0,55,68,4],
    [124,0,58,71,6], [152,0,65,78,6], [169,0,79,87,5],
    [181,0,81,89,5], [199,0,67,83,4], [232,0,59,84],
  ];
  const edge = joint("Hood", neck, 0, 180, -16);
  loft([head, neck, edge], opening, {
    aperture: i => [.02,.04,.17,.4,.68,.71,.73,.74,.71,.69][i],
    folds: .062, sides: 108,
  });
  // Lower teeth, jawbone and the two hinged branches leading to the
  // temples articulate when he calls the spirits out of their vaults.
  const jaw = joint("Jaw", head, 0, 144, 22);
  for (const s of [-1,1]) {
    loft([jaw], [[136,s*26,4,6,27], [146,s*26,4,7,25],
      [159,s*24,4,8,29], [165,s*19,6,14,37], [169,s*13,6,10,46]],
    { detail: 1, sides: 22, metal: .03 });
  }
  loft([jaw], [[151,0,17,10,52], [155,0,19,11,53], [161,0,20,12,51],
    [165,0,20,15,50], [171,0,12,13,52], [173,0,5,6,56]], { sides: 50, metal: .05 });
  for (let i = -3; i <= 3; i++) {
    const z = 62 - i*i*.58;
    loft([jaw], [[152,i*4.2,1.8,1.9,z],[158,i*4.2,2.2,2.6,z],[161,i*4.2,1.6,2,z]],
      { detail: 1, sides: 12, metal: .09 });
  }

  // Pierced gothic spires alternate in height around the circlet. A
  // separate stone sits proud of the large front lancet.
  loft([head], [[62,0,54,58], [69,0,58,61], [74,0,58,61],
    [78,0,56,60], [83,0,58,62], [89,0,55,59], [94,0,54,57]],
  { sides: 92, metal: .87, shape(p,a) { p.y += 5 * Math.sin(a)**2; } });
  for (let i = 0; i < 10; i++) {
    const a = 2*Math.PI*i/10;
    const x = Math.sin(a)*56, z = Math.cos(a)*58;
    const centre = i%5 === 0;
    const y = centre ? 5 : Math.abs(x) < 40 ? 21 : 33;
    const width = centre ? 15 : 9;
    const point: Ring[] = [
      [y,x*1.08,.6,1,z*1.05], [y+7,x*1.07,2,3,z*1.05],
      [y+20,x*1.05,width*.79,4,z*1.04], [y+26,x*1.04,width,6,z*1.03],
      [64,x,width,6,z], [75,x,width+2,6,z],
    ];
    loft([head], point, {
      sides: 26, metal: .88,
      shape(p,b,j) {
        const [,cx,r,d,cz=0] = point[j];
        const w = r*Math.sin(b), length = d*Math.cos(b);
        p.x = cx + w*Math.cos(a) + length*Math.sin(a);
        p.z = cz - w*Math.sin(a) + length*Math.cos(a);
      },
    });
  }
  loft([head], [[39,0,2,2,65],[48,0,9,6,66],[56,0,11,9,66],[64,0,9,6,66],[74,0,2,2,64]],
    { detail: 1, metal: .81, sides: 36 });
}

export function cathedralArmour(loft: Tailor["loft"], arm: Joint[], s: number) {
  const [collar, upper] = arm;
  const x = upper.x;
  for (let i = 0; i < 3; i++) {
    const y = 181 + 36*i;
    loft([collar, upper], [[y,x-s*29,6,24], [y+17,x-s*14,27,56],
      [y+42,x,43,72], [y+68,x+s*7,50,82], [y+74,x+s*8,54,87],
      [y+79,x+s*8,51,83]], {
      sides: 86, metal: .81, shape(p,a,j) {
        p.y += j*(s*4.2*Math.sin(a) + 1.7*Math.cos(5*a));
      },
    });
  }
  if (s > 0) return;
  const skull: Ring[] = [
    [183,-108,11,19,14], [191,-111,32,47,21], [205,-112,44,64,22],
    [225,-117,42,69,27], [242,-124,33,64,32], [258,-133,27,55,32],
    [277,-140,18,43,34], [293,-145,11,29,33], [319,-148,4,11,42],
  ];
  loft([upper], skull, { metal: .09, detail: .57, sides: 58 });
  // Curve the ram horn around the outside of the shoulder.
  const rings: Ring[] = [];
  for (let i = 0; i <= 41; i++) {
    const u = i/41, a = 5.3*u - .38;
    const r = 21*(1-u) + .6;
    rings.push([221 - 37*Math.sin(a), -98 - 76*u, r, r, 37*Math.cos(a)]);
  }
  loft([upper], rings, {
    sides: 22, metal: .17,
    shape(p,b,i) {
      const a = 5.3*i/41-.38;
      const [y,x,r,,z=0] = rings[i];
      p.x = x + r*Math.sin(b);
      p.y = y - r*Math.sin(a)*Math.cos(b);
      p.z = z + r*Math.cos(a)*Math.cos(b);
    },
  });
}
