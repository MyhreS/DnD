import { MathUtils, type Vector3 } from "three";
import type { Costume } from "./costume";
import type { Joint, Ring, Tailor } from "./tailor";

/** Details that stand away from the base garments need their own volume
 * for side light and for the shadow cast on the chapel floor. */
export function trimmings({ loft }: Tailor, fit: Costume, id: string, [chest, spine]: Joint[]) {
  if (fit.belt === undefined) return;
  const brass = { metal: 0.78, sides: 40 };
  const buckle = (x: number, y: number, z: number, radius: number, bone: Joint) => {
    const rows: Ring[] = [];
    for (let i = 0; i <= 18; i++) {
      const angle = i * Math.PI / 18;
      rows.push([y - radius * Math.cos(angle), x, 1 + radius * Math.sin(angle), 3 + 10 * Math.sin(angle), z]);
    }
    loft([bone], rows, brass);
  };
  if (id === "bellknight") buckle(58, 198, 69, 18, chest);
  if (id === "redtusk") buckle(0, 383, 109, 31, spine);
  if (id === "tidereader") {
    for (const side of [-1, 1]) buckle(side * 51, 207, 71, 14, chest);
    buckle(0, 296, 97, 36, chest);
  }
  if (id === "ironwright") {
    for (let i = 0; i < 4; i++) {
      const y = 239 + i * 40;
      const width = 113 - i * 3;
      loft([chest, spine], [
        [y - 33, 0, width - 10, 93], [y - 13, 0, width, 105, 3],
        [y - 5, 0, width + 2, 110, 2], [y, 0, width, 107, 3],
      ], { sides: 88, metal: 0.77, gap: 0.04 });
    }
    buckle(9, 250, 117, 21, chest);
  }
}

/** Keep the high collars below the jaw in profile. The cloth is a separate
 * layer, so the light picks up the gold rim and the overlapping scarf folds. */
export function raisedCollar({ loft, joint }: Tailor, chest: Joint, id: "rook" | "tidereader") {
  if (id === "tidereader") {
    loft([chest], [
      [122, 0, 39, 43], [123, 0, 42, 46], [126, 0, 43, 47],
      [133, 0, 43, 47], [141, 0, 46, 49], [148, 0, 51, 55],
      [157, 0, 65, 62], [174, 0, 66, 66], [197, 0, 60, 73],
    ], {
      sides: 96, folds: 0.018, metal: 0.32,
      aperture: i => [0.71, 0.71, 0.7, 0.61, 0.49, 0.38, 0.29, 0.2, 0.14][i],
      shape(p, a) { p.y += 29 * Math.max(0, Math.cos(a)) ** 2; },
    });
    return;
  }
  const scarf = joint("Scarf", chest, 0, 143, 34);
  for (let i = 0; i < 4; i++) {
    const y = 117 + 12 * i;
    const r = 51 + 7 * i;
    loft([chest, scarf], [
      [y, 0, r - 8, r - 10], [y + 4, 0, r + 1, r - 1], [y + 11, 0, r + 4, r + 2],
      [y + 17, 0, r + 3, r + 1], [y + 22, 0, r - 6, r - 8],
    ], {
      sides: 96, folds: 0.027, metal: 0.02,
      shape(p, a) { p.y += 32 * Math.max(0, Math.cos(a)) ** 2 + 4 * Math.sin(2 * a + 0.65 * i); },
      texel(p) {
        const underMask = Math.max(0, Math.min(1, (24 - Math.abs(p.x)) / 8)) * Math.max(0, 167 - p.y);
        return [307 + p.x, 761 - p.z, 1217 - p.x, p.y + (p.z > 25 ? underMask : 0)];
      },
    });
  }
}

/** Draw the folds in under the wrists. Linen behind the hands is still
 * free to billow, and the drape returns to its full width below the fingers. */
export function tuckSleeves(p: Vector3, { wrist, handY, handZ }: Costume) {
  if (handY === undefined || handZ === undefined) return;
  const higher = MathUtils.smoothstep(p.y, 265, handY - 58);
  const lower = 1 - MathUtils.smoothstep(p.y, handY + 86, handY + 215);
  const side = MathUtils.smoothstep(p.z, handZ - 125, handZ - 37);
  const excess = Math.max(0, Math.abs(p.x) - (wrist - 41));
  p.x -= Math.sign(p.x) * excess * 0.85 * higher * lower * side;
}
