import type { Joint, Ring, Tailor } from "./tailor";

/** The Wayfinder's asymmetric hat is wide enough to see the underside
 * of the brim even from the front. Keep the leather attached as he turns. */
export function travellerHat({ loft, joint }: Tailor, head: Joint) {
  const skull = [head];
  // Crown, brocade band and folded felt around the head.
  loft(skull, [
    [15, 0, 13, 18], [17, 0, 23, 29], [22, 0, 30, 35],
    [31, 0, 34, 42], [42, 0, 37, 46], [54, 0, 41, 50],
    [62, 0, 44, 52], [76, 0, 48, 54], [84, 0, 48, 54],
  ], {
    sides: 108, folds: 0.035,
    shape(p, a, row) {
      p.y -= (0.14 * p.x + 0.19 * p.z) * (row / 8) ** 2;
      p.z += Math.sin(5 * a) * 1.1;
    },
    texel(_, a, row) {
      return [338 + Math.sin(a * 2) * (row < 2 ? 10 : 24), [19, 21, 24, 30, 38, 42, 43, 54, 57][row]];
    },
  });
  loft(skull, [
    [56, 0, 42, 51], [57, 0, 43, 52], [61, 0, 44, 53],
    [67, 0, 46, 55], [72, 0, 48, 56], [73, 0, 47, 55],
  ], {
    sides: 144, metal: 0.6,
    shape(p) { p.y -= 0.155 * p.x + 0.207 * p.z; },
    texel(_, a, row) { return [340 + Math.sin(4 * a) * 23, [43, 44, 48, 53, 57, 59][row]]; },
  });

  // Sweep leather from the back brim, binding and underside along the curl.
  // Each swatch is opaque in the source, including at grazing angles.
  loft(skull, [
    [79, 0, 39, 46], [81, 0, 48, 53], [83, 0, 62, 65, 3],
    [86, 0, 75, 76, 6], [89, 0, 88, 89, 10], [90, 0, 100, 99, 13],
    [89, 0, 103, 102, 14], [90, 0, 104, 103, 14], [92, 0, 104, 103, 14],
    [93, 0, 103, 102, 14], [94, 0, 98, 97, 13], [93, 0, 85, 86, 10],
    [90, 0, 71, 74, 6], [88, 0, 57, 60, 3], [84, 0, 39, 46],
  ], {
    sides: 176, gap: 0.0001, metal: 0.19,
    shape(p, a) {
      p.y -= 0.166 * p.x + 0.224 * p.z + Math.cos(2 * a) * 1.8;
    },
    texel(_, a, row) {
      if (row < 7) return [1131 + Math.sin(a * 9) * 15, 65 + row * 5];
      if (row <= 8) return [1216 + Math.cos(a * 11) * 19, 111.5 + (row - 7)];
      return [265 + Math.cos(a * 10) * 17, 120 - (row - 9) * 4.2];
    },
  });

  // Two vanes and a shorter trailing feather, each attached to the pin.
  const plume = joint("Plume", head, -38, 55, 34);
  const feathers = [
    [[-36, 56, 4], [-48, 35, 13], [-64, 23, 15], [-83, 21, 15], [-101, 22, 13], [-120, 23, 9], [-139, 28, 4], [-151, 36, 0.6]],
    [[-36, 55, 5], [-52, 51, 11], [-70, 50, 14], [-90, 55, 12], [-109, 64, 10], [-122, 73, 7], [-132, 85, 3], [-139, 96, 0.5]],
    [[-35, 54, 3], [-50, 59, 7], [-69, 64, 8], [-85, 68, 6], [-95, 77, 3], [-102, 83, 0.5]],
  ];
  for (const [i, points] of feathers.entries()) {
    const rings: Ring[] = points.map(([x, y, width], k) => {
      const u = k / (points.length - 1);
      const sweep = 36 - 4 * i - (65 + 28 * i) * u + (23 - 21 * i) * Math.sin(Math.PI * u);
      return [y, x, width, width * 0.34, sweep];
    });
    loft([plume], rings, {
      sides: 24, metal: 0.04, folds: 0.05,
      shape(p, a, k) {
        const dy = Math.sin(a) * rings[k][2];
        p.x = rings[k][1] - dy * (i ? 0.3 : 0.15);
        p.y += dy;
      },
      texel(_, a, k) {
        const [x, y, width] = points[k];
        return [336 + x, y + Math.sin(a) * width * 0.81];
      },
    });
  }
  loft(skull, [
    [45, -38, 3, 4, 35], [51, -39, 10, 9, 36], [57, -40, 12, 11, 37],
    [63, -41, 10, 9, 38], [69, -42, 3, 3, 39],
  ], { sides: 40, metal: 0.89, texel(p) { return [336 + p.x, p.y]; } });
  return { plume, braid: undefined };
}
