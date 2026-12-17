import type { Costume } from "./costume";
import type { Joint, Ring, Tailor } from "./tailor";

// Coordinates in the turnaround, from crown down through the beard. Front
// and back depths are measured from the profile's ear, in opposite directions.
// A negative back depth tapers the jaw out over the neck.
type Section = [y: number, radius: number, front: number, back: number];
type Face = {
  center: number;
  eyes: number;
  nose: number;
  ear?: [height: number, width: number, depth: number];
  sections: Section[];
};

const faces: Record<string, Face> = {
  crimson: {
    center: -2, eyes: 66, nose: 81, ear: [78, 40, -3],
    sections: [
      [7, 5, 18, 1], [10, 17, 31, 17], [16, 28, 44, 31], [23, 35, 49, 38],
      [32, 41, 51, 48], [43, 45, 56, 50], [53, 44, 61, 52], [61, 43, 61, 53],
      [67, 41, 62, 52], [72, 40, 65, 51], [78, 40, 71, 49], [82, 40, 73, 48],
      [86, 39, 69, 46], [91, 38, 67, 42], [96, 36, 70, 39], [101, 36, 68, 36],
      [107, 35, 67, 27], [114, 34, 70, 5], [119, 31, 71, -16], [125, 25, 71, -34],
      [131, 17, 66, -45], [134, 8, 61, -52],
    ],
  },
  ironwright: {
    center: -1, eyes: 82, nose: 100, ear: [91, 45, 0],
    sections: [
      [25, 15, 36, 31], [31, 26, 46, 39], [38, 35, 51, 40], [46, 41, 54, 45],
      [54, 45, 59, 48], [62, 45, 63, 51], [69, 45, 68, 54], [74, 45, 68, 54],
      [81, 43, 65, 54], [87, 42, 69, 51], [94, 42, 73, 47], [100, 42, 77, 44],
      [104, 42, 74, 42], [110, 42, 75, 38], [117, 41, 73, 24], [124, 39, 72, 3],
      [132, 36, 75, -19], [142, 30, 78, -38], [150, 22, 79, -54], [157, 13, 78, -64],
      [163, 3, 75, -71],
    ],
  },
  tidereader: {
    center: -2, eyes: 76, nose: 94,
    sections: [
      [9, 6, 18, -3], [14, 21, 38, 12], [21, 30, 45, 24], [31, 39, 50, 37],
      [44, 45, 51, 44], [56, 51, 56, 49], [65, 53, 61, 54], [70, 53, 61, 56],
      [76, 53, 62, 58], [84, 52, 68, 62], [90, 50, 71, 67], [94, 49, 73, 67],
      [99, 46, 66, 64], [105, 45, 68, 62], [112, 42, 64, 54], [117, 38, 63, 34],
      [125, 32, 65, -5], [132, 26, 67, -28], [143, 18, 67, -49], [153, 11, 68, -58],
      [164, 2, 69, -66],
    ],
  },
  wayfinder: {
    center: 0, eyes: 92, nose: 110, ear: [104, 41, 6],
    sections: [
      [53, 20, 32, 31], [63, 36, 47, 39], [72, 42, 56, 47], [80, 42, 62, 49],
      [86, 41, 65, 51], [92, 39, 64, 49], [97, 39, 68, 48], [104, 39, 74, 46],
      [110, 39, 77, 45], [114, 38, 72, 43], [118, 38, 70, 40], [124, 38, 71, 34],
      [129, 37, 69, 20], [134, 36, 70, 5], [141, 33, 73, -16], [147, 30, 73, -35],
      [153, 22, 70, -51], [158, 8, 66, -58],
    ],
  },
};

export function humanHead({ loft }: Tailor, fit: Costume, id: string, head: Joint) {
  const face = faces[id];
  if (!face) return false;
  const { center, eyes, nose, ear, sections } = face;
  const scale = 1000 / fit.floor;
  const rings: Ring[] = sections.map(([y, r, front, back]) => [y * scale, center, r, (front + back) / 2, (front - back) / 2]);
  loft([head], rings, {
    layer: "face",
    sides: 112,
    metal: 0,
    shape(p, a) {
      const front = Math.max(0, Math.cos(a));
      const y = p.y / scale;
      const bridge = Math.exp(-(((y - nose + 3) / 12) ** 2));
      const socket = Math.exp(-(((y - eyes) / 5) ** 2));
      const beard = Math.max(0, (y - nose - 8) / 55);
      p.z += (front ** 32 - front ** 3) * (bridge * 16 + 3);
      p.z -= socket * front ** 3 * 4.5 * Math.sin((p.x - center) / 11) ** 2;
      const texture = 0.12 + 0.45 * beard + (id === "tidereader" ? 0.87 : 0.4) * (1 - front ** 3);
      const wave = Math.cos(26 * a + y * 0.11) * texture;
      p.x += Math.sin(a) * wave;
      p.z += Math.cos(a) * wave;
    },
  });
  if (id === "tidereader") {
    // The curls fall below the ear, behind the separately tapered beard.
    loft([head], [
      [44, -3, 45, 42, -2], [61, -3, 53, 54, -2], [82, -3, 54, 57, -4],
      [97, -3, 49, 63, -4], [110, -3, 47, 58, -3], [121, -3, 45, 53, -3],
      [129, -3, 38, 48, -1],
    ], { sides: 86, gap: 1.44, folds: 0.042, metal: 0 });
  }
  if (ear) {
    const [height, width, depth] = ear;
    for (const side of [-1, 1]) {
      const lobe: Ring[] = [];
      for (let i = 0; i <= 15; i++) {
        const t = i * Math.PI / 15;
        const radius = Math.sin(t);
        lobe.push([(height - 15 * Math.cos(t)) * scale, center + (width - 2 + Math.cos(t) * 2) * side,
          1 + radius * 5.5, 1 + radius * 10, depth - 4 * Math.cos(t)]);
      }
      loft([head], lobe, { metal: 0, sides: 36 });
    }
  }
  return true;
}
