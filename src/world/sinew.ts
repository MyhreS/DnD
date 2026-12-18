import { CatmullRomCurve3, MathUtils, Vector3 } from "three";
import type { Joint, Ring, Tailor } from "./tailor";

export type Knot = [x: number, y: number, z: number, radius: number];
type Surface = {
  layer: "ichor" | "slime" | "bone" | "solid";
  sides?: number;
  steps?: number;
  metal?: number;
  paint: (center: Vector3, angle: number, radius: number, t: number) => [number, number];
};

// Sweep a tapered cross section perpendicular to the curve. Transport
// its first axis from section to section so even a curling hook has a
// continuous surface, without a seam where it runs horizontally.
export function sinew({ loft }: Tailor, joints: Joint[], knots: Knot[], surface: Surface) {
  const curve = new CatmullRomCurve3(knots.map(([x, y, z]) => new Vector3(x, y, z)));
  const count = (knots.length - 1) * (surface.steps ?? 4);
  const rings: Ring[] = [];
  const frames: { right: Vector3; forward: Vector3; center: Vector3; radius: number }[] = [];
  let right = new Vector3(1, 0, 0);
  for (let i = 0; i <= count; i++) {
    const t = i / count;
    const segment = t * (knots.length - 1);
    const j = Math.min(knots.length - 2, Math.floor(segment));
    const radius = MathUtils.lerp(knots[j][3], knots[j + 1][3], segment - j);
    const center = curve.getPoint(t);
    const tangent = curve.getTangent(t);
    if (Math.abs(tangent.dot(right)) > 0.999) right = Math.abs(tangent.z) > 0.9 ? new Vector3(1, 0, 0) : new Vector3(0, 0, 1);
    right = right.clone().projectOnPlane(tangent).normalize();
    const forward = new Vector3().crossVectors(right, tangent);
    frames.push({ right, forward, center, radius });
    rings.push([center.y, center.x, radius, radius, center.z]);
  }
  loft(joints, rings, {
    sides: surface.sides ?? 12, metal: surface.metal ?? 0, layer: surface.layer,
    shape(p, a, i) {
      const { center, radius, right, forward } = frames[i];
      p.copy(center).addScaledVector(right, radius * Math.sin(a)).addScaledVector(forward, radius * Math.cos(a));
    },
    texel(_, a, i) {
      const { center, radius } = frames[i];
      return surface.paint(center, a, radius, i / count);
    },
  });
}
