import { MathUtils } from "three";
import type { Costume } from "./costume";
import type { Joint, Tailor, Ring } from "./tailor";

// Both hunters wear split coats. Keep all four hands clear of the
// fabric, including the insides of the Saint's two smaller wrists.
export function vestments(cut: Tailor, fit: Costume, saint: boolean, body: Joint[]) {
  const { joint, loft } = cut;
  const [chest, spine, root] = body;
  const { waist, depth, span, train, hem, face, side, back } = fit;
  const belt = fit.belt!;
  const scale = fit.floor / 1000;
  // The buckle in the rear view sits higher than either front belt.
  // Wrap a strip of uninterrupted leather round the flanks instead.
  const flank = (z: number) => saint ? back - z * 0.69 : back + 43 - z * 0.29;
  const coat = joint("Mantle", chest, 0, 162, -34);
  const skirt = joint("Train", coat, 0, 427, -72);
  const tail = joint("Hem", skirt, 0, 702, -90);
  const rows: Ring[] = [];
  for (let j = 0; j <= 36; j++) {
    const u = j / 36, y = MathUtils.lerp(belt - 6, hem, u);
    const spread = MathUtils.lerp(waist + 4, span, u ** 0.78);
    const front = depth + u * (saint ? 13 : 6);
    const rear = MathUtils.lerp(depth, train, u);
    rows.push([y, 0, spread, (front + rear) / 2, (front - rear) / 2]);
  }
  const drape = (a: number, i: number) => {
    const u = (a - 0.01) / (2 * Math.PI - 0.02);
    const front = MathUtils.smoothstep(i, 5, 34);
    const back = MathUtils.smoothstep(i, 1, 19);
    return MathUtils.lerp(Math.PI - 0.18 + 0.31 * back, 2 * Math.PI + 0.18 - 0.8 * front, u);
  };
  loft([coat, skirt, tail], rows, {
    layer: "mantle", sides: 150, folds: 0.045,
    gap: saint ? 0.01 : undefined,
    aperture: saint ? undefined : i => 0.49 + 0.35 * Math.min(1, i / 23),
    facing: saint ? (a, i) => Math.cos(drape(a, i)) : undefined,
    shape(p, a, i) {
      if (saint) {
        // The torn half of the cassock hangs from the human hip only.
        // The front panel ends over the thigh, the back along the spine.
        const u = (a - 0.01) / (2 * Math.PI - 0.02);
        const front = MathUtils.smoothstep(i, 5, 34);
        const turn = drape(a, i);
        const [, , r, d, z = 0] = rows[i];
        const fold = 1 + 0.043 * Math.cos(25 * turn + 0.11 * i);
        p.x = r * Math.sin(turn) * fold;
        p.z = z + d * Math.cos(turn) * fold;
        p.y -= Math.max(0, u - 0.71) ** 2 * 400 * front;
      }
      // Distinct ragged points around the lining, with a longer rear train.
      const wear = 26 * Math.cos(21 * a) + 13 * Math.sin(53 * a);
      p.y -= (i / 36) ** 5 * (42 + wear + 34 * Math.sin(a) ** 4);
    },
    texel(p) {
      const y = p.y * scale;
      const width = saint ? 104 + Math.max(0, y - 538) * 0.18 : 126 + Math.max(0, y - 526) * 0.21;
      const x = MathUtils.clamp(p.x, -width, width);
      return [face + x, saint ? back + 72 - p.z * 0.57 : side - p.z, back - x, y];
    },
  });

  loft(body, [
    [111, 0, 31, 32, 6], [136, 0, 45, 47], [151, 0, 72, 54],
    [172, 0, 100, 64], [189, 0, 112, 73], [215, 0, 115, 81, 2],
    [241, 0, 111, 84, 4], [267, 0, waist + 20, depth + 6, 5],
    [304, 0, waist + 5, depth - 4, 3], [belt, 0, waist, depth - 4, 2],
    [377, 0, waist + 4, depth], [417, 0, waist + 12, depth - 4],
    [460, 0, waist + 9, depth - 10], [493, 0, waist * 0.6, depth - 30],
  ], {
    layer: "solid", sides: 92, folds: 0.012,
    texel(p) {
      const xy = Math.min(saint ? 94 : 99, Math.abs(p.x)) * Math.sign(p.x);
      const y = Math.max(132, p.y * scale);
      return [face + xy, flank(p.z), back - xy, y];
    },
  });
  const collar = saint ? 91 : 108;
  loft([chest], [
    [collar, 0, 35, 38], [collar + 4, 0, 37, 39], [collar + 9, 0, 36, 39],
    [132, 0, 41, 44], [150, 0, 57, 58], [166, 0, 69, 62],
    [181, 0, 74, 68], [200, 0, 67, 69],
  ], {
    sides: 84, metal: 0.25, folds: saint ? 0.015 : 0.035,
    shape(p, a, row) {
      p.y += (1 - row / 7) * Math.max(0, Math.cos(a)) ** 3 * (saint ? 31 : 22);
    },
  });
  for (const [y, tilt] of saint ? [[belt, -0.12]] : [[belt, 0.13], [belt + 42, 0.26]]) {
    const r = waist + (tilt > 0.2 ? 11 : 3);
    const d = depth + (tilt > 0.2 ? 11 : 5);
    const edging = [-12, -10, -8, 8, 10, 12].map((dy): Ring => {
      const lip = Math.abs(dy) === 10 ? 2.4 : 0;
      return [y + dy, 0, r + lip, d + lip];
    });
    loft([spine], edging, {
      layer: "solid", sides: 80, metal: 0.36,
      texel(p) { return [face + p.x, flank(p.z), back - p.x, p.y * scale]; },
      shape(p) { p.y += p.x * tilt; },
    });
    const x = saint ? 2 : 23;
    loft([spine], [[y - 13, x, 13, 4, d], [y - 10, x, 18, 6, d], [y + 11, x, 18, 6, d], [y + 14, x, 13, 3, d]],
      { layer: "solid", metal: 0.71, detail: 1, sides: 28, shape(p) { p.y += p.x * tilt; } });
  }
  if (saint) {
    // A faceted sapphire reliquary sits in the negative space between the ribs.
    loft([chest], [
      [191, 1, 4, 4, 71], [207, 1, 10, 8, 80], [217, 1, 16, 12, 87],
      [224, 1, 13, 10, 92], [258, 1, 13, 10, 92], [263, 1, 16, 11, 91],
      [267, 1, 12, 7, 89], [284, 1, 3, 3, 83],
    ], { metal: 0.5, layer: "lamp", detail: 1, sides: 12 });
  } else {
    loft([chest], [
      [157, 6, 4, 2, 60], [165, 6, 12, 8, 67], [178, 6, 17, 9, 71],
      [190, 6, 13, 7, 75], [199, 6, 3, 3, 76],
    ], { metal: 0.68, sides: 32, detail: 1 });
    loft([root], [
      [398, 61, 3, 3, 60], [409, 61, 3, 3, 70], [426, 62, 5, 5, 76], [438, 63, 9, 9, 81],
      [445, 64, 10, 10, 86], [455, 65, 8, 8, 87], [474, 68, 9, 9, 89],
      [478, 68, 5, 5, 89],
    ], { metal: 0.4, sides: 24, layer: "solid", detail: 1 });
  }
  return { skirt, tail };
}
