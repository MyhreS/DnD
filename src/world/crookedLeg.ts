import { MathUtils } from "three";
import { sinew, type Knot } from "./sinew";
import type { Joint, Ring, Tailor } from "./tailor";

// The gait still articulates around hip, knee and ankle. Offset the
// thigh and shin around that load path to preserve the double bend when
// he steps. The far boot stands behind this leg in the profile painting.
export function crookedLeg(cut: Tailor, root: Joint) {
  const { loft, joint } = cut;
  const thigh = joint("LeftThigh", root, 53, 420);
  const shin = joint("LeftShin", thigh, 101, 668, 12);
  const ankle = joint("LeftFoot", shin, 66, 898);
  const toe = joint("LeftToe", ankle, 82, 956, 64);
  const chain = [thigh, shin, ankle, toe];
  const section: Ring[] = [
    [357, 47, 17, 45, 6], [374, 46, 31, 58, 4], [397, 51, 42, 74, 1],
    [428, 58, 55, 83, -6], [456, 63, 55, 84, -9], [476, 67, 50, 81, -6],
    [499, 65, 48, 75, 1], [524, 66, 49, 69, 15], [545, 69, 47, 63, 28],
    [567, 75, 42, 56, 45], [589, 89, 34, 49, 60], [609, 99, 32, 48, 68],
    [622, 105, 35, 52, 74], [637, 99, 49, 59, 80], [648, 94, 54, 61, 82],
    [658, 86, 55, 60, 75], [671, 76, 53, 58, 61], [688, 62, 50, 56, 46],
    [703, 47, 44, 53, 31], [716, 36, 34, 46, 15], [729, 42, 33, 45, 1],
    [743, 54, 35, 43, -11], [761, 66, 38, 41, -18], [779, 78, 33, 38, -22],
    [797, 83, 28, 34, -24], [815, 80, 24, 31, -21], [834, 72, 23, 30, -16],
    [849, 66, 24, 32, -9], [860, 62, 24, 32, -6], [877, 62, 22, 31, -5],
  ];
  loft(chain, section.map(([y, x, w, d, z]) => [y / 1.018, x, w, d, z]), {
    layer: "bone", sides: 64,
    shape(p, a, i) {
      const twist = 2.4 * Math.cos(7 * a - 0.84 * i) + 1.1 * Math.sin(4 * a + i * 0.57);
      p.x += Math.sin(a) * twist;
      p.z += Math.cos(a) * twist;
    },
    texel(p) {
      const y = p.y * 1.018;
      const shift = MathUtils.smoothstep(y, 685, 745) * (1 - MathUtils.smoothstep(y, 800, 855));
      return [270 + p.x, 717 - p.z - shift * 35, 1232 - p.x - 12, y];
    },
    // The lower hand lies across the thigh in profile. Wrap a strip
    // from the front around that gap, tracking every twist of the limb.
    patch(p, a, i) {
      const [, x, w] = section[i];
      return [270 + x - Math.cos(a) * w * 0.82, 1 - MathUtils.smoothstep(p.y, 598, 634)];
    },
  });

  // Projecting Gothic arches, ridges over the knee and an exposed
  // cord that wraps from the inside of the shin into the broken boot.
  const ridges: Knot[][] = [
    [[24, 464, 53, 1], [29, 420, 72, 6], [56, 398, 70, 8], [64, 371, 30, 3], [61, 363, 1, 0.4]],
    [[40, 393, 45, 5], [72, 408, 74, 8], [100, 424, 48, 5], [111, 454, 25, 1]],
    [[36, 427, 65, 4], [49, 413, 74, 6], [85, 428, 67, 6], [107, 459, 44, 4], [114, 498, 9, 0.5]],
    [[34, 416, 62, 5], [42, 390, 82, 6], [63, 384, 75, 4], [87, 404, 60, 1]],
    [[59, 398, 67, 5], [60, 417, 83, 5], [62, 447, 77, 3], [61, 468, 64, 0.4]],
    [[38, 437, -64, 7], [72, 403, -81, 7], [104, 427, -57, 5], [126, 484, -20, 0.3]],
    [[44, 489, 63, 3], [62, 524, 87, 5], [94, 565, 86, 7], [104, 601, 118, 6], [97, 630, 137, 1]],
    [[101, 585, 77, 4], [118, 615, 113, 7], [140, 636, 100, 10], [131, 661, 95, 6], [118, 688, 81, 0.35]],
    [[30, 668, 53, 0.4], [64, 637, 107, 6], [87, 632, 135, 6], [113, 635, 137, 7], [130, 654, 112, 2]],
    [[35, 673, 98, 2], [66, 655, 127, 5], [105, 646, 130, 7], [115, 662, 117, 4], [99, 687, 93, 0.3]],
    [[66, 680, 83, 5], [39, 708, 64, 6], [37, 738, 33, 4], [66, 764, 25, 6], [89, 791, 6, 4], [81, 816, 1, 1]],
    [[46, 822, -8, 0.5], [67, 815, 10, 6], [91, 795, 7, 6], [104, 772, -8, 3], [100, 758, -24, 0.3]],
  ];
  for (const path of ridges) sinew(cut, chain, path.map(([x, y, z, r]) => [x, y / 1.018, z, r]), {
    layer: "bone",
    paint(p, a, r) { return [270 + p.x + r * Math.sin(a), p.y * 1.018 + r * Math.cos(a)]; },
  });
  // Split the outer edge into three flukes, mirroring the arches at
  // the shoulders. Use the ivory along an arch rather than the hand
  // which crosses this part of the hip in the source views.
  const crest: Knot[][] = [
    [[71, 435, 42, 9], [93, 411, 34, 14], [102, 394, 31, 10], [101, 376, 24, 7], [94, 359, 12, 4], [79, 344, -2, 0.4]],
    [[89, 450, -9, 13], [108, 426, -14, 12], [118, 402, -17, 7], [115, 384, -23, 3], [103, 367, -28, 0.4]],
    [[84, 474, -35, 9], [108, 452, -42, 10], [126, 427, -46, 6], [129, 410, -40, 3], [125, 393, -37, 0.4]],
  ];
  for (const path of crest) sinew(cut, chain, path, {
    layer: "bone", sides: 16,
    paint(_, a, r, t) {
      return [326 + Math.sin(t * Math.PI) * 17 + Math.sin(a) * r, 157 - 59 * t + 3 * Math.cos(a)];
    },
  });

  const boot: Ring[] = [
    [812, 74, 26, 32, -10], [826, 67, 31, 40, -9], [840, 65, 30, 38, -9],
    [860, 62, 25, 35, -7], [883, 64, 27, 37, -7], [900, 66, 30, 39, -5],
    [924, 71, 31, 39, -2], [942, 76, 34, 44, 2], [961, 78, 35, 51, 8],
    [976, 81, 35, 60, 14], [989, 82, 37, 64, 20], [997, 82, 36, 64, 20], [1000, 82, 36, 64, 20],
  ];
  loft(chain, boot, {
    layer: "solid", sides: 64, metal: 0.19,
    texel(p) { return [270 + p.x, 737 - p.z * 0.86, 1217 - p.x, Math.min(1005, p.y * 1.018)]; },
  });
  for (const [y, x, r, tilt] of [[830, 68, 33, -0.47], [868, 63, 30, -0.35], [898, 66, 33, 0.41], [928, 73, 35, -0.35]]) {
    loft([shin, ankle], [[y - 9, x, r, 42, -3], [y - 7, x, r + 2, 44, -3], [y + 7, x, r + 2, 44, -3], [y + 9, x, r, 42, -3]], {
      layer: "solid", sides: 40, metal: 0.38,
      shape(p) { p.y += (p.x - x) * tilt; },
      texel(p) { return [270 + p.x, 738 - p.z * 0.74, 1209 - p.x, p.y * 1.018]; },
    });
  }
  // Four distinct toes break through the leather and fan forward.
  // Only the load-bearing sole reaches the contact plane.
  for (let i = 0; i < 4; i++) {
    const x = 63 + i * 17;
    const z = 87 - 8 * i;
    sinew(cut, [toe], [
      [x - 9, 942 + 3 * i, 23 - i * 5, 9], [x, 951 + 3 * i, 39 - i * 8, 12],
      [x + 2, 962 + i * 2, z - 19, 14 - i], [x + 9, 976, z, 13 - i],
      [x + 17, 983, z + 8, 14 - i], [x + 24, 985, z + 11, 10 - i],
    ], {
      layer: "bone", sides: 16,
      paint(p, a, r) { return [270 + p.x + Math.sin(a) * r * 0.58, p.y * 1.018]; },
    });
    sinew(cut, [toe], [
      [x + 20, 979, z + 11, 8.4 - i], [x + 26, 981, z + 18, 7 - i],
      [x + 33, 986, z + 24, 4 - i * 0.6], [x + 40, 998 - i * 1.6, z + 28, 0.45],
    ], { layer: "bone", paint: (_, a, __, t) => [363 + 6 * t + 3 * Math.sin(a), 997 + 11 * t] });
  }
  return { thigh, shin, ankle, sole: { x: 82, z: 20, width: 72, length: 128 } };
}
