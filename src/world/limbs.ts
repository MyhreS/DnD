import type { Costume } from "./costume";
import { crookedLeg } from "./crookedLeg";
import { pinions } from "./magic/regalia";
import { capes } from "./magic/gowns";
import { cathedralArmour } from "./magic/bonecaller";
import { ermine } from "./magic/frostthorn";
import { phalanges, wristBones } from "./magic/phalanges";
import type { Joint, Ring, Tailor } from "./tailor";

export function legs(cut: Tailor, fit: Costume, id: string, root: Joint, s: number) {
  if (id === "palesaint" && s === 1) return crookedLeg(cut, root);
  const { joint, loft } = cut;
  const { hip, knee, ankle, sole } = fit;
  const pattern = fit.pattern ?? id;
  const knight = pattern === "warden",
    brute = pattern === "brute";
  const side = s < 0 ? "Right" : "Left";
  const thigh = joint(side + "Thigh", root, s * hip, 420);
  const shin = joint(side + "Shin", thigh, s * knee, 668, 12);
  const foot = joint(side + "Foot", shin, s * ankle, 898);
  const toe = joint(side + "Toe", foot, s * ankle, 956, 64);
  const leg = [thigh, shin, foot, toe];
  const r = brute ? 60 : knight || id === "redtusk" ? 49 : id === "palesaint" ? 34 : 39;
  const x = s * knee,
    y = s * ankle;
  const mid = (x + y) / 2;
  // In the Saint's profile the human boot and the trouser leg above it
  // are both forward of the crooked leg.
  const sideOffset = id === "palesaint" ? fit.shoeOffset : 0;
  loft(
    leg,
    [
      [397, s * hip, hip, 55],
      [452, s * hip, hip + 5, 65],
      [485, s * (hip + 5), hip + 6, 74],
      [525, s * (hip + 10), hip, 71, 5],
      [574, (s * (hip + knee)) / 2, r + 6, 61, 7],
      [611, x * 0.94, r, 56, 9],
      [644, x * 0.96, r, 52, 10],
      [670, x, r, 48, 12],
      [703, x, r - 1, 47, 13],
      [731, x * 0.7 + y * 0.3, r - 3, 40, 10],
      [793, mid, r - 5, 42],
      [843, mid * 0.3 + y * 0.7, r - 8, 40, -3],
      [884, y, r - 10, 34],
      [931, y, sole - 5, 32],
    ],
    { folds: 0.027, metal: knight ? 0.47 : 0.18, sideOffset },
  );
  if (knight || brute) {
    loft(
      [shin],
      [
        [632, x, 6, 11, 51],
        [653, x, r * 0.76, 31, 47],
        [681, x, r * 0.89, 38, 45],
        [715, x, r * 0.86, 32, 44],
        [739, x, r * 0.7, 24, 46],
        [748, x, 7, 9, 55],
      ],
      {
        metal: 0.84,
        shape(v, a) {
          v.y -= Math.cos(a) * 8;
        },
      },
    );
  }
  const metal = knight ? 0.81 : brute ? 0.61 : 0.22;
  const high = knight || brute ? 729 : 692;
  loft(
    [shin, foot],
    [
      [high, x, r, 49, 6],
      [high + 6, x, r + 3, 54, 8],
      [high + 22, x, r - 1, 51, 6],
      [high + 35, mid, r - 1, 52, 4],
      [812, mid, sole + 1, 48, 2],
      [867, y, sole - 6, 37, 2],
      [893, y, sole - 6, 39, 5],
      [919, y, sole - 3, 43, 7],
      [943, y, sole - 1, 45, 12],
    ],
    { metal, sideOffset },
  );
  for (const level of knight ? [908, 920, 935] : [771, 863, 905]) {
    const bx = level < 812 ? mid : y;
    const d = level < 812 ? 52 : level < 890 ? 39 : 46;
    const w = level < 812 ? sole + 4 : sole - 3;
    loft(
      [shin, foot],
      [
        [level - 8, bx, w, d, 6],
        [level - 6, bx, w + 3, d + 3, 6],
        [level + 7, bx, w + 2, d + 4, 6],
        [level + 9, bx, w, d, 6],
      ],
      { sides: 40, metal: metal + 0.12, sideOffset },
    );
  }
  const tip = s * (ankle + (brute ? 9 : 5));
  const length = brute ? 90 : knight ? 83 : 72;
  const offset = fit.shoeOffset ?? (id === "bloodbound" ? -17 : 0);
  const z = length - 43;
  loft(
    [foot, toe],
    [
      [908, y, sole - 6, 37, 5],
      [933, y, sole - 2, 47, 9],
      [948, y, sole - 2, 57, 17],
      [958, tip, sole - 2, length - 7, z - 3],
      [967, tip, sole, length, z],
      [976, tip, sole + 1, length + 2, z],
      [983, tip, sole - 1, length - 1, z],
      [986, tip, sole, length, z],
      [993, tip, sole, length, z],
      [1000, tip, sole, length, z],
    ],
    { sides: 64, metal, sideOffset: offset },
  );
  return { thigh, shin, ankle: foot, sole: { x: tip, z, width: sole * 2, length: length * 2 } };
}

