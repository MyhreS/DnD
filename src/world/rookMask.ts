import type { Joint, Ring, Tailor } from "./tailor";

// Height, hood radius, half of the opening, lip depth and nape depth.
// The hood opens along the embroidered edge above the goggles, then
// falls all the way around the mask and gathers again under the chin.
const hood = [
  [9, 2, 0, -56, 65], [12, 6, 0, -14, 62], [16, 11, 0, 15, 58],
  [23, 19, 0, 32, 55], [30, 28, 0, 45, 51], [38, 36, 0, 56, 47],
  [46, 41, 0, 66, 46], [51, 43, 0, 72, 46], [55, 44, 0, 75, 47],
  [59, 46, 12, 65, 48], [65, 48, 22, 53, 50], [72, 50, 30, 43, 53],
  [80, 54, 37, 34, 55], [88, 56, 41, 27, 55], [96, 59, 45, 23, 55],
  [106, 63, 51, 20, 59], [116, 67, 60, 19, 67], [124, 68, 64, 20, 69],
  [132, 67, 62, 22, 62], [140, 63, 56, 29, 65], [147, 61, 44, 39, 68],
  [153, 61, 31, 48, 70], [166, 72, 10, 60, 77],
];

// The beak hooks down from the bridge. Its underside is visible in
// profile, including a gap all the way to the pointed tip.
const beak = [
  [56, 6, 48, 33], [61, 14, 57, 32], [67, 19, 65, 34], [77, 18, 69, 35],
  [85, 16, 73, 38], [92, 25, 80, 39], [98, 27, 85, 43], [104, 25, 90, 47],
  [111, 21, 96, 49], [117, 18, 100, 50], [124, 14, 105, 51], [128, 12, 107, 54],
  [131, 11, 108, 73], [135, 9, 110, 84], [141, 7, 112, 95], [149, 4, 114, 104],
  [156, 2, 114, 109], [162, 0.6, 113, 112],
];

export function rookMask({ loft, joint }: Tailor, head: Joint) {
  const skull = [head];
  const opening = hood.map(([, r, hole]) => Math.asin(hole / r));
  const cowl: Ring[] = hood.map(([y, r, , front, back], i) => {
    const depth = (front + back) / (1 + Math.cos(opening[i]));
    return [y, -2, r, depth, depth - back];
  });
  const edge = joint("Hood", head, 0, 127, -15);
  loft([head, edge], cowl, {
    sides: 130,
    aperture: row => opening[row],
    layer: "face",
    metal: 0.08,
    shape(p, a, row) {
      const fold = Math.min(1, row / 13) * (Math.cos(a * 13 + p.y * 0.04) + Math.sin(a * 21) * 0.7);
      p.z += Math.cos(a) * fold;
      p.x += Math.sin(a) * fold;
    },
    texel(p, a, row) {
      const [, r, hole, front] = hood[row];
      const edge = Math.min(r - 1, Math.max(hole + 3, Math.abs(p.x + 2)));
      const u = 305 + Math.sign(Math.sin(a)) * edge;
      return [u, 761 - Math.min(front - 4, p.z), 1213 - p.x, p.y];
    },
  });
  // Dark leather behind the brass. Neither the eyes nor the white
  // tip are stamped a second time onto the head under the mask.
  loft(skull, [
    [44, 0, 21, 28, 9], [60, 0, 32, 36, 12], [75, 0, 39, 42, 13],
    [92, 0, 41, 37, 15], [104, 0, 38, 36, 13], [122, 0, 31, 34, 13],
    [132, 0, 24, 28, 13], [141, 0, 16, 19, 12],
  ], {
    sides: 80, metal: 0.18,
    texel(p, a) { return [339 + Math.sin(6 * a) * 3, 102 + (p.y - 44) * 0.21]; },
  });

  const bill: Ring[] = beak.map(([y, r, front, back]) => [y, 0, r, (front - back) / 2, (front + back) / 2]);
  loft(skull, bill, {
    layer: "face", sides: 64, metal: 0.36,
    texel(p, _, row) {
      const [, , front, back] = beak[row];
      const u = p.y > 70 && p.y < 94 ? p.x * 0.52 : p.x;
      const profile = 761 - Math.min(front - 1, Math.max(back + 1, p.z));
      return [307 + u, profile, profile, p.y];
    },
  });
  for (const side of [-1, 1]) {
    const lens: Ring[] = [];
    for (let i = 0; i <= 24; i++) {
      const a = i * Math.PI / 24;
      lens.push([84 - 15 * Math.cos(a), 21.5 * side, 2 + 12 * Math.sin(a), 4 + 10 * Math.sin(a), 55]);
    }
    loft(skull, lens, {
      sides: 52, metal: 0.68,
      shape(p) { p.z -= (Math.abs(p.x) - 21) * 0.3; },
      texel(p) { return [307 + p.x, p.y]; },
    });
  }
}
