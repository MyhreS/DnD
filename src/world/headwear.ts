import { rookMask } from "./rookMask";
import { travellerHat } from "./travellerHat";
import { humanHead } from "./humanHead";
import { moonCrown, witchesHair } from "./magic/crowns";
import { boneHood } from "./magic/bonecaller";
import { frostthorn } from "./magic/frostthorn";
import { regalia } from "./magic/regalia";
import { sculpt } from "./sculpt";
import type { Costume } from "./costume";
import type { Joint, Ring, Tailor } from "./tailor";

export function headwear(cut: Tailor, fit: Costume, id: string, head: Joint, neck: Joint) {
  const { loft, joint } = cut;
  const skull = [head];
  const pattern = fit.pattern ?? id;
  if (fit.pattern) sculpt(cut, id, head);
  if (id === "bonecaller") {
    humanHead(cut, fit, id, head);
    boneHood(cut, head, neck);
    return;
  }
  if (id === "frostthorn") frostthorn(cut, head, neck);
  else if (id === "moonveil") moonCrown(cut, head, neck);
  else if (id === "mothwitch") witchesHair(cut, head, neck);
  else regalia(cut, head, id);
  const jaw = fit.jaw,
    top = fit.hair;
  const helmet = pattern === "warden",
    hood = pattern === "stalker";
  const mage = pattern === "deepcaller",
    brute = pattern === "brute";
  const r = fit.headRadius ?? (helmet ? 47 : hood ? 62 : mage ? 52 : brute ? 46 : 40);
  loft(
    [neck],
    [
      [98, 0, 29, 27, 13],
      [144, 0, 32, 35, 6],
      [176, 0, 45, 43],
      [207, 0, 47, 48],
    ],
    fit.pattern ? {
      metal: 0,
      texel(p, a) {
        if (id === "rook") return [336 + Math.sin(4 * a) * 4, 124 + (p.y - 98) * 0.38];
        const y = Math.max(118, p.y * fit.floor / 1000);
        const u = fit.side - Math.max(-21, Math.min(21, p.z));
        return [u, y];
      },
    } : {},
  );
  if (id === "redtusk" || id === "greyfang") return;
  if (id === "rook") {
    rookMask(cut, head);
    return;
  }
  if (helmet) {
    // Two overlapping lames below the crown. The brow, cheek plates and
    // bridge stand proud of the eye slits, even in profile.
    const visor = { metal: 0.85, sides: 72 };
    loft(
      skull,
      [
        [top, 0, 3, 4, 0],
        [15, 0, 18, 19, 7],
        [21, 0, 27, 33, 8],
        [31, 0, 38, 47, 12],
        [47, 0, r, 56, 16],
        [66, 0, 49, 62, 17],
        [79, 0, 48, 61, 18],
        [84, 0, 46, 57, 18],
        [91, 0, 45, 54, 18],
        [103, 0, 45, 51, 17],
        [124, 0, 43, 50, 16],
        [143, 0, 36, 49, 16],
        [154, 0, 23, 43, 18],
        [169, 0, 16, 20, 19],
      ],
      {
        ...visor,
        shape(v, a) {
          v.z += 10 * Math.max(0, Math.cos(a)) ** 30 * Math.sin((Math.PI * v.y) / 173);
          if (v.y > 100) v.y -= 15 * Math.abs(Math.sin(a)) ** 3;
        },
      },
    );
    loft(
      skull,
      [
        [75, 0, 47, 61, 18],
        [78, 0, 49, 62, 19],
        [82, 0, 47, 61, 19],
        [84, 0, 46, 57, 19],
      ],
      {
        ...visor,
        shape(v, a) {
          v.y += 11 * Math.cos(a) ** 5;
        },
      },
    );
    loft(
      skull,
      [
        [96, 0, 45, 58, 19],
        [111, 0, 46, 58, 19],
        [132, 0, 42, 51, 17],
        [149, 0, 32, 46, 16],
        [162, 0, 16, 41, 19],
        [167, 0, 5, 30, 24],
      ],
      {
        ...visor,
        shape(v, a) {
          v.z += 10 * Math.max(0, Math.cos(a)) ** 9;
          v.y -= 21 * Math.abs(Math.sin(a)) ** 2;
        },
      },
    );
    loft(
      skull,
      [
        [9, 0, 1, 4, 6],
        [37, 0, 2, 5, 71],
        [85, 0, 4, 6, 85],
        [98, 0, 3, 6, 83],
        [143, 0, 2, 5, 74],
        [164, 0, 1, 2, 58],
      ],
      { metal: 0.91, sides: 12 },
    );
  } else if (!humanHead(cut, fit, id, head)) {
    const z = hood ? 26 : mage || brute ? 10 : 4;
    const face = (u: number) => top + (jaw - top) * u;
    const rings: Ring[] = [
      [top, 0, 6, 7, 0],
      [face(0.05), 0, r * 0.49, 27, 0],
      [face(0.1), 0, r * 0.7, 39, 0],
      [face(0.21), 0, r * 0.91, 50, 0],
      [face(0.36), 0, r, 58, z],
      [face(0.46), 0, r, 59, z],
      [face(0.53), 0, r * 0.97, 56, z],
      [face(0.57), 0, r * 0.96, 57, z],
      [face(0.63), 0, r * 0.95, 55, z + 1],
      [face(0.67), 0, r * 0.93, 52, z + 3],
      [face(0.7), 0, r * 0.91, 50, z + 4],
      [face(0.74), 0, r * 0.88, 48, z + 6],
      [face(0.8), 0, r * 0.82, 43, z + 11],
      [face(0.84), 0, r * 0.77, 38, z + 17],
      [face(0.9), 0, r * 0.68, 31, z + 22],
      [face(0.96), 0, r * 0.51, 24, z + 27],
      [jaw, 0, 12, 13, z + 32],
    ];
    loft(skull, rings, {
      layer: "face",
      sides: 72,
      metal: 0,
      // Cover the top of Veteran's scalp when he lowers his head.
      texel: id === "brute" ? p => {
        const edge = Math.max(0, 1 - (p.y - top) / 35);
        const x = p.x * (1 - .23 * edge);
        return [fit.face + x, fit.side - p.z * (1 - .33 * edge), fit.back - x,
          p.y * fit.floor/1000 + 11 * edge];
      } : undefined,
      shape(v, a, row) {
        const front = Math.max(0, Math.cos(a));
        const ridge = [0, 0, 0, 0, 0, 1, 3, 5, 11, 15, 12, 1, 3, 1, 0, 0, 0][row];
        v.z += front ** 45 * ridge + 3 * front ** 6 * Math.cos(v.x * 0.15) ** 2;
        // Brow, eye sockets and the line of the cheek.
        v.z += front ** 4 * (row === 5 ? 2 : row === 6 ? -3 : row === 8 ? 1.2 : 0);
        if (row > 12) v.y -= (row - 12) * 3.5 * (1 - front);
      },
    });
    if (hood) {
      loft(
        skull,
        [
          [6, 0, 4, 9, 5],
          [18, 0, 23, 36, 6],
          [39, 0, 42, 62, 13],
          [61, 0, 53, 78, 20],
          [94, 0, 63, 70, 14],
          [124, 0, 72, 71, 9],
          [162, 0, 82, 76, -2],
          [197, 0, 97, 80, -9],
        ],
        {
          sides: 96,
          folds: 0.04,
          gap: 0.02,
          shape(v, a, row) {
            const open = Math.max(0, Math.cos(a)) ** 2;
            if (row >= 3) v.y -= (v.y - 62) * open;
            v.z += 9 * open;
          },
        },
      );
      loft(
        skull,
        [
          [96, 0, 39, 24, 51],
          [109, 0, 41, 32, 52],
          [135, 0, 38, 29, 53],
          [159, 0, 23, 24, 53],
          [170, 0, 9, 10, 42],
        ],
        { folds: 0.03 },
      );
    }
    if (brute || mage) {
      const chin = mage ? 36 : 48;
      loft(
        skull,
        [
          [85, 0, chin * 0.78, 21, 23],
          [100, 0, chin, 24, 39],
          [111, 0, chin, 28, 43],
          [129, 0, chin * 0.98, 36, 44],
          [144, 0, chin * 0.83, 31, 48],
          [jaw + 4, 0, chin * 0.47, 23, 49],
          [jaw + 11, 0, 8, 10, 51],
        ],
        { folds: 0.079, sides: 80, metal: 0 },
      );
    }
    if (id === "bloodbound" || mage || id === "scout") {
      const length = mage ? 155 : id === "scout" ? 190 : 111;
      const volume = mage ? 71 : 55;
      loft(
        skull,
        [
          [top, 0, 7, 12, 0],
          [top + 8, 0, 29, 30, 0],
          [top + 25, 0, r, 47, -4],
          [top + 49, 0, r + 6, 63, -4],
          [top + 70, 0, r + 8, 65, -2],
          [length - 13, 0, volume, 68, -4],
          [length, 0, volume - 5, 74, -5],
        ],
        {
          layer: "hair",
          sides: 88,
          gap: 0.89,
          folds: 0.09,
          shape(v, a) {
            v.z += Math.cos(a) * (v.y < 72 ? 19 : 5);
            v.y += Math.min(5, v.y * 0.45) * Math.sin(15 * a);
          },
        },
      );
    }
    if (id === "bloodbound") {
      loft(
        skull,
        [
          [9, 0, 12, 20, -48],
          [20, 0, 30, 34, -48],
          [46, 0, 40, 41, -51],
          [74, 0, 32, 31, -55],
          [103, 0, 17, 12, -49],
        ],
        { layer: "hair", folds: 0.13, sides: 72 },
      );
      for (const side of [-1, 1]) {
        const x = 43 * side;
        loft(
          skull,
          [
            [81, x, 4, 4, 22],
            [91, x, 1, 1, 23],
            [101, x, 4, 4, 25],
            [115, x, 1, 1, 27],
          ],
          { metal: 0.95, sides: 14 },
        );
      }
    }
  }
  if (pattern !== "scout") return;
  if (id === "wayfinder") return travellerHat(cut, head);
  // A dished, cocked brim rather than a flat disc.
  loft(skull, [
    [16, 0, 25, 30, -5],
    [23, 0, 36, 38, -4],
    [42, 0, 41, 50, -3],
    [60, 0, 47, 54],
    [67, 0, 50, 57],
    [72, 0, 53, 58],
  ]);
  loft(
    skull,
    [
      [69, 0, 49, 59],
      [74, 0, 74, 86],
      [78, 0, 94, 100],
      [81, 0, 108, 113],
      [85, 0, 111, 116],
      [88, 0, 108, 114],
      [85, 0, 92, 101],
      [79, 0, 51, 59],
    ],
    {
      sides: 88,
      shape(v, a) {
        v.y += -9 - 0.218 * v.x + 14 * (1 - Math.cos(a)) + 4 * Math.sin(2 * a);
      },
    },
  );
  const plume = joint("Plume", head, -36, 53, 34);
  for (let i = 0; i < 3; i++) {
    const plumeRings: Ring[] = [];
    for (let j = 0; j < 19; j++) {
      const u = j / 18;
      const size = 1 + Math.sin(Math.PI * u) * 9;
      plumeRings.push([
        55 - Math.sin(u * 2.28) * (45 - i * 6) + u * u * (i * 32 - 2),
        -38 - u * (107 + 10 * i),
        size * 1.22,
        size * 0.49,
        28 - 26 * u - i * 14,
      ]);
    }
    loft([plume], plumeRings, {
      sides: 14,
      detail: 0.89,
      shape(v, a) {
        v.y += Math.cos(a) * 8;
      },
    });
  }
  const braid = joint("Braid", neck, -51, 155, 62);
  for (let i = 0; i < 21; i++) {
    const y = 102 + i * 9.7,
      x = -44 - 29 * Math.sin(i / 11);
    const z = 31 + 42 * Math.min(1, i / 9);
    const r = 16 - 11 * (i / 20) ** 2;
    loft(
      [braid],
      [
        [y - 12, x, r * 0.6, 7, z],
        [y, x + (i % 2 ? -3 : 3), r, r, z],
        [y + 14, x, r * 0.55, 6, z + 5],
      ],
      { sides: 22, folds: 0.08 },
    );
  }
  return { plume, braid };
}
