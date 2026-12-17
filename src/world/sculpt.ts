import { beastHead } from "./beastHead";
import type { Joint, Ring, Tailor } from "./tailor";

/** Project the three drawings onto the features that change the silhouette.
 * Each piece follows the head, including the ears, teeth and mask. */
export function sculpt(cut: Tailor, id: string, head: Joint) {
  const { loft } = cut;
  const skull = [head];
  const fur = { folds: 0.075, sides: 72, metal: 0 };
  if (id === "greyfang" || id === "redtusk") {
    const boar = id === "redtusk";
    beastHead(cut, head, boar);
    for (const side of [-1, 1]) {
      // The wolf's ears stand upright. The boar's ears fold out behind the temples.
      const ear: Ring[] = boar ? [
        [68, side * 58, 1, 2, -12],
        [72, side * 54, 5, 5, -9],
        [80, side * 49, 9, 8, -4],
        [88, side * 46, 8, 7, -1],
        [97, side * 43, 4, 3, 2],
      ] : [
        [6, side * 51, 1, 2, -11],
        [13, side * 49, 5, 5, -10],
        [26, side * 45, 10, 7, -6],
        [39, side * 42, 15, 10, 0],
        [50, side * 40, 15, 13, 2],
        [61, side * 38, 10, 10, 1],
      ];
      for (const row of ear) row[1] -= boar ? 2 : 5;
      loft(skull, ear, {
        ...fur,
        sides: 38,
        shape(p, angle) {
          // Fold back the hollow of the ear and leave a raised outer lip.
          p.z -= Math.max(0, Math.cos(angle)) ** 4 * 9;
        },
      });
      const tusk: Ring[] = boar ? [
        [93, side * 31, 0.5, 0.5, 62],
        [98, side * 34, 2, 2, 62],
        [104, side * 36, 4, 4, 62],
        [110, side * 36, 5, 5, 64],
        [116, side * 34, 7, 7, 63],
        [120, side * 31, 8, 7, 61],
        [123, side * 28, 6, 5, 58],
        [125, side * 27, 2, 2, 54],
      ] : [
        [108, side * 16, 0.4, 0.5, 74],
        [112, side * 15, 1.5, 1.4, 73],
        [115, side * 14, 2.3, 2.4, 71],
        [117, side * 14, 2.6, 2.8, 67],
        [120, side * 13, 2.3, 3.1, 61],
      ];
      for (const row of tusk) row[1] -= boar ? 2 : 5;
      // Fit the painted highlight, worn base and dark gum line to each
      // ring so that turning the head never projects a cheek onto a tusk.
      const ivory = boar ? [
        [247.2, 94, 0.3], [244.9, 98, 1.6], [243.1, 104, 3.6],
        [243.7, 110, 4.5], [247.4, 115.5, 6.6], [247.7, 119, 6],
        [247.7, 122, 4.3], [247.7, 124.5, 1.7],
      ] : [
        [277.7, 111.5, 0.3], [278, 113.5, 0.9], [278.7, 115.5, 1.3],
        [279, 117, 1.3], [279.7, 119.5, 1.3],
      ];
      loft(skull, tusk, {
        sides: 32, metal: 0.08, layer: "ivory", dye: 0xe3c190,
        texel(_, angle, row) {
          const [x, y, width] = ivory[row];
          return [x - side * Math.sin(angle) * width, y];
        },
      });
    }
  }
  if (id === "ironwright") {
    loft(skull, [
      [9, 0, 6, 7, -46], [13, 0, 17, 17, -46], [21, 0, 21, 19, -45],
      [27, 0, 17, 17, -43], [30, 0, 12, 12, -40], [40, 0, 20, 16, -33],
    ], fur);
  }
}
