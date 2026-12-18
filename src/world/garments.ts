import { beastCoat, coatPanels } from "./beastCoat";
import { vestments } from "./vestments";
import { mageVesture } from "./magic/vesture";
import { gown } from "./magic/gowns";
import { tabards } from "./magic/tabards";
import { tuckSleeves, raisedCollar, trimmings } from "./trimmings";
import type { Costume } from "./costume";
import type { Joint, Tailor, Ring } from "./tailor";

export function dress(cut: Tailor, fit: Costume, id: string, body: Joint[]) {
  if (id === "frostthorn" || id === "bonecaller") return tabards(cut, fit, id === "frostthorn", body);
  if (id === "moonveil" || id === "mothwitch") return gown(cut, fit, id === "moonveil", body);
  if (id === "stormbinder" || id === "cinder") return mageVesture(cut, fit, id === "cinder", body);
  if (id === "gravehand" || id === "palesaint") return vestments(cut, fit, id === "palesaint", body);
  const { loft, joint } = cut;
  const [chest, spine, root] = body;
  const pattern = fit.pattern ?? id;
  if (fit.pattern) trimmings(cut, fit, id, body);
  const { shoulder, waist, depth, span, hem, train } = fit;
  const knight = pattern === "warden",
    brute = pattern === "brute",
    mage = pattern === "deepcaller";
  const scout = pattern === "scout",
    blood = pattern === "bloodbound",
    hood = pattern === "stalker";
  const fitted = scout || blood || id === "ironwright";
  const belt = fit.belt ?? (fitted || mage || hood ? 346 : 365);
  // Shorten the taper for low belts so the hip seam always falls below it.
  const taperEnd = fit.pattern ? Math.min(belt + 38, belt + (451 - belt) * 0.43) : belt + 38;
  const hipLine = fit.pattern ? Math.max(421, belt + (451 - belt) * 0.75) : 421;
  const beast = id === "greyfang" || id === "redtusk";
  const raised = id === "rook" || id === "tidereader";
  const cape = joint("Mantle", chest, 0, 172, -31);
  const skirt = joint("Train", cape, 0, 435, -68);
  const tail = joint("Hem", skirt, 0, 701, -92);
  const fabric = [cape, skirt, tail];
  const opening = fitted ? 0.59 : knight ? 1.08 : mage ? 0.32 : 0.95;
  const start = fitted ? belt - 14 : raised ? 153 : 124;
  const hemRise = id === "bellknight" || id === "ironwright" ? 14 :
    id === "greyfang" || id === "redtusk" ? 72 : blood ? 133 : knight ? 93 : 48;
  const rows: Ring[] = [];
  for (let j = 0; j <= 29; j++) {
    const u = j / 29;
    const y = start + u * (hem - start);
    const top = y < 224 ? (y - start) / (224 - start) : 1;
    const progress = Math.max(0, (y - (fitted ? start : 224)) / (hem - (fitted ? start : 224)));
    const chestWidth = fitted ? waist + 6 : shoulder + 24;
    const width = taper(chestWidth, span, progress ** (fitted ? 0.83 : 0.79)) * (0.28 + 0.72 * top);
    const back = taper(depth, train, progress) * (0.4 + 0.6 * top);
    const flare = id === "redtusk" ? 0.19 : 0.56;
    const front = fitted || mage ? depth * (0.91 + flare * progress) : 22 + 37 * progress;
    rows.push([y, 0, width, (back + front) / 2, (front - back) / 2]);
  }
  loft(fabric, rows, {
    layer: "mantle",
    gap: opening,
    sides: 144,
    folds: brute ? 0.098 : 0.065,
    rearWidth: knight ? 0.94 : brute ? 0.86 : 0.97,
    shape(v, a, j) {
      const fall = Math.max(0, Math.cos(a - Math.PI));
      const end = (j / 29) ** 4;
      const line = Math.abs(Math.sin(a));
      const wear = Math.sin(a * 23) + 0.38 * Math.sin(49 * a);
      v.y -= end * ((brute || hood ? 38 : 9) * (1 + wear) + hemRise * line ** 4);
      if (knight || mage) v.y -= end * 11 * (1 - fall);
      if (brute) v.x += 4 * Math.sin(a * 17 + v.y / 17);
      tuckSleeves(v, fit);
    },
  });

  const width = shoulder * (brute ? 0.92 : 1.02);
  const panels: Ring[] = beast ? coatPanels(fit, id === "greyfang", belt) : [
    [raised ? 139 : 123, 0, 30, 35, 6],
    [151, 0, shoulder * 0.58, depth * 0.67],
    [182, 0, width * 0.89, depth * 0.8],
    [205, 0, width, depth * 0.94],
    [233, 0, width, depth * 1.02, 2],
    [259, 0, width * 0.97, depth * 1.11, 6],
    [283, 0, width * 0.9, depth, 6],
    [319, 0, waist + 6, depth * 0.91, 5],
    [belt, 0, waist, depth * 0.86, 2],
  ];
  loft(
    body,
    [
      ...panels,
      [taperEnd, 0, waist + 10, depth],
      [hipLine, 0, waist + 18, depth],
      [451, 0, waist + 16, depth * 0.88],
      [482, 0, waist + 4, depth * 0.7],
      [504, 0, waist * 0.5, depth * 0.47],
    ],
    {
      linedBodice: beast,
      sides: 84, metal: brute ? 0.76 : knight ? 0.31 : 0.16, folds: mage ? 0.06 : 0.01,
      // Fabric beneath a mask or a long beard is only visible at an angle.
      texel: raised ? p => [fit.face + p.x, fit.side - p.z, fit.back - p.x,
        Math.max(167, p.y * fit.floor / 1000)] : undefined,
    },
  );

  // Rolled collar, cowl and folded layers over the shoulder.
  const collar = blood ? 112 : 140;
  if (raised) raisedCollar(cut, chest, id);
  else if (beast) beastCoat(cut, fit, chest, spine, id === "greyfang", belt);
  else loft(
    [chest],
    [
      [collar, 0, 49, 51],
      [collar + 7, 0, 55, 57],
      [155, 0, 60, 57],
      [170, 0, 74, 63],
      [185, 0, 79, 67],
      [207, 0, 82, 72],
      [219, 0, 69, 61],
    ],
    {
      sides: 92,
      folds: 0.066,
      gap: blood ? 0.68 : 0,
      shape(v, a) {
        v.y += Math.max(0, Math.cos(a)) ** 3 * (scout ? 20 : 14);
      },
    },
  );
  if (hood || mage || id === "brute") {
    const mantleWidth = id === "tidereader" ? 170 : brute ? 215 : mage ? 149 : 169;
    const layers = hood ? 3 : 2;
    for (let i = 0; i < layers; i++) {
      const r = mantleWidth - i * 10;
      const y = (id === "tidereader" ? 326 : id === "rook" ? 343 : brute ? 250 : hood ? 287 : 237) - 32 * i;
      loft(
        [chest],
        [
          [brute ? 99 : raised ? 151 : 143, 0, 57, 54, -7],
          [raised ? 176 : 159, 0, r * 0.74, depth * 0.84, -20],
          [raised ? 207 : 180, 0, r * 0.91, depth, -14],
          [y - 20, 0, r * 0.99, depth * 1.17, -10],
          [y, 0, r, depth * 1.19, -8],
        ],
        {
          sides: 104,
          folds: brute ? 0.108 : 0.039,
          gap: brute ? 1.11 : raised ? 0.32 : 0.14,
          shape(v, a, row) {
            if (raised) v.y += Math.max(0, Math.cos(a)) ** 3 * Math.max(0, 18 - row * 10);
            v.y -= (row / 4) ** 2 * (44 * Math.cos(a) + 6 * Math.sin(19 * a));
          },
        },
      );
    }
  }

  // Belt edge piping and individual buckle, scabbard and purse forms.
  if (!beast) for (const [y, height, edge] of [
    [belt, 32, 7],
    [belt - 15, 4, 9],
    [belt + 15, 5, 10],
  ]) {
    const side = waist + edge * (fit.pattern ? 0.36 : 1);
    loft(
      [spine],
      [
        [y - height / 2, 0, side, depth + edge, 2],
        [y, 0, side + 3, depth + edge + 2, 2],
        [y + height / 2, 0, side + 2, depth + edge, 2],
      ],
      { sides: 72, metal: 0.42 },
    );
  }
  if (id !== "redtusk") loft(
    [spine],
    [
      [belt - 18, 3, 17, 6, depth + 9],
      [belt - 14, 3, 24, 9, depth + 9],
      [belt + 13, 3, 24, 9, depth + 9],
      [belt + 18, 3, 17, 5, depth + 9],
    ],
    { sides: 24, metal: 0.84 },
  );
  for (const s of [-1, 1]) {
    const x = s * waist;
    const z = depth * 0.67;
    const mid = belt + 65;
    if (id === "bellknight" || id === "crimson" || id === "redtusk") continue;
    if ((mage || blood || id === "rook") && s > 0) continue;
    loft(
      [root],
      [
        [belt + 5, x, 15, 13, z],
        [mid - 36, x, 25, 19, z + 3],
        [mid - 18, x + s * 7, 28, 23, z + 5],
        [mid + 14, x + s * 11, 28, 26, z + 6],
        [mid + 31, x + s * 13, 19, 17, z + 5],
      ],
      { metal: 0.22 },
    );
  }
  if (mage || brute) {
    // Pleats fall over the legs. The shortened front of the kilt opens
    // over the kneecaps while its rear drapes into the mantle.
    const skirtWidth = mage ? 178 : 171;
    const panels: Ring[] = [];
    for (let i = 0; i <= 19; i++) {
      const u = i / 19;
      panels.push([
        375 + u * (mage ? 566 : 397),
        0,
        taper(waist, skirtWidth, u),
        depth * (0.92 + 0.43 * u),
        9 + 14 * u,
      ]);
    }
    loft(fabric, panels, {
      layer: "robe",
      sides: 142,
      folds: 0.089,
      shape(v, a, row) {
        tuckSleeves(v, fit);
        v.y -= (row / 19) ** 3 * (26 + 22 * Math.sin(a * 7) + 51 * Math.sin(a * 3) ** 2);
      },
    });
  }
  if (knight || hood) {
    const tabard: Ring[] = [];
    for (let i = 0; i <= 18; i++) {
      const u = i / 18;
      tabard.push([384 + u * (knight ? 491 : 280), 0, 43 + 23 * u, 17 + 12 * u, depth + 4 + u * 8]);
    }
    loft(fabric, tabard, {
      sides: 68,
      folds: 0.11,
      shape(v, a, row) {
        v.y -= (row / 18) ** 3 * (23 + 6 * Math.sin(18 * a) + 16 * Math.sin(a));
      },
    });
  }
  // Gold filigree and the pendant have a raised edge facing the candlelight.
  if (!beast && (blood || id === "deepcaller" || scout || id === "brute")) {
    const y = blood ? 204 : mage ? 268 : scout ? 431 : 199;
    const x = scout ? 84 : brute ? -90 : 0;
    const inset = blood && fit.pattern ? 13 : 6;
    const z = depth + (brute ? -29 : blood ? -inset : scout ? -2 : 9);
    const r = brute || scout ? 22 : 15;
    loft(
      [scout ? spine : chest],
      [
        [y - r, x, 4, 3, z],
        [y - r * 0.62, x, r * 0.83, 6, z + 2],
        [y, x, r, 9, z + 2],
        [y + r * 0.65, x, r * 0.8, 6, z + 2],
        [y + r, x, 3, 3, z],
      ],
      { sides: 28, metal: 0.83, detail: fit.pattern ? 0.25 : 0.77 },
    );
  }
  return { skirt, tail };
}

function taper(a: number, b: number, u: number) {
  return a + (b - a) * u;
}
