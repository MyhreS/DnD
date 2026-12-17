import type { Costume } from "./costume";
import type { Joint, Ring, Tailor } from "./tailor";

// Half-width, chest and back measured independently. The vest narrows
// into the belt while the upper back follows the line of the pelt.
export function coatPanels(fit: Costume, wolf: boolean, belt: number): Ring[] {
  const { shoulder, waist } = fit;
  const sections = wolf ? [
    [123, 30, 41, 29], [151, 69, 46, 62], [173, 97, 55, 83],
    [189, 112, 61, 93], [205, 120, 69, 96], [233, 121, 81, 94],
    [255, 115, 88, 91], [273, 110, 91, 88], [296, 99, 92, 84],
    [318, 94, 90, 81], [350, 90, 86, 77], [belt, waist, 82, 76],
  ] : [
    [123, 30, 43, 30], [151, 72, 55, 68], [175, 104, 64, 91],
    [191, 120, 70, 103], [204, shoulder, 78, 107], [223, 132, 90, 111],
    [242, 130, 97, 112], [259, 127, 101, 110], [279, 122, 103, 106],
    [305, 112, 102, 102], [343, 103, 101, 97], [belt, waist, 99, 95],
  ];
  return sections.map(([y, r, front, back]) => [y, 0, r, (front + back) / 2, (front - back) / 2]);
}

// Both coats have a high standing collar, open under the chin. Fit the
// shirt to the throat first. The pelt rests over it, behind the lapels.
export function beastCoat(cut: Tailor, fit: Costume, chest: Joint, spine: Joint, wolf: boolean, belt: number) {
  const collar: Ring[] = [
    [115, 0, 39, 43, -1], [118, 0, 45, 47, -1], [124, 0, 47, 49],
    [133, 0, 49, 51], [145, 0, 52, 54], [164, 0, 65, 60],
    [178, 0, 70, 64], [203, 0, 69, 64],
  ];
  cut.loft([chest], collar, {
    sides: 96, metal: 0.23, folds: 0.014, linedBodice: true,
    aperture: i => [0.79, 0.79, 0.78, 0.73, 0.65, 0.59, 0.51, 0.47][i],
    shape(p, a) { p.y += (wolf ? 29 : 42) * Math.max(0, Math.cos(a)) ** 2; },
  });
  if (wolf) wolfMantle(cut, fit, chest);
  else boarTrim(cut, fit, chest);

  // Incline the clasp to lie flush against the cravat or breastplate.
  const y = wolf ? 184 : 201;
  const z = wolf ? 60 : 76;
  cut.loft([chest], [
    [y - 14, 0, 4, 3, z - 6], [y - 10, 0, 12, 6, z - 4],
    [y, 0, 15, 8, z], [y + 10, 0, 12, 6, z + 5], [y + 14, 0, 4, 3, z + 7],
  ], { sides: 40, metal: 0.83, detail: 1 });

  // A rounded welt joins the belt to the waist under the fitted coat.
  const { waist, depth } = fit;
  const edge = waist + 4;
  cut.loft([spine], [
    [belt - 21, 0, waist - 2, depth * 0.85, 2],
    [belt - 18, 0, edge, depth + 6, 2],
    [belt - 16, 0, edge + 1, depth + 9, 2],
    [belt - 14, 0, edge, depth + 8, 2],
    [belt - 11, 0, edge, depth + 6, 2],
    [belt + 11, 0, edge + 1, depth + 7, 2],
    [belt + 14, 0, edge + 2, depth + 10, 2],
    [belt + 17, 0, edge + 2, depth + 10, 2],
    [belt + 19, 0, edge + 1, depth + 7, 2],
    [belt + 22, 0, waist, depth * 0.88, 2],
  ], { sides: 96, metal: 0.42 });
}

