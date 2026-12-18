import type { Joint, Ring, Tailor } from "../tailor";

// A separate, jointed lock floats free of the brow as charge builds.
// The Magus has two twisted, brass-bound braids anchored at his chin.
export function regalia({ joint, loft }: Tailor, head: Joint, id: string) {
  if (id === "stormbinder") {
    const lock = joint("Forelock", head, -3, 27, 65);
    for (let i = -2; i <= 2; i++) {
      const x = i * 3;
      const curl: Ring[] = [
        [21, 6 + x, 1, 1, 57], [24, 4 + x, 4, 4, 65], [29, 1 + x, 4, 5, 72],
        [33, -6 + x, 4, 4, 77], [40, -9 + x, 3.7, 3, 78],
        [48, -14 + x, 3, 2, 76], [52, -21 + x, 2, 2, 73], [54 - i, -31 + x, .5, .7, 69],
      ];
      loft([lock], curl, {
        layer: "solid", sides: 16, metal: .22,
        texel(p) { return [309 + (p.x - x) * .6 + i, p.y * .81 + 3]; },
      });
    }
  } else if (id === "cinder") {
    for (const s of [-1, 1]) {
      const x = 1 + s * 15;
      const braid = joint(s < 0 ? "RightBraid" : "LeftBraid", head, x, 108, 64);
      for (let j = 0; j < 3; j++) {
        const strand: Ring[] = [];
        for (let i = 0; i <= 30; i++) {
          const t = i * .9 + j * Math.PI * 2 / 3;
          strand.push([102 + 2 * i, x + Math.sin(t) * 3.6, 4.2 - i * .04, 3.5, 67 + i * .86 + Math.cos(t) * 3]);
        }
        loft([braid], strand, { sides: 10, metal: 0, detail: 1 });
      }
      for (const [y, r] of [[143, 4], [155, 8]]) {
        const z = 67 + (y - 102) * .43;
        loft([braid], [[y - r, x, 7, 7, z], [y - r + 1, x, 8, 8, z],
          [y + r - 2, x, 7, 7, z + 2], [y + r, x, 8, 8, z + 3],
          [y + r + 1, x, 5, 5, z + 4]], { detail: 1, sides: 26, metal: .92 });
      }
    }
  }
}

// The two feathers overlap in depth like lames. Let them fan out when
// the arm lifts, leaving the inner row attached to the clavicle.
export function pinions(loft: Tailor["loft"], arm: Joint[], s: number, fire: boolean) {
  const [clavicle, upper] = arm;
  const x = upper.x;
  const reach = fire ? 64 : s < 0 ? 57 : 39;
  loft([clavicle, upper], [
    [135, x * .66, 12, 12], [142, x * .74, 29, 47], [155, x * .91, reach * .81, 73],
    [176, x, reach, 88], [209, x + s * 9, reach, 87],
    [241, x + s * 12, reach - 2, 78], [272, x + s * 15, reach - 5, 67],
    [306, x + s * 23, reach - 7, 62], [320, x + s * 24, reach - 10, 56],
  ], { metal: .39, shape(p, a, i) { p.y += i * Math.sin(a) * s * 3.3; } });
  if (!fire && s > 0) return;
  const rows = fire ? 3 : 2;
  for (let row = 0; row < rows; row++) {
    for (let j = -4; j <= 4; j++) {
      const a = j * .36;
      const front = Math.sin(a);
      const edge = Math.cos(a);
      const y = (fire ? 134 : 139) + row * 29 + 24 * Math.abs(front);
      const plates: Ring[] = [];
      for (let k = 0; k <= 8; k++) {
        const u = k / 8;
        const rise = (1 - u) ** 2;
        const spread = (fire ? 75 : 68) + row * 8;
        const height = (fire ? 47 : 41) + row * 9 + 58 * Math.abs(front);
        const along = 1.4 + 16 * Math.sin(Math.PI * (u + .1) / 1.1) ** .78;
        const r = Math.min(1, u * 2.1 + .21);
        const offset = -41 * rise + (9 + spread * edge) * u ** .94;
        plates.push([y + u * height, x + s * offset, along, along, front * r * (96 + 5 * row) - 6]);
      }
      loft(row ? [upper] : [clavicle, upper], plates, {
        sides: 12, metal: fire ? .28 : .82,
        shape(p, angle, i) {
          // Fold each blade over a central ridge.
          const [, cx, half, , cz = 0] = plates[i];
          const w = Math.sin(angle) * half;
          const d = half * (.28 * Math.cos(angle) + .27 * (1 - Math.abs(Math.sin(angle))));
          p.x = cx + s * (d * edge - w * front);
          p.z = cz + d * front + w * edge;
        },
      });
    }
  }
}
