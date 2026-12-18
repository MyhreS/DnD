import { sinew, type Knot } from "./sinew";
import type { Joint, Ring, Tailor } from "./tailor";

// The sharp arches above each shoulder are hollow underneath, with
// two ranks of ribs hooking over the chest and back of the cassock.
export function arches(cut: Tailor, collar: Joint, s: number) {
  const spurs: Knot[][] = [
    [[45, 185, 52, 14], [67, 159, 38, 16], [77, 134, 25, 11], [71, 111, 11, 6], [58, 98, -6, 0.35]],
    [[81, 168, 14, 15], [103, 155, -13, 16], [115, 134, -32, 9], [108, 116, -50, 4], [94, 107, -58, 0.4]],
    [[107, 189, -57, 17], [132, 168, -86, 12], [136, 151, -105, 6], [126, 131, -111, 0.6]],
    [[123, 186, 7, 11], [143, 176, -7, 9], [159, 176, -31, 5], [154, 151, -55, 0.3]],
    [[106, 181, -29, 13], [147, 183, -59, 11], [175, 202, -65, 8], [190, 228, -57, 5], [196, 255, -50, 0.6]],
    [[92, 173, -71, 12], [128, 155, -89, 10], [150, 153, -105, 6], [147, 132, -109, 0.5]],
  ];
  const ribs: Knot[][] = [
    [[18, 207, 76, 2], [29, 177, 81, 7], [66, 159, 80, 9], [98, 155, 63, 8], [118, 144, 20, 4]],
    [[16, 210, 76, 4], [34, 192, 85, 8], [79, 176, 79, 8], [125, 181, 52, 7], [155, 213, 21, 3], [165, 247, -20, 0.6]],
    [[19, 217, 82, 4], [42, 203, 90, 6], [73, 205, 82, 6], [105, 225, 53, 5], [113, 249, 23, 1]],
    [[26, 231, 83, 3], [47, 221, 90, 5], [79, 230, 72, 7], [88, 251, 49, 7], [69, 273, 31, 0.6]],
    [[79, 259, 36, 5], [65, 244, 62, 5], [36, 238, 81, 4], [20, 223, 85, 0.6]],
    [[123, 188, 43, 7], [145, 193, 38, 6], [169, 206, 11, 5], [183, 228, -7, 1]],
  ];
  for (const rear of [false, true]) {
    for (const path of rear ? ribs.slice(0, 4) : [...ribs, ...spurs]) {
      const bone = path.map(([x, y, z, r]): Knot => [s * x, y / 1.018, rear ? -0.83 * z - 10 : z * 0.92, r * 0.77]);
      sinew(cut, [collar], bone, {
        layer: "bone", sides: 12, steps: 4,
        paint(p, a, r) {
          return [270 + Math.abs(p.x) + Math.sin(a) * r * 0.68, p.y * 1.018 + Math.cos(a) * r * 0.92];
        },
      });
    }
  }
}

export function manacle(cut: Tailor, wrist: Joint, x: number, y: number, z: number, s: number) {
  const { loft } = cut;
  const rows: Ring[] = [-15, -13, -11, -9, 9, 11, 13, 15].map(d => {
    const r = Math.abs(d) === 13 ? 25 : 23;
    return [y + d, x, r, r + 1, z];
  });
  loft([wrist], rows, {
    layer: "solid", metal: 0.72, sides: 40,
    shape(p) { p.y += s * (p.x - x) * 0.37; },
    texel(p, a) { return [433 + 16 * Math.sin(2 * a), 495 + (p.y - y) * 0.68]; },
  });
  const sx = x + s * 22;
  const shackle = cut.joint(wrist.bone.name + "Chain", wrist, sx, y + 5, z);
  for (let j = 0; j < 6; j++) {
    const knots: Knot[] = [];
    const roll = j % 2 ? 0.31 : 1.3;
    for (let i = 0; i <= 10; i++) {
      const a = Math.PI * (0.2 * i + 0.19);
      if (j === 5 && i >= 8) break;
      knots.push([sx + Math.sin(a) * Math.cos(roll) * 4, y + 12.5 + j * 13 - 8.5 * Math.cos(a),
      z + Math.sin(a) * Math.sin(roll) * 4, 1.47]);
    }
    sinew(cut, [shackle], knots, {
      layer: "solid", sides: 7, steps: 2, metal: 0.77,
      paint: (_, a, __, t) => [441 + 2 * Math.sin(a), 493 + 8 * t],
    });
  }
  return shackle.bone;
}
