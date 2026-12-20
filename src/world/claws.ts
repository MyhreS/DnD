import { MathUtils } from "three";
import { ichor } from "./ichor";
import { sinew, type Knot } from "./sinew";
import type { Joint, Tailor } from "./tailor";

// Follow the individual knuckles and nail beds in the front painting.
// X and Y are sheet pixels; Z is relative to the wrist. The fingers fan
// out in depth so they also read as a hand in the two side views.
const hands: Record<"grave" | "outer" | "inner", Knot[][]> = {
  grave: [
    [
      [448, 514, 4, 20], [429, 530, 18, 17], [412, 547, 36, 15], [402, 565, 49, 11],
      [397, 582, 57, 13], [398, 598, 63, 9], [405, 623, 66, 6], [418, 642, 63, 0.6],
    ],
    [
      [465, 523, 16, 19], [467, 550, 32, 17], [469, 578, 42, 13], [469, 601, 45, 17],
      [460, 620, 51, 13], [449, 641, 47, 14], [439, 658, 40, 9], [422, 673, 30, 5],
      [405, 679, 16, 0.5],
    ],
    [
      [483, 521, 2, 18], [487, 556, 10, 17], [496, 586, 15, 13], [503, 617, 15, 15],
      [500, 639, 12, 12], [490, 662, 10, 14], [476, 680, 7, 10], [458, 703, -1, 6],
      [437, 719, -16, 0.4],
    ],
    [
      [489, 522, -21, 17], [500, 552, -16, 12], [512, 581, -15, 13], [516, 607, -17, 11],
      [521, 627, -20, 12], [512, 658, -25, 11], [508, 671, -25, 10], [493, 698, -30, 6],
      [473, 716, -42, 0.5],
    ],
    [
      [481, 520, -34, 13], [489, 546, -40, 12], [499, 565, -49, 11], [511, 582, -54, 11],
      [510, 611, -57, 9], [512, 628, -61, 9], [501, 651, -64, 7], [476, 676, -72, 0.5],
    ],
  ],
  outer: [
    [
      [544, 531, 13, 15], [530, 550, 21, 13], [512, 572, 34, 12], [500, 592, 46, 8],
      [491, 611, 53, 9], [485, 629, 58, 5], [481, 650, 59, 3], [483, 671, 56, 0.4],
    ],
    [
      [541, 551, 21, 13], [536, 578, 29, 11], [531, 604, 32, 10], [525, 625, 34, 7],
      [518, 650, 37, 9], [508, 668, 36, 6], [502, 684, 34, 7], [487, 705, 25, 4],
      [474, 728, 11, 0.35],
    ],
    [
      [551, 543, 4, 11], [552, 575, 8, 11], [551, 605, 9, 12], [547, 629, 8, 9],
      [545, 660, 6, 10], [538, 683, 3, 9], [529, 705, -1, 8], [509, 734, -10, 5],
      [489, 759, -28, 0.4],
    ],
    [
      [555, 540, -12, 10], [562, 575, -10, 10], [565, 604, -12, 10], [560, 631, -15, 9],
      [556, 656, -19, 8], [549, 679, -23, 8], [538, 699, -28, 6], [519, 728, -43, 0.4],
    ],
    [
      [552, 542, -26, 9], [559, 569, -28, 9], [563, 600, -31, 9], [560, 625, -33, 7],
      [558, 648, -41, 7], [548, 666, -45, 6], [532, 685, -52, 4], [518, 696, -61, 0.35],
    ],
  ],
  inner: [
    [
      [417, 523, 8, 10], [408, 538, 15, 8], [400, 547, 24, 6], [395, 562, 32, 5],
      [392, 579, 39, 5], [390, 595, 40, 3], [391, 604, 38, 0.3],
    ],
    [[424, 527, 9, 10], [421, 545, 16, 8], [419, 562, 19, 7], [415, 586, 20, 7], [404, 607, 18, 5], [389, 629, 8, 0.3]],
    [[428, 529, 0, 10], [428, 546, 4, 7], [428, 563, 5, 7], [424, 591, 4, 7], [414, 615, 0, 5], [395, 636, -10, 0.35]],
    [
      [432, 528, -10, 8], [433, 543, -8, 7], [433, 562, -10, 6], [430, 583, -13, 6],
      [422, 600, -17, 5], [408, 622, -27, 0.4],
    ],
    [[431, 527, -17, 7], [434, 546, -18, 6], [433, 561, -22, 5], [431, 580, -26, 5], [415, 603, -34, 0.35]],
  ],
};

