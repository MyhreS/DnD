import { MathUtils, type Vector3 } from "three";
import type { Costume } from "./costume";
import type { Joint, Ring, Tailor } from "./tailor";

/** Details that stand away from the base garments need their own volume
 * for side light and for the shadow cast on the chapel floor. */
export function trimmings({ loft }: Tailor, fit: Costume, id: string, [chest, spine, root]: Joint[]) {
  const { depth, belt } = fit;
  if (belt === undefined) return;
  const brass = { metal: 0.78, sides: 40 };
  const buckle = (x: number, y: number, z: number, radius: number, bone: Joint) => {
    const rows: Ring[] = [];
    for (let i = 0; i <= 18; i++) {
      const angle = i * Math.PI / 18;
      rows.push([y - radius * Math.cos(angle), x, 1 + radius * Math.sin(angle), 3 + 10 * Math.sin(angle), z]);
    }
    loft([bone], rows, brass);
  };
  // A leather tab from the belt, an open brass loop and a short link.
  // The loop has a real hole so it also reads against a pale cloak.
  const suspend = (x: number, end: number, z: number, radius: number) => {
    const y = end - radius - 5;
    loft([root], [
      [belt - 3, Math.min(x * 0.75, fit.waist * 0.7), 5, 4, depth * 0.67],
      [y - radius - 4, x, 6, 4, z], [y - radius + 3, x, 4, 3, z],
    ], { sides: 16, detail: 1 });
    const ring: Ring[] = [];
    for (let j = 0; j <= 32; j++) {
      const a = j * Math.PI / 16;
      ring.push([y + Math.sin(a) * radius, x + Math.cos(a) * radius, 2, 2, z]);
    }
    loft([root], ring, {
      sides: 12, metal: 0.87, detail: 1,
      shape(p, a, j) {
        const u = j * Math.PI / 16;
        p.x = ring[j][1] + 2 * Math.sin(a) * Math.cos(u);
        p.y += 2 * Math.sin(a) * Math.sin(u);
      },
      texel(_, a, j) {
        return [fit.face + (id === "bellknight" ? 55 : 3) + Math.sin(2 * a) * 6,
          (id === "bellknight" ? 459 : belt) + Math.sin(j / 4) * 3];
      },
    });
    loft([root], [[end - 7, x, 2, 3, z], [end + 4, x, 3, 3, z]], { ...brass, detail: 1 });
  };
  if (id === "bellknight") {
    for (let i = 0; i < 3; i++) {
      const x = [54, 83, 106][i], y = [468, 505, 531][i];
      const z = depth + 20 - 9 * i;
      suspend(x, y - 38, z, 10);
      loft([root], [
        [y - 38, x, 3, 3, z], [y - 32, x, 10, 10, z],
        [y - 18, x, 13, 13, z], [y - 7, x, 17, 17, z], [y, x, 20, 20, z],
        [y + 3, x, 19, 19, z], [y + 5, x, 6, 6, z], [y + 10, x, 3, 3, z],
      ], {
        ...brass, detail: 1,
        texel(p, a, row) {
          const width = [3, 8, 12, 15, 18, 18, 5, 2][row];
          return [fit.face + x + width * Math.sin(2 * a), p.y * fit.floor / 1000];
        },
      });
    }
    buckle(58, 198, 69, 18, chest);
  }
  if (id === "greyfang" || id === "redtusk") {
    const wolf = id === "greyfang";
    const width = wolf ? 176 : 108;
    for (const layer of [0, 1]) {
      const y = (wolf ? 241 : 180) - layer * 22;
      const radius = width - layer * 20;
      loft([chest], [
        [wolf ? 121 : 98, 0, 49, 53, -8],
        [y - 42, 0, radius * 0.81, depth, -14],
        [y - 19, 0, radius * 0.94, depth + 12, -18],
        [y, 0, radius, depth, -23],
      ], {
        sides: 148, gap: wolf ? 0.71 : 0.57, folds: 0.1,
        shape(p, a, row) {
          // Leave the forward edge below the tusks and clear of the jaw.
          if (!wolf) p.y = Math.max(p.y, 98 + 40 * Math.max(0, Math.cos(a)));
          p.y += (row / 3) ** 2 * (Math.sin(31 * a) * 9 - Math.cos(a) * 24 + Math.sin(17 * a) * 6);
        },
      });
    }
    if (!wolf) buckle(0, 383, 118, 31, spine);
  }
  if (id === "tidereader") {
    for (const side of [-1, 1]) buckle(side * 51, 207, 71, 14, chest);
    buckle(0, 296, 97, 36, chest);
    suspend(75, 408, 82, 8);
    for (const x of [77, 95]) {
      loft([root], [
        [405, x - 9, 12, 12, 77], [411, x - 8, 13, 13, 79], [466, x, 12, 12, 87],
        [471, x, 13, 13, 88], [512, x + 9, 12, 12, 94],
      ], { sides: 28, metal: 0.08, detail: 1 });
    }
  }
  if (id === "rook") {
    for (const x of [55, 80]) {
      suspend(x, 402, 81, 7);
      loft([root], [
        [400, x, 4, 5, 81], [404, x, 9, 9, 83],
        [409, x, 10, 10, 85], [417, x, 8, 8, 86], [427, x + 3, 12, 12, 87],
        [467, x + 6, 12, 12, 90], [472, x + 6, 11, 11, 90],
      ], {
        sides: 40, metal: 0.44, detail: 1,
        texel(p, a, row) {
          const width = [3, 8, 9, 8, 10, 11, 10][row];
          const lean = Math.max(0, p.y - 407) * 0.085;
          return [fit.face + x + lean + width * Math.sin(a * 2), p.y * fit.floor / 1000];
        },
      });
    }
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
export function raisedCollar({ loft }: Tailor, chest: Joint, id: "rook" | "tidereader") {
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
  for (let i = 0; i < 4; i++) {
    const y = 117 + 12 * i;
    const r = 51 + 7 * i;
    loft([chest], [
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
