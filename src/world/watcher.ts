import { MathUtils } from "three";
import type { Joint, Ring, Tailor } from "./tailor";

// One living eye on the forward face of the shoulder, looking a little
// outwards. Both lids pivot around its centre and meet over the pupil.
export function watcher({ joint, loft }: Tailor, shoulder: Joint) {
  const x = 147, y = 174, z = 74;
  const socket = joint("ShoulderSocket", shoulder, x, y, z);
  const eye = joint("ShoulderEye", socket, x, y, z);
  // A fixed fleshy rim anchors the two mobile lids in the shoulder.
  const rim: Ring[] = Array.from({ length: 65 }, () => [y, x, 1, 1, z]);
  loft([socket], rim, {
    layer: "ichor", sides: 16,
    shape(p, a, i) {
      const u = i * Math.PI / 32, r = 6.3 * Math.sin(a);
      p.set(x + (35 + r) * Math.cos(u), y + (22 + r) * Math.sin(u), z + 6 + 8 * Math.cos(a));
    },
    texel(p) { return [400 + 1.14 * (p.x - x), 176 + 1.33 * (p.y - y)]; },
  });
  const rings: Ring[] = [];
  for (let j = 0; j <= 24; j++) {
    const polar = j * Math.PI / 24;
    const arc = Math.sin(polar);
    rings.push([y - 25 * Math.cos(polar), x, 31.5 * arc + 0.1, 25 * arc + 0.1, z]);
  }
  loft([eye], rings, {
    layer: "cornea", sides: 48,
    texel(p) {
      return [400 + 0.94 * (p.x - x), 176 + 0.97 * (p.y - y)];
    },
  });
  const lids = [-1, 1].map(s => {
    const lid = joint(s < 0 ? "UpperLid" : "LowerLid", socket, x, y, z);
    const lip: Ring[] = Array.from({ length: 15 }, () => [y, x, 1, 1, z]);
    const gap = 0.001;
    loft([lid], lip, {
      layer: "ichor", sides: 52, gap,
      shape(p, a, i) {
        const u = (a - Math.PI) / (2 * Math.PI - 2 * gap) * Math.PI;
        const arc = Math.cos(u);
        const theta = 0.65 + i * 0.131;
        const r = (i === 0 ? 25.5 : i === 1 ? 30.5 : 28 + Math.sin(i * 1.51)) * arc;
        p.set(x + 34 * Math.sin(u), y + s * r * Math.sin(theta), z + r * Math.cos(theta));
      },
      texel(p, _, i) {
        const dx = p.x - x;
        const edge = Math.sqrt(Math.max(0, 1 - (dx / 34) ** 2));
        return [400 + dx, 177 + s * (18 * edge + 2.1 * i + 2)];
      },
    });
    return lid.bone;
  });
  return (t: number) => {
    const cycle = (t + 2.9) % 6.85;
    const close = MathUtils.smoothstep(cycle, 0, 0.127) * (1 - MathUtils.smoothstep(cycle, 0.16, 0.44));
    lids[0].rotation.x = 0.76 * close;
    lids[1].rotation.x = -0.59 * close;
    socket.bone.rotation.y = 0.44;
    eye.bone.rotation.y = 0.13 * Math.sin(t * 1.21) - 0.07 * Math.sin(t * 2.74);
    eye.bone.rotation.x = 0.071 * Math.sin(t * 1.1);
  };
}
