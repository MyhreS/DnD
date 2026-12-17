import * as T from "three";
import type { Costume } from "./costume";

export type Joint = { index: number; bone: T.Bone; x: number; y: number; z: number };
export type Ring = [y: number, x: number, radius: number, depth: number, z?: number];

type Cut = {
  layer?: "mantle" | "robe" | "face" | "hair" | "plate" | "lamp";
  sides?: number;
  gap?: number;
  folds?: number;
  metal?: number;
  dye?: number;
  sideOffset?: number;
  rearWidth?: number;
  // Relative preference for the frontal artwork on detail pieces like chains.
  detail?: number;
  shape?: (v: T.Vector3, angle: number, row: number) => void;
};

// Work in the artist's coordinates (Y down, +Z toward the viewer). Build
// one indexed, skinned mesh. Every part keeps its three UV projections
// through deformation, including the separately posed fingers and hems.
export function tailor(fit: Costume, id: string) {
  const joints: Joint[] = [];
  const positions: number[] = [],
    materials: number[] = [],
    triangles: number[] = [];
  const views: number[] = [],
    surfaces: number[] = [],
    liningUv: number[] = [],
    bones: number[] = [],
    weights: number[] = [];
  const point = new T.Vector3();
  function joint(name: string, parent: Joint | null, x: number, y: number, z = 0) {
    const bone = new T.Bone();
    bone.name = name;
    bone.position.set(x - (parent?.x ?? 0), (parent?.y ?? 1000) - y, z - (parent?.z ?? 0));
    parent?.bone.add(bone);
    const item = { index: joints.length, bone, x, y, z };
    joints.push(item);
    return item;
  }

  function loft(chain: Joint[], rings: Ring[], cut: Cut = {}) {
    const n = cut.sides ?? 52,
      gap = cut.gap ?? 0;
    const steps = gap ? n + 1 : n;
    const start = positions.length / 3;
    const dye = new T.Color(cut.dye ?? fit.dye);
    rings.forEach(([y, x, radius, depth, z = 0], row) => {
      let a = chain[0],
        b = a,
        blend = 0;
      for (let j = 1; j < chain.length; j++) {
        const next = chain[j];
        const edge = Math.min(34, Math.abs(next.y - b.y) * 0.4);
        if (y < next.y - edge) break;
        a = b;
        b = next;
        blend = T.MathUtils.smoothstep(y, next.y - edge, next.y + edge);
      }
      for (let k = 0; k < steps; k++) {
        const angle = gap + ((Math.PI - gap) * 2 * k) / n;
        const front = Math.cos(angle),
          side = Math.sin(angle);
        const pleat =
          1 +
          (cut.folds ?? 0) *
            (0.62 * Math.cos(19 * angle + 0.003 * y) +
              0.27 * Math.sin(37 * angle + 0.005 * y) +
              0.11 * Math.cos(11 * angle - 0.012 * y));
        point.set(x + radius * side * pleat, y, z + depth * front * pleat);
        cut.shape?.(point, angle, row);
        positions.push(point.x, 1000 - point.y, point.z);
        const cloth = cut.layer === "mantle" || cut.layer === "robe";
        const lantern = id === "deepcaller" && cloth && point.y > 465 && point.x < -100;
        const face = cut.layer === "face";
        const profile = fit.side - point.z + (cut.sideOffset ?? 0);
        const plate = fit.face + x - ((point.z - z) * radius * 0.82) / depth;
        const ink = fit.face + point.x;
        const rear = fit.back - point.x * (cut.rearWidth ?? 1);
        // Never transfer a hanging lantern or a hand to the garment
        // *under* it. Borrow the same embroidered panel on the other side.
        let lining = 0;
        if (cut.layer === "mantle") {
          const underSleeve = 1 - T.MathUtils.smoothstep(point.y, 535, 611);
          const underWrist = 1 - T.MathUtils.smoothstep(Math.abs(point.x), fit.wrist + 18, fit.wrist + 42);
          lining = underSleeve * underWrist * T.MathUtils.smoothstep(point.y, 218, 302);
        }
        views.push(
          (lantern ? fit.face - point.x : ink) / 1561,
          (cut.layer === "plate" ? plate : profile) / 1561,
          (lantern ? fit.back + point.x * 0.91 : rear) / 1561,
          1 - (point.y * fit.floor) / 1008000,
        );
        surfaces.push(
          front,
          cut.detail ?? 0,
          face ? 1 : cut.layer === "hair" ? 2 : cut.layer === "lamp" ? 3 : cut.layer === "mantle" ? 4 : 0,
          lining,
        );
        liningUv.push((fit.back - point.x * 0.49) / 1561);
        materials.push(dye.r, dye.g, dye.b, cut.metal ?? 0.13);
        bones.push(a.index, b.index, 0, 0);
        weights.push(1 - blend, blend, 0, 0);
        if (row && k < n) {
          const v = start + (row - 1) * steps;
          const next = (k + 1) % steps;
          triangles.push(v + k, v + steps + k, v + next, v + next, v + steps + k, v + steps + next);
        }
      }
    });
    if (!gap) {
      const end = start + (rings.length - 1) * steps;
      for (let k = 1; k < n - 1; k++) {
        triangles.push(start, start + k + 1, start + k, end, end + k, end + k + 1);
      }
    }
  }

  function finish(material: T.MeshStandardMaterial) {
    const geo = new T.BufferGeometry();
    geo.setIndex(triangles);
    for (const [name, values, size] of [
      ["position", positions, 3],
      ["garment", materials, 4],
      ["skinWeight", weights, 4],
      ["projections", views, 4],
      ["facet", surfaces, 4],
      ["liningUV", liningUv, 1],
    ] as const)
      geo.setAttribute(name, new T.Float32BufferAttribute(values, size));
    geo.setAttribute("skinIndex", new T.Uint16BufferAttribute(bones, 4));
    geo.computeVertexNormals();
    const mesh = new T.SkinnedMesh(geo, material);
    mesh.add(joints[0].bone);
    mesh.bind(new T.Skeleton(joints.map((j) => j.bone)));
    mesh.scale.setScalar(2.25 / 1000);
    mesh.castShadow = true;
    mesh.frustumCulled = false;
    return mesh;
  }

  return { joint, loft, finish };
}
export type Tailor = ReturnType<typeof tailor>;