// Trace the exposed veins on the Saint's upper arm. Follow them across
// the backs of his hands, where the fingers overlap in the painting.
const tendon = [
  [411, 239, 14], [424, 258, 15], [442, 279, 15],
  [462, 297, 14], [474, 312, 14], [477, 339, 11],
];
function fingerSkin(t: number, angle: number): [number, number] {
  const at = t * (tendon.length - 1);
  const i = Math.min(tendon.length - 2, Math.floor(at));
  const between = (axis: number) => MathUtils.lerp(tendon[i][axis], tendon[i + 1][axis], at - i);
  return [between(0) + between(2) * Math.sin(2 * angle), between(1) + 4 * Math.cos(angle)];
}

export function claws(cut: Tailor, wrist: Joint, side: number, kind: keyof typeof hands) {
  const grave = kind === "grave";
  const palm = grave ? 462 : kind === "inner" ? 431 : 547;
  const scale = 1000 / (grave ? 1015 : 1018);
  const threads: ReturnType<typeof ichor>[] = [];
  const flex = hands[kind].map((path, index) => {
    const knots = path.map(([x, y, z, r]): Knot => [wrist.x + (x - palm) * side, y * scale, wrist.z + z, r]);
    // Each root nests inside the palm, even when the hand is flexed.
    knots[0][2] = (knots[0][2] + wrist.z * 2) / 3;
    if (index > 0) knots[0][1] -= 8;
    const phalanges: Joint[] = [];
    // The shorter hands have just one segment beyond the nail bed.
    const nail = knots.length - (kind === "inner" ? 2 : 3);
    for (const [name, point] of [["Finger", 0], ["Knuckle", 2], ["Tip", nail]] as const) {
      const [x, y, z] = knots[point];
      phalanges.push(cut.joint(wrist.bone.name + name + index, phalanges.at(-1) ?? wrist, x, y, z));
    }
    // A talon has its own finish and a taper down to a sharp point.
    const draw = (part: Knot[], horn: boolean) => sinew(cut, phalanges, part, {
      layer: grave && !horn ? "ichor" : "bone",
      sides: kind === "inner" ? 10 : 14, steps: 3,
      paint(p, a, r, t) {
        if (horn) {
          // One continuous highlight along the inside edge of the hook.
          const b = Math.sin(a - 0.32);
          if (grave) return [397 + 10 * t + (7 - 3 * t) * b, 585 + 35 * t];
          return [488 - 24 * t + (5.3 - 3.5 * t) * b, 676 + 39 * t];
        }
        if (!grave) return fingerSkin(t, a + index * 0.72 + t * 0.7);
        return [258 + p.x * side + 0.75 * r * Math.sin(2 * a), p.y / scale];
      },
    });
    draw(knots.slice(0, nail + 1), false);
    const [x, y, z, r] = knots[nail];
    const [px, py, pz] = knots[nail - 1];
    // Seat the base of the nail under the last knuckle. Two butt-ended
    // curves would leave a bright wedge at the joint as the finger flexes.
    draw([
      [x * 0.65 + px * 0.35, y * 0.65 + py * 0.35, z * 0.65 + pz * 0.35, r * 0.68],
      ...knots.slice(nail),
    ], true);
    // Extensor tendons rise across the back of the palm, then sink into
    // the separate finger bones. Stagger the knuckles in depth.
    if (!grave && index > 0) {
      const outer = kind === "outer";
      const [fx, fy, fz, fr] = knots[1];
      const dz = (2.5 - index) * (outer ? 16 : 8);
      const knuckle = outer ? 24 : 11;
      sinew(cut, [wrist, phalanges[0]], [
        [wrist.x + side * 9, wrist.y + 4, wrist.z + 0.4 * dz, 1.2],
        [wrist.x + side * knuckle * 0.64, wrist.y + 24, wrist.z + 0.75 * dz, fr * 0.41],
        [wrist.x + side * knuckle * 0.49, fy - 19, wrist.z + dz, fr * 0.43],
        [fx + side * fr * 0.56, fy + 3, fz, fr * 0.59],
        [fx, fy + 14, fz, 1.2],
      ], {
        layer: "bone", sides: 9, steps: 2,
        paint: (_, a, __, t) => fingerSkin(t * 0.38, a + index * 0.72),
      });
    }
    if (grave && index >= 1 && index <= 3) {
      const [tx, ty, tz] = knots[knots.length - 2];
      threads.push(ichor(cut, phalanges[2], "ClawDrip" + index, [tx, ty, tz], [0, 62, 88, 51][index], index));
    }
    return phalanges;
  });
  return (t: number, curl: number) => {
    flex.forEach((phalanges, i) => {
      const phase = 1.42 * t + 0.95 * i + side + (kind === "inner" ? 2.4 : 0);
      const bend = 0.006 * Math.sin(phase) + (grave ? 0.047 : 0.035) * curl;
      phalanges[0].bone.rotation.z = (i ? -1 : 1) * side * bend;
      phalanges[1].bone.rotation.z = -side * 0.59 * bend;
      phalanges[2].bone.rotation.x = 0.009 * Math.sin(phase - 0.45);
    });
    for (const drip of threads) drip(t);
  };
}
