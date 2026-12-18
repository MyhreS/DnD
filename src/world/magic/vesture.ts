import type { Costume } from "../costume";
import type { Joint, Ring, Tailor } from "../tailor";
import { tuckSleeves } from "../trimmings";

// Front and rear hems differ markedly on these two turnarounds. Keep
// the front open below the belt and let a second layer fall behind it.
export function mageVesture(cut: Tailor, fit: Costume, fire: boolean, body: Joint[]) {
  const { joint, loft } = cut;
  const [chest, spine, hips] = body;
  const { waist, depth, shoulder, hem, span, train } = fit;
  const belt = fit.belt!;
  const yoke = joint("Mantle", chest, 0, 172, -31);
  const skirt = joint("Train", yoke, 0, 435, -68);
  const tail = joint("Hem", skirt, 0, 701, -92);
  const drape = [yoke, skirt, tail];
  const width = shoulder * 1.04;
  loft(body, [
    [113, 0, 32, 43], [137, 0, 58, 58], [151, 0, width * .72, depth * .82],
    [174, 0, width * .96, depth * .93], [196, 0, width, depth],
    [222, 0, width, depth * 1.04, 3], [260, 0, width * .91, depth * 1.05, 4],
    [286, 0, width * .88, depth, 6], [316, 0, waist + 6, depth * .93, 5],
    [belt, 0, waist, depth * .93, 4], [398, 0, waist + 9, depth],
    [447, 0, waist + 17, depth * .93], [481, 0, waist + 10, depth * .75], [501, 0, waist * .68, depth * .58],
  ], { sides: 100, linedBodice: true, folds: .021 });

  // The high collar is open in front, away from the face. The Magus has a
  // wide upturned lip and the Stormbinder's lapels descend to his amulet.
  const collar: Ring[] = fire ? [
    [51, 0, 122, 78, -26], [55, 0, 121, 78, -26], [71, 0, 103, 76, -23],
    [103, 0, 82, 70, -14], [127, 0, 73, 68, -9], [152, 0, 71, 74],
    [173, 0, 70, 85], [201, 0, 62, 99],
  ] : [
    [96, 0, 74, 68, -12], [100, 0, 75, 69, -12], [119, 0, 60, 62, -6],
    [139, 0, 56, 60], [161, 0, 64, 66], [197, 0, 64, 77], [234, 0, 66, 86],
  ];
  loft([chest], collar, { sides: 104, gap: .76, metal: .42,
    shape(p, a, row) {
      p.y += (fire ? 18 : 9) * Math.sin(a) ** 2 * Math.max(0, 1 - row / 3);
    },
  });

  const panels: Ring[] = [];
  for (let i = 0; i <= 34; i++) {
    const u = i / 34;
    const reach = waist + 4 + (span - waist - 4) * Math.pow(u, .84);
    const back = depth + (train - depth) * u;
    const front = depth + u * (fire ? 39 : 47);
    panels.push([belt + u * (hem - belt), 0, reach, (back + front) / 2, (front - back) / 2]);
  }
  loft(drape, panels, {
    sides: 152, layer: "mantle", folds: fire ? .068 : .038,
    aperture: i => (fire ? .21 : .19) + (fire ? .13 : .25) * i / 34,
    shape(p, a, i) {
      const u = i / 34, s = Math.abs(Math.sin(a));
      const ragged = Math.sin(31 * a) + .35 * Math.sin(53 * a);
      p.y -= u ** 4 * (s ** 2 * (fire ? 109 : 96) + (fire ? 28 : 8) * (1 + ragged));
      tuckSleeves(p, fit);
    },
  });
  if (fire) {
    // A row of long tassets and a narrow central pennant between the boots.
    loft(drape, panels.map(([y], i) => [y, 0, 97 + i * 1.58, 86 + i * 1.12, 6]), {
      layer: "robe", sides: 116, folds: .065,
      shape(p, a, i) { p.y -= (i / 34) ** 3 * (146 + 29 * Math.cos(9 * a)); },
    });
    loft(drape, panels.map(([y], i) => [y, -7 * i / 34, 27 + i * .6, 7, 108 + i * .91]), {
      folds: .045, sides: 36, detail: 1,
      shape(p, a, i) { p.y -= (i / 34) ** 5 * Math.abs(Math.sin(a)) * 63; },
    });
  }
  for (const h of [-16, 0, 16]) {
    const r = h ? 3 : 16;
    loft([spine], [[belt + h - r, 0, waist + 3, depth], [belt + h, 0, waist + 7, depth + 5],
      [belt + h + r, 0, waist + 4, depth + 3]], { sides: 80, metal: .43 });
  }
  const etching = { detail: 1, sides: 36, metal: .83 };
  const jewel = (parent: Joint, x: number, y: number, z: number, r: number, d: number) => {
    const rings: Ring[] = [];
    for (let i = 0; i <= 18; i++) {
      const a = Math.PI * i / 18;
      rings.push([y - r * Math.cos(a), x, 1 + r * Math.sin(a), 1 + d * Math.sin(a), z]);
    }
    loft([parent], rings, etching);
  };
  if (fire) {
    jewel(chest, 4, 262, 109, 35, 30);
    jewel(spine, 5, belt, 104, 27, 10);
    for (const x of [78, 100, 122]) loft([hips], [
      [414, x - 11, 7, 8, 95], [426, x - 5, 11, 12, 101], [437, x - 5, 9, 10, 102],
      [497, x + 5, 9, 10, 108], [505, x + 6, 11, 11, 109], [510, x + 6, 9, 10, 110],
    ], etching);
  } else {
    loft([chest], [[171, 4, 2, 3, 80], [200, 4, 26, 16, 83], [229, 4, 1, 2, 81]], etching);
    // A brass-bound book hangs at the left hip. Bevel each corner.
    loft([hips], [[385, 54, 28, 9, 84], [390, 55, 34, 16, 85],
      [476, 68, 34, 16, 88], [486, 69, 31, 14, 87]], {
      ...etching, sides: 48, metal: .42,
      shape(p, a) { p.y -= Math.sin(a) * 5; p.z -= Math.sin(a) * 14; },
    });
  }
  return { skirt, tail };
}
