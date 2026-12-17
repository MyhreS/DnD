import type { Joint, Ring, Tailor } from "./tailor";

// Each section records height, half-width, muzzle and nape. One continuous
// surface keeps the beard, lips and nose on the same cheek in a 3/4 view.
const boarProfile = [
  [10, 3, 15, 0], [14, 19, 31, 8], [20, 30, 43, 25], [30, 39, 48, 37], [40, 44, 50, 46],
  [52, 46, 59, 52], [60, 45, 66, 54], [65, 45, 67, 57], [72, 44, 69, 57],
  [78, 45, 75, 59], [85, 47, 80, 61], [91, 47, 78, 63], [95, 46, 76, 62],
  [102, 45, 78, 58], [110, 44, 81, 52], [117, 43, 81, 42], [125, 40, 85, 23],
  [131, 36, 86, 5], [138, 29, 84, -23], [144, 20, 75, -45], [147, 9, 66, -56],
];
const wolfProfile = [
  [15, 5, 20, 4], [18, 20, 43, 13], [22, 36, 54, 34], [30, 46, 62, 46], [41, 51, 68, 57],
  [50, 52, 69, 60], [55, 53, 64, 64], [63, 54, 64, 65], [72, 56, 70, 69],
  [77, 56, 68, 70], [82, 55, 67, 66], [90, 53, 74, 66], [97, 52, 80, 66],
  [102, 51, 79, 65], [107, 50, 75, 64], [113, 49, 72, 63], [120, 47, 71, 59],
  [128, 42, 70, 41], [135, 33, 70, -10], [140, 21, 68, -43], [142, 6, 64, -55],
];

export function beastHead({ loft }: Tailor, head: Joint, boar: boolean) {
  const sections = boar ? boarProfile : wolfProfile;
  const center = boar ? -2 : -5;
  const rings: Ring[] = sections.map(([y, r, front, back]) => [y, center, r, (front + back) / 2, (front - back) / 2]);
  loft([head], rings, {
    layer: "muzzle",
    sides: 108,
    metal: 0.015,
    shape(p, angle) {
      const front = Math.max(0, Math.cos(angle));
      const bridge = Math.exp(-(((p.y - (boar ? 86 : 98)) / 14) ** 2));
      const eyes = Math.exp(-(((p.y - (boar ? 72 : 78)) / 5) ** 2));
      const beard = Math.max(0, (p.y - 99) / 50);
      p.z += (front ** 16 - front ** 3) * (bridge * 21 + 6);
      p.z -= eyes * front ** 2 * 5 * Math.sin((p.x - center) / 10) ** 2;
      const fringe = (1 - front ** 2) * (p.y < 48 ? 1 : boar ? 0.22 : 1.2);
      const curl = Math.cos(angle * 29 + p.y * 0.11) * (fringe + beard * 2);
      p.x += Math.sin(angle) * curl;
      p.z += Math.cos(angle) * curl;
      p.y -= (1 - front) * 9 * beard;
    },
  });
}
