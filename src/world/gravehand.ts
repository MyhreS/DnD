import { claws } from "./claws";
import { ichor } from "./ichor";
import { sinew, type Knot } from "./sinew";
import type { Joint, Ring, Tailor } from "./tailor";
import { watcher } from "./watcher";

export function gravehand(cut: Tailor, chest: Joint) {
  const { joint, loft } = cut;
  const collar = joint("LeftClavicle", chest, 63, 151, -13);
  const upper = joint("LeftUpperArm", collar, 123, 200, -19);
  const lower = joint("LeftForearm", upper, 160, 324, -74);
  const hand = joint("LeftHand", lower, 204, 480, -40);
  const arm = [collar, upper, lower, hand];
  const shoulder: Ring[] = [
    [126, 112, 23, 36, -28], [132, 110, 48, 72, -32], [144, 102, 67, 90, -26],
    [162, 106, 76, 101, -19], [179, 105, 84, 105, -18], [198, 103, 87, 107, -20],
    [214, 106, 86, 100, -22], [231, 118, 71, 85, -20], [252, 127, 50, 69, -26],
    [276, 131, 48, 57, -40], [300, 143, 55, 52, -58], [321, 154, 54, 50, -68],
    [345, 168, 57, 54, -71], [369, 173, 62, 60, -72], [392, 177, 64, 59, -67],
    [410, 181, 54, 56, -61], [434, 193, 42, 49, -52], [460, 203, 39, 43, -43],
    [478, 207, 43, 42, -35], [497, 205, 41, 50, -34], [518, 205, 45, 60, -33],
    [537, 211, 42, 57, -32], [552, 222, 30, 51, -32], [563, 225, 16, 35, -33],
    [570, 225, 4, 10, -33],
  ];
  loft(arm, shoulder, {
    layer: "ichor", sides: 68,
    shape(p, a, i) {
      const fold = Math.sin(8 * a - i * 0.97) + 0.68 * Math.cos(5 * a + 1.45 * i);
      p.x += 3.5 * Math.sin(a) * fold;
      p.z += 4 * Math.cos(a) * fold;
    },
    texel(p) {
      const y = p.y * 1.015;
      const rear = 1251 - p.x - 0.035 * y;
      return [258 + p.x, 718 - p.z, rear, y];
    },
  });

  const blink = watcher(cut, collar);
  const flex = claws(cut, hand, 1, "grave");
  const paint = (_: unknown, a: number, r: number, t: number): [number, number] =>
    [425 + Math.sin(t * 7) * 14 + Math.sin(a) * Math.min(r, 10), 330 + 92 * t];
  // Raised cords sweep from the chest around the eye socket and back
  // into the shoulder. Their highlights move independently of the painting.
  const cords: Knot[][] = [
    [
      [22, 229, 78, 3], [55, 203, 81, 11], [90, 155, 76, 11], [130, 143, 74, 9],
      [165, 149, 62, 7], [184, 184, 30, 5], [171, 205, 14, 1],
    ],
    [[34, 223, 71, 5], [78, 204, 70, 9], [115, 194, 86, 7], [151, 198, 81, 8], [183, 193, 46, 10], [185, 172, -6, 5]],
    [
      [78, 159, 19, 5], [118, 130, 25, 8], [156, 143, -43, 6], [171, 167, -79, 11],
      [143, 203, -112, 14], [72, 217, -99, 7], [34, 243, -78, 3],
    ],
    [
      [15, 155, -48, 3], [48, 174, -86, 11], [97, 185, -121, 13], [147, 173, -103, 8],
      [156, 154, -65, 4], [144, 150, -46, 1],
    ],
    [[101, 219, 49, 6], [131, 243, 46, 9], [149, 279, 12, 10], [131, 309, -13, 9], [144, 338, -15, 5]],
    [
      [174, 344, -43, 4], [203, 362, -18, 9], [192, 404, -15, 7], [186, 441, -1, 8],
      [200, 464, 4, 5], [195, 499, 20, 6], [207, 519, 0, 1],
    ],
    [[160, 306, -117, 5], [131, 339, -101, 9], [118, 379, -60, 9], [146, 413, -19, 11], [189, 444, -10, 4]],
    [
      [165, 330, -90, 1], [157, 344, -107, 9], [188, 375, -123, 12], [215, 397, -104, 7],
      [220, 437, -72, 6], [203, 467, -69, 3],
    ],
  ];
  for (const knots of cords) sinew(cut, arm, knots, { layer: "ichor", paint, sides: 16 });

  const feelers: Knot[][] = [
    [[109, 147, 5, 8], [94, 121, 13, 5], [64, 109, 28, 2.5], [56, 94, 37, 1.8], [74, 83, 44, 0.35]],
    [[149, 159, -33, 10], [130, 122, -54, 6], [115, 106, -61, 2.5], [95, 110, -60, 0.55]],
    [[163, 222, -24, 8], [192, 206, -42, 5], [200, 186, -53, 3], [208, 199, -58, 1.6], [205, 219, -55, 0.3]],
    [[110, 175, -87, 8], [152, 133, -118, 6], [172, 125, -125, 3], [194, 133, -120, 2], [204, 156, -102, 0.35]],
    [
      [167, 406, -45, 6], [182, 383, -10, 10], [212, 357, -13, 8], [238, 329, -30, 5],
      [247, 299, -54, 2.7], [229, 274, -64, 2], [205, 270, -57, 1], [201, 283, -48, 0.3],
    ],
    [[206, 365, -69, 8], [226, 402, -92, 6], [247, 434, -111, 2], [240, 455, -120, 0.35]],
  ];
  const tips = feelers.map((knots, i) => {
    const [x, y, z] = knots[0];
    const tip = joint("Tendril" + i, i < 4 ? collar : lower, x, y, z);
    sinew(cut, [tip], knots, { layer: "ichor", paint });
    return tip;
  });
  const threads = [[187, 195, 9, 62], [114, 381, -62, 53], [135, 402, -35, 74],
  [154, 415, -38, 85], [223, 420, -75, 42], [160, 530, 20, 118],
  [182, 538, 3, 74], [214, 545, -20, 58]];
  const drops = threads.map(([x, y, z, length], i) =>
    ichor(cut, y < 240 ? collar : y < 460 ? lower : hand, "Ichor" + i, [x, y, z], length, i + 4));
  return (t: number, weight: number, breath: number, curl: number) => {
    collar.bone.rotation.z = 0.007 * breath;
    upper.bone.rotation.x = -0.011 * weight;
    upper.bone.rotation.z = 0.009 * (1 + breath);
    lower.bone.rotation.x = 0.018 * Math.sin(t * 0.98);
    hand.bone.rotation.y = 0.056 * Math.sin(t * 1.11);
    blink(t);
    flex(t, Math.max(0, curl));
    tips.forEach(({ bone }, i) => {
      bone.rotation.x = 0.105 * Math.sin(1.88 * t + i * 1.51);
      bone.rotation.z = 0.074 * Math.sin(2.16 * t - i);
    });
    for (const drip of drops) drip(t);
  };
}