export function arms({ joint: attach, loft: sew }: Tailor, fit: Costume, id: string, chest: Joint, s: number) {
  const { shoulder, elbow, wrist } = fit;
  const pattern = fit.pattern ?? id;
  const knight = pattern === "warden",
    brute = pattern === "brute",
    mage = pattern === "deepcaller";
  const blood = pattern === "bloodbound",
    hood = pattern === "stalker";
  const gauntlet = knight || hood || brute;
  const side = s < 0 ? "Right" : "Left";
  const x = shoulder * s,
    e = elbow * s,
    w = wrist * s;
  const h = fit.handY ?? (brute ? 456 : 481);
  const boar = id === "redtusk";
  const casting = id === "stormbinder" || id === "cinder";
  const openHand = id !== "bonecaller";
  // Fit the wrist to the hand in the profile. Keep both the joints and the
  // fabric on that same line so the cuff follows the hand during the stride.
  const setback = (y: number) => {
    const u = Math.max(0, Math.min(1, (y - 272) / (h - 272)));
    // The puffed sleeve sits behind Red Tusk's lapel. His elbow stays
    // back in the resting pose as his hand reaches forward at the hip.
    return (55 - (fit.handZ ?? 55)) * u + (boar ? 41 * (1 - u) : 0);
  };
  const joint: Tailor["joint"] = (name, parent, x, y, z = 0) => attach(name, parent, x, y, z - setback(y));
  const loft: Tailor["loft"] = (bones, rows, options) => {
    if (!fit.pattern) return sew(bones, rows, options);
    const sections = rows.map(([y, x, r, d, z = 0]): Ring => [y, x, r, d, z - setback(y)]);
    if (options?.layer === "solid") return sew(bones, sections, options);
    sew(bones, sections, {
      ...options, layer: "sleeve",
      // His human arm is completely obscured in the profile painting.
      // Wrap the same red cloth around its seam, away from the mutation.
      texel: id === "gravehand" ? (p, _, i) => {
        const [, x, r, d, z = 0] = sections[i];
        return [fit.face + p.x, fit.face + x + (p.z - z) / d * r * 0.8, fit.back - p.x, p.y * fit.floor / 1000];
      } : options?.texel,
    });
  };
  const clavicle = joint(side + "Clavicle", chest, 0.57 * x, 169);
  const upper = joint(side + "UpperArm", clavicle, x, 202);
  const lower = joint(side + "Forearm", upper, e, 345);
  const hand = joint(side + "Hand", lower, w, h, 41);
  const arm = [clavicle, upper, lower, hand];
  const r = brute || boar ? 49 : knight || mage || casting || id === "bonecaller" ? 40 : 31;
  const d = id === "ironwright" ? 36 : gauntlet || mage || boar || casting ? 30 : 22;
  const metal = knight ? 0.77 : brute ? 0.55 : 0.19;
  const layer = id === "brute" && s < 0 ? "plate" : undefined;
  // Veteran's left arm is bare. Denser rings let its Blender shape key
  // shorten and round the muscle without moving the wrist or bracer.
  const exposed = id === "brute" && s > 0;
  const sleeve: Ring[] = exposed ? [
    [170,155,16,20], [183,155,40,41], [206,155,49,55],
    [229,158,49,53], [244,161,48,51], [255,164,46,49], [265,166,45,48],
    [275,170,45,48], [285,173,45,47], [295,177,44,46], [305,181,42,44],
    [315,185,39,42,1], [325,188,38,40,2], [335,191,37,37,3], [345,192,38,37,4],
    [355,192,41,37,7],
  ] : id === "gravehand" ? [
    [151, x * 0.65, 10, 19], [159, x * 0.78, 25, 33], [171, x * 0.91, 33, 45],
    [189, x, 36, 55], [219, x, 35, 54], [253, x + s * 4, 34, 50],
    [278, e * 0.95, 34, 49, -2], [299, e * 0.98, 35, 47, -2],
    [321, e, 35, 45], [337, e, 36, 44, 3], [355, e * 0.67 + w * 0.33, 35, 42, 7],
  ] : boar ? [
    [166, x * 0.8, 17, 27], [176, x * 0.9, 31, 45], [193, x, 41, 57],
    [209, x, 47, 62], [237, x + s * 6, 47, 64], [272, 0.6 * x + 0.4 * e, 45, 59],
    [304, e * 0.94, 49, 58, 2], [318, e * 0.97, 51, 59, 3],
    [328, e, 53, 61, 4], [331, e, 55, 63, 5], [337, e, 55, 64, 6],
    [346, e, 53, 62, 7], [349, e, 48, 59, 7], [352, e, 40, 48, 8],
    [361, e, 37, 44, 9],
  ] : [
    [170, x, 16, 20],
    [183, x, r * 0.81, 41],
    [206, x, r, 55],
    [236, x + s * 5, r, 53],
    [272, 0.6 * x + 0.4 * e, r * 0.91, 46, -2],
    [310, e * 0.95, r * 0.79, 39],
    [337, e, r * 0.77, 37, 3],
    [355, e, r * 0.84, 37, 7],
  ];
  loft(
    arm,
    [
      ...sleeve,
      [379, e * 0.6 + w * 0.4, r * 0.84, 38, 14],
      [404, e * 0.3 + w * 0.7, d + 2, 33, 24],
      [446, w, d - 3, 28, 35],
      [h, w, d - 6, 25, 42],
      [h + 14, w, d - 7, 22, 45],
    ],
    {
      layer, folds: exposed ? .012 : .046, metal: knight ? .51 : .08,
      texel: exposed ? (p, a) => {
        // Continue the skin from under the fur to the inner elbow. The coat
        // on the rear painting would otherwise appear across the biceps.
        if (p.y >= 355) return [fit.face+p.x, fit.side-p.z, fit.back-p.x, p.y*fit.floor/1000];
        const u = Math.max(0, Math.min(1, (p.y-246)/98));
        const along = 438 + 23*u;
        const y = 280 + 47*u;
        const shade = Math.sin(a);
        const blend = Math.max(0, Math.min(1, (p.y-239)/24));
        const lerp = (v: number, skin: number) => v + (skin-v)*blend;
        return [
          lerp(fit.face+p.x, along+26*shade),
          lerp(fit.side-p.z, 788-21*Math.cos(a)+9*u),
          lerp(fit.back-p.x, 1104-16*shade-9*u),
          lerp(p.y*fit.floor/1000, y),
        ];
      } : undefined,
      shape: boar ? (p, a, row) => {
        const rim = Math.max(0, Math.min(1, (p.y - 298) / 28, (375 - p.y) / 25));
        p.y += rim * (5 - 15 * s * Math.sin(a) - 8 * Math.cos(a) ** 2);
        if (row >= 9 && row <= 12) p.y += 1.6 * Math.sin(31 * a + row / 2);
      } : undefined,
    },
  );
  if (mage) {
    for (const [level, outer] of [
      [290, 53],
      [414, 53],
      [476, 44],
    ]) {
      const ax = level < 400 ? 0.68 * x + 0.32 * e : level > 450 ? w : e;
      const z = level > 400 ? 22 : -6;
      loft(
        arm,
        [
          [level - 99, ax * 0.9, 31, 39, z - 6],
          [level - 57, ax, 40, 47, z - 4],
          [level - 13, ax, outer, 57, z],
          [level, ax, outer + 2, 60, z],
          [level + 6, ax, outer, 55, z],
        ],
        {
          folds: 0.067,
          shape(v, a) {
            v.y += Math.sin(a) * s * 17;
          },
        },
      );
    }
  } else {
    const layers = knight || id === "ironwright" || (brute && s < 0) ? 3 : 1;
    const width = brute ? 65 : knight ? 51 : id === "gravehand" ? 38 : blood ? 35 : 34;
    if (casting) pinions(loft, arm, s, id === "cinder");
    else if (id === "frostthorn") ermine(loft, arm, s);
    else if (id === "bonecaller") cathedralArmour(loft, arm, s);
    else if (id === "moonveil" || id === "mothwitch") capes(loft, arm, s, id === "moonveil");
    else if (!boar && (id !== "brute" || s < 0))
      for (let i = 0; i < layers; i++) {
        const y = knight || brute ? 231 + 28 * i : id === "gravehand" ? 230 : 250;
        const a = x + s * i * 9;
        const reach = width - i * 6;
        const inset = id === "ironwright";
        loft(
          [upper],
          [
            [y - (inset ? 65 : 85), a - s * (inset ? 45 : 27), 10, 11],
            [y - (inset ? 55 : 66), a - s * (inset ? 24 : 12), reach * 0.63, 39],
            [y - 43, a, reach * 0.91, 57],
            [y - 12, a, reach, 61],
            [y - 7, a, reach + 3, 65],
            [y, a, reach + 4, 64],
            [y + 4, a, reach, 59],
          ],
          {
            layer,
            sides: 56,
            metal,
            folds: blood ? 0.098 : 0.023,
            shape(v, b) {
              v.y += s * 15 * Math.sin(b) - 5 * Math.cos(b);
            },
          },
        );
      }
    const top = gauntlet || casting ? 339 : id === "gravehand" ? 360 : 383;
    loft(
      id === "brute" ? [lower] : arm,
      [
        [top, e, r * 0.94, 42, 10],
        [top + 6, e, r + 2, 45, 10],
        [top + 20, e, r - 1, 42, 14],
        [top + 26, e, r - 3, 39, 16],
        [h - 41, w, d - 2, 32, 33],
        [h - 17, w, d - 4, 30, 38],
        [h - 10, w, d, 33, 41],
        [h, w, d + 1, 33, 43],
        [h + 3, w, d, 31, 43],
      ],
      {
        metal: gauntlet ? 0.79 : 0.32, folds: 0.022,
        // The rigid vambrace turns with the forearm. Keep the inner edge
        // on the same blued plate even when the arm is fully bent.
        texel: id === "brute" ? (p,a) => {
          const u = (p.y-top)/(h-top);
          const x = 193 + 17*u + (30-9*u)*Math.sin(a);
          const v = 355+95*u;
          const at = fit.face+s*x;
          return [at, at+(26-6*u)*Math.cos(a)-16*Math.sin(a), at-19*Math.sin(a), v];
        } : undefined,
      },
    );
  }
  const z = 55;
  const handWidth = id === "ironwright" ? 34 : gauntlet || boar || casting ? 26 : 20;
  if (id === "bonecaller") wristBones(loft, hand, w, h, s);
  else loft(
    [hand],
    [
      [h - 17, w, handWidth - 5, 23, z - 15],
      [h, w, handWidth - 3, 25, z - 9],
      [h + 21, w, handWidth, 29, z - 5],
      [h + 41, w, handWidth - 2, 27, z],
      [h + 51, w, handWidth - 6, 23, z],
    ],
    {
      // A raised palm can turn through almost 180 degrees. Reconstruct the
      // hidden skin from the painted back of the hand, clear of the gaps
      // in the original finger silhouette.
      layer: "solid", sides: 36, metal: gauntlet ? metal : .07,
      texel(p, a) {
        if (gauntlet) {
          const u = Math.max(0,(p.y-h+12)/63);
          const center = fit.face+w+s*(id==="brute" ? 5-19*u : 2-10*u);
          const width = 15+4*Math.sin(Math.PI*u);
          const front = center+width*Math.sin(a);
          return [front, center-width*Math.cos(a), front, (h+7+45*u)*fit.floor/1000];
        }
        const drift = Math.max(0, (p.y-h)*.15);
        return [fit.face + w + s*drift + Math.sin(a)*11, (p.y - .15*drift)*fit.floor/1000];
      },
    },
  );
  const digits: Joint[] = [];
  for (let i = 0; i < 5; i++) {
    const thumb = i === 0;
    const dx = w + s * (thumb ? -handWidth + 8 : 6);
    const dz = z + (thumb ? (openHand ? 17 : 23) : (2.5 - i) * 12);
    const y = h + (thumb ? 16 : 38);
    const len = (thumb ? 41 : [0, 48, 52, 48, 37][i]) * (id === "bonecaller" ? 1.32 : gauntlet ? 1.03 : 0.89);
    const proximal = joint(side + "Finger" + i, hand, dx, y, dz);
    const middle = joint(side + "Knuckle" + i, proximal, dx, y + len * 0.42, dz);
    const tip = joint(side + "Tip" + i, middle, dx - s * 8, y + len * 0.74, dz);
    digits.push(proximal, middle, tip);
    if (id === "bonecaller") {
      phalanges(loft, [proximal, middle, tip], dx, y, dz, s, len, i);
      continue;
    }
    const size = gauntlet ? 9 : 7;
    const end = dx - s * (thumb ? 4 : 18);
    loft(
      [proximal, middle, tip],
      [
        [y, dx, size, 7, dz],
        [y + len * 0.22, dx, size, 6.5, dz],
        [y + len * 0.45, dx - s * 4, size, 6.4, dz],
        [y + len * 0.51, dx - s * 5, size - 0.5, 6.2, dz],
        [y + len * 0.76, dx - s * 10, size - 1, 6, dz],
        [y + len * 0.91, end, size - 2, 5, dz],
        [y + len, end - s * 2, 2, 3, dz],
      ],
      {
        layer: "solid", sides: 14, metal: gauntlet ? metal : .06,
        texel(p, a) {
          if (gauntlet) {
            const v = Math.min(.99,(p.y-y)/len);
            const u = fit.face+w-s*(11+v*3+(i-2)*5);
            return [u+5*Math.sin(a), (h+43+v*33)*fit.floor/1000];
          }
          const offset = (p.y - h) * .17 + (i - 2) * 1.3;
          return [fit.face + w + s*offset + Math.sin(a)*4, (h+13+(p.y-h)*.48)*fit.floor/1000];
        },
      },
    );
  }
  return (t: number, stride: number, breath: number) => {
    clavicle.bone.rotation.z = s * 0.004 * breath;
    upper.bone.rotation.x = -s * 0.48 * stride;
    upper.bone.rotation.z = s * (0.008 + 0.009 * breath);
    lower.bone.rotation.x = -0.018 - 0.015 * Math.sin(t + s);
    hand.bone.rotation.y = 0.048 * Math.sin(t * 1.3 + s);
    digits.forEach((j, i) => {
      j.bone.rotation.z = -s * (0.056 + 0.035 * Math.sin(t * 1.7 + i * 0.17));
    });
  };
}