// Layer the fur in the direction it grows, with finer tips below each
// shoulder. Stagger the two rows of tips to avoid a straight edge.
function wolfMantle({ loft }: Tailor, fit: Costume, chest: Joint) {
  for (const layer of [0, 1]) {
    const rows: Ring[] = [];
    for (let j = 0; j <= 12; j++) {
      const u = j / 12;
      const edge = 1 - (1 - u) ** 1.34;
      const width = 46 + (125 - layer * 16) * edge;
      const back = 51 + (70 - layer * 8) * edge;
      const front = 43 + (72 - layer * 1.5) * edge;
      rows.push([115 + (112 - layer * 20) * u, 0, width, (front + back) / 2, (front - back) / 2]);
    }
    loft([chest], rows, {
      sides: 224, folds: 0.028,
      aperture: row => 0.88 - Math.sin(row * Math.PI / 24) * 0.23,
      shape(p, a, row) {
        const u = row / 12;
        const fringe = 5 * Math.sin(37 * a) + 3 * Math.cos(27 * a + layer) + 3 * Math.sin(71 * a - layer);
        p.y += u ** 3 * (fringe - 30 * Math.max(0, Math.cos(a)) - 22 * Math.max(0, -Math.cos(a)));
        p.z += 3 * Math.sin(17 * a - u) * u;
        p.x += 1.4 * u * Math.cos(47 * a - 2 * u);
        p.y += u * Math.sin(17 * a + 4 * u) * 2;
      },
      texel(p, _, row) {
        const u = row / 12;
        // Extend the shoulder lining under the collar. The reverse of
        // each lock of fur stays clear of skin and the cravat clasp.
        const x = p.x + Math.sign(p.x) * 31 * (1 - u) ** 2;
        const side = p.z - 0.38 * Math.max(0, p.z + 66);
        return [fit.face + x, fit.side - side, fit.back - p.x, p.y * fit.floor / 1000 + 6 * (1 - u)];
      },
    });
  }
}

// The short russet roll sits in a horseshoe from one lapel to the other.
// Its ends taper into the lapels, leaving the cheek and tusks clear.
function boarTrim({ loft }: Tailor, fit: Costume, chest: Joint) {
  loft([chest], [
    [113, 0, 59, 59, -6], [128, 0, 77, 76, -6], [143, 0, 85, 85, -6],
    [155, 0, 93, 91, -6], [169, 0, 113, 92, -6], [188, 0, 134, 96, -6],
  ], {
    sides: 120, gap: 0.63, folds: 0.029, linedBodice: true,
    shape(p, a) { p.y += 36 * Math.max(0, Math.cos(a)) ** 2; },
  });
  const rows: Ring[] = [];
  for (let i = 0; i <= 20; i++) {
    const arc = Math.PI * (i / 10 - 0.5);
    rows.push([115 + 14 * Math.sin(arc), 0, 81 + 21 * Math.cos(arc), 76 + 16 * Math.cos(arc), -7]);
  }
  loft([chest], rows, {
    sides: 224, gap: 0.62, metal: 0.03, folds: 0.036,
    shape(p, a, i) {
      const reach = Math.max(0, Math.cos(a));
      const taper = Math.min(1, (Math.min(a, 2 * Math.PI - a) - 0.62) * 4);
      p.x = 81 * Math.sin(a) + (p.x - 81 * Math.sin(a)) * taper;
      p.z = 76 * Math.cos(a) - 7 + (p.z - 76 * Math.cos(a) + 7) * taper;
      p.y = 114 + (p.y - 114) * taper + 18 * (1 + Math.cos(a)) + 73 * reach ** 3;
      p.y += Math.sin(43 * a + i * 0.17) * 1.2 + Math.cos(63 * a - i * 0.22) * 0.91;
    },
    texel(p, a, i) {
      const x = Math.sign(p.x) * Math.max(Math.abs(p.x), 55);
      const edge = Math.max(0, Math.cos(a));
      const y = p.y + 3 * Math.sin(19 * a + i * 0.21);
      return [fit.face + x, fit.side - p.z - 5 * edge, fit.back - p.x, y];
    },
  });
}
