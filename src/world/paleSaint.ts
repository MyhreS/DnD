import { claws } from "./claws";
import { arches, manacle } from "./penance";
import { sinew, type Knot } from "./sinew";
import type { Joint, Ring, Tailor } from "./tailor";

// Height and lateral offset in the front painting, followed by radius,
// depth and distance from the spine towards the viewer. The longer arms
// hang well behind the second pair, separating both hands in profile.
const outer: Ring[] = [
  [137, 85, 23, 27, -18], [147, 93, 42, 56, -18], [164, 109, 51, 71, -24],
  [184, 120, 54, 88, -32], [202, 127, 54, 91, -38], [219, 133, 49, 84, -44],
  [233, 142, 40, 62, -52], [249, 150, 36, 47, -63], [274, 163, 33, 37, -77],
  [296, 183, 35, 34, -94], [313, 197, 35, 33, -107], [333, 207, 32, 33, -111],
  [351, 214, 37, 36, -115], [368, 219, 37, 36, -119], [385, 225, 35, 32, -123],
  [406, 236, 31, 29, -128], [427, 242, 26, 27, -129], [449, 248, 18, 24, -128],
  [470, 251, 15, 20, -126], [485, 254, 16, 20, -126], [503, 257, 20, 24, -126],
  [520, 257, 19, 31, -124], [538, 252, 23, 41, -125], [554, 248, 26, 44, -124],
  [567, 251, 21, 39, -125], [578, 256, 15, 33, -125], [586, 258, 4, 8, -123],
];
const inner: Ring[] = [
  [252, 63, 13, 25, -28], [268, 73, 23, 33, -29], [281, 79, 27, 33, -29],
  [289, 83, 25, 28, -25], [300, 85, 18, 21, -21], [317, 90, 13, 19, -17],
  [335, 92, 16, 18, -17], [350, 100, 18, 20, -16], [362, 109, 24, 21, -19],
  [376, 115, 21, 21, -15], [396, 118, 22, 21, -9], [413, 122, 17, 19, -1],
  [435, 129, 14, 18, 8], [459, 136, 12, 16, 15], [479, 140, 14, 15, 23],
  [493, 140, 17, 17, 28], [509, 135, 16, 21, 30], [526, 131, 18, 26, 32],
  [544, 129, 18, 24, 34], [556, 133, 11, 18, 34], [560, 135, 3, 4, 34],
];

export function paleSaint(cut: Tailor, chest: Joint, s: number, extra: boolean) {
  const { loft, joint } = cut;
  const name = (extra ? "Lower" : "") + (s < 0 ? "Right" : "Left");
  const collar = joint(name + "Clavicle", chest, s * 57, extra ? 247 : 142, -13);
  const upper = joint(name + "UpperArm", collar, s * (extra ? 82 : 118), extra ? 281 : 185, -28);
  const lower = joint(name + "Forearm", upper, s * (extra ? 106 : 203), extra ? 349 : 311, extra ? -16 : -107);
  const reach = extra ? (s > 0 ? 162 : 149) : (s > 0 ? 261 : 248);
  const wrist = joint(name + "Hand", lower, s * reach, extra ? 487 : 492, extra ? 28 : -126);
  const chain = [collar, upper, lower, wrist];
  const sections = (extra ? inner : outer).map(([y, x, r, d, z]): Ring => {
    const shift = (reach - (extra ? 140 : 256)) * Math.max(0, Math.min((y - 267) / 175, 1));
    return [y / 1.018, s * (x + shift), r, d, z];
  });
  loft(chain, sections, {
    layer: "bone", sides: 48,
    shape(p, a, row) {
      const sinew = Math.sin(6 * a - row * 0.53) * (extra ? 0.84 : 1.36);
      p.z += sinew * Math.cos(a);
      p.x += sinew * Math.sin(a);
    },
    texel(p) {
      const x = Math.max(-267, p.x);
      return [270 + x, 717 - p.z, 1232 - x * 1.014, p.y * 1.018];
    },
  });
  if (!extra) {
    arches(cut, collar, s);
    // A fluted ridge sweeps past the elbow, then splits into two hooks.
    const flutes: Knot[][] = [
      [[182, 291, -72, 3], [211, 318, -78, 9], [220, 344, -83, 8], [216, 377, -86, 5], [219, 405, -91, 0.5]],
      [[210, 326, -80, 5], [227, 342, -85, 8], [245, 367, -102, 7], [255, 402, -116, 4], [265, 423, -128, 0.3]],
      [[205, 305, -92, 6], [229, 319, -112, 9], [243, 342, -128, 6], [251, 373, -135, 0.3]],
    ];
    for (const path of flutes) sinew(cut, chain,
      path.map(([x, y, z, r]) => [x * s, y / 1.018, z, r]), {
      layer: "bone", paint: (_, a, __, t) => [471 + 22 * t + 3 * Math.sin(a), 302 + 34 * t],
    });
  }
  const cuff = extra ? manacle(cut, wrist, wrist.x, wrist.y, wrist.z, s) : null;
  const flex = claws(cut, wrist, s, extra ? "inner" : "outer");
  return (t: number, weight: number, breath: number, curl: number) => {
    const phase = 0.91 * t + 0.74 * s + (extra ? 1.91 : 0);
    collar.bone.rotation.z = 0.005 * breath * s;
    upper.bone.rotation.x = s * weight * (extra ? 0.01 : -0.012);
    upper.bone.rotation.z = s * (0.006 + 0.008 * Math.sin(phase));
    lower.bone.rotation.x = 0.018 * Math.sin(phase - 1.2);
    wrist.bone.rotation.y = 0.053 * Math.sin(phase - 0.6);
    if (cuff) {
      cuff.rotation.z = 0.041 * Math.sin(phase * 1.62) - upper.bone.rotation.z;
      cuff.rotation.x = -0.012 * weight * s + 0.047 * Math.sin(phase - 1);
    }
    flex(t, Math.max(0, s * curl) * (extra ? 0.6 : 1));
  };
}
