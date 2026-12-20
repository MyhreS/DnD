import type { Joint, Ring, Tailor } from "../tailor";

// Each tine has a different depth and curvature. The colour comes from
// the pith of the corresponding painted branch, extending to its icy tip.
const branches: Ring[][] = [
  [[9,39,.4,.4,22], [17,45,2,2,19], [29,53,3,4,13], [42,60,4,5,7],
    [52,62,5,5,6], [64,59,6,6,7], [77,51,6,7,9], [88,41,7,7,12], [97,38,6,6,13]],
  [[7,78,.6,.6,-54], [14,82,1.9,2,-54], [24,86,3,3,-50], [34,86,4,4,-43],
    [41,83,4,4,-34], [47,74,5,5,-19], [53,65,5,5,-2], [59,61,4,4,5]],
  [[36,32,.4,.4,16], [43,34,1.4,2,18], [49,39,2,3,19], [54,48,3,3,19],
    [59,53,3.4,4,16], [70,55,4,4,10]],
  [[44,100,.5,.5,-60], [53,97,2,2,-56], [61,92,3.4,4,-47], [67,82,4,4,-33],
    [69,70,4,5,-19], [72,61,4,4,0], [78,52,4,4,10]],
];

export function frostthorn({ joint, loft }: Tailor, head: Joint, neck: Joint) {
  for (const s of [-1,1]) {
    for (const tine of branches) {
      const rings = tine.map(([y,x,r,d,z]): Ring => [y/1.016, x*s, r, d, z]);
      loft([head], rings, {
        layer: "solid", sides: 20, folds: .12, metal: .45,
        texel(_,a,i) {
          const [y,x,w] = tine[i];
          return [337+s*(x+Math.sin(a)*w*.68),y];
        },
      });
    }
    // Long swept ears with a silver pendant below each lobe.
    loft([head], [[104,66*s,1,1,-14], [112,55*s,7,5,-9],
      [122,47*s,9,6,-2], [132,37*s,7,6,3], [141,34*s,3,3,4]], { detail: .86, metal: .06, sides: 28 });
    loft([head], [[133,35*s,2,2,11],[142,35*s,1,1,13],
      [149,35*s,3,3,15],[158,35*s,1,1,17]], { sides: 16, metal: .91, detail: 1 });
    // Interlaced ropes follow the jaw down over the front of the coat.
    const knot = joint(s < 0 ? "RightPlait" : "LeftPlait", neck, 43*s, 174, 44);
    for (let j = 0; j < 3; j++) {
      const rope: Ring[] = [];
      for (let i = 0; i <= 50; i++) {
        const u = i/50, a = i*.76 + j*2*Math.PI/3;
        const x = (38+16*Math.sin(Math.PI*u*.55)+5*Math.sin(a))*s;
        const z = 17+61*Math.sin(u*Math.PI*.6)+4.2*Math.cos(a);
        rope.push([131 + 153*u,x,6.9,6.8,z]);
      }
      loft([head,knot], rope, {
        sides: 12, layer: "solid", metal: .12,
        texel(p,a,i) {
          const u = i/50, v = Math.sin(a);
          return [337+s*(38+18*Math.sin(Math.PI*u*.55)+v*5),p.y*1.016];
        },
      });
    }
    const x = s*55;
    loft([knot], [[278,x,8,7,77], [282,x,6,6,77], [288,x,6,6,76],
      [294,x,5,5,75], [303,x,10,9,74], [316,x,8,8,71], [329,x+s*2,3,4,70],
      [342,x-s*2,1,1,69]], { detail: 1, folds: .1, metal: .35, sides: 27 });
  }
  const hair: Ring[] = [];
  for (let i=0; i<=38; i++) {
    const u = i/38;
    hair.push([96+291*u, 6*Math.sin(i*.35), 44+29*Math.sin(3.4*u)-11*u, 32+24*u,-21-53*u]);
  }
  const ends = joint("Hair", neck, 0, 205, -52);
  loft([head, neck, ends], hair, {
    layer: "hair", folds: .13, sides: 104,
    shape(p,a,i) {
      p.x += 8*Math.sin(i*.44+6*a);
      p.z -= 6*Math.sin(i*.5+4*a);
      p.y -= (i/38)**3 * (42+21*Math.cos(6*a)+18*Math.sin(17*a));
    },
  });
}

export function ermine(loft: Tailor["loft"], [clavicle, upper]: Joint[], s: number) {
  const trim: Ring[] = [
    [173,64,16,24], [184,78,32,61], [202,91,48,76], [228,99,62,90],
    [255,107,64,96], [282,112,58,90], [309,121,44,73], [341,129,34,53],
  ];
  for (const ring of trim) ring[1] *= s;
  loft([clavicle,upper], trim, {
    folds: .072, sides: 102, metal: .01,
    shape(p,a,i) {
      p.y += i*(Math.sin(a)*s-1)*4.9;
      p.y += (i/7)**2 * (7*Math.sin(29*a) + 4*Math.cos(37*a));
    },
  });
  // Dark fur tufts divide the collar into overlapping layers of ermine.
  for (let i=0; i<13; i++) {
    const a = .17+Math.PI*i/13;
    const x = s*(97+53*Math.sin(a)), z = 86*Math.cos(a);
    const y = 197 + (i%3)*13;
    loft([upper], [[y,x*.87,5,7,z*.75], [y+23,x,16,17,z],
      [y+47,x+s*6,13,12,z*1.04], [y+79,x+s*12,1,3,z*1.08]], { sides: 14, folds: .13 });
  }
}
