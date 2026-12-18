import * as T from "three";
import type { Costume } from "./costume";

export type Joint = { index: number; bone: T.Bone; x: number; y: number; z: number };
export type Ring = [y: number, x: number, radius: number, depth: number, z?: number];

type Cut = {
  layer?: "mantle" | "robe" | "face" | "hair" | "plate" | "lamp" | "ivory" | "muzzle" | "sleeve"
    | "ichor" | "cornea" | "slime" | "bone" | "solid";
  sides?: number;
  gap?: number;
  aperture?: (row: number) => number;
  // On fitted coats, the shoulder and the cravat share a silhouette.
  // Continue the front and back panels underneath both of them.
  linedBodice?: boolean;
  // A patch to cover a part of the profile obscured by a closer limb.
  patch?: (p: T.Vector3, angle: number, row: number) => [u: number, strength: number];
  // Open, asymmetric cuts need their own front-to-back seam.
  facing?: (angle: number, row: number) => number;
  folds?: number;
  metal?: number;
  dye?: number;
  sideOffset?: number;
  rearWidth?: number;
  // Relative preference for the frontal artwork on detail pieces like chains.
  detail?: number;
  shape?: (v: T.Vector3, angle: number, row: number) => void;
  // A surface hidden in every full-length view can borrow a measured
  // fabric swatch, in atlas pixels, without projecting the wearer onto it.
  texel?: (v: T.Vector3, angle: number, row: number) => [number, number] | [number, number, number, number];
};

// Work in the artist's coordinates (Y down, +Z toward the viewer). Build
// one indexed, skinned mesh. Every part keeps its three UV projections
// through deformation, including the separately posed fingers and hems.
export function tailor(fit: Costume, id: string) {
  const layers = {
    face: 1, hair: 2, lamp: 3, mantle: 4, ivory: 5, muzzle: id === "redtusk" ? 6 : 7, sleeve: 8,
    robe: 0, plate: 0, ichor: 9, cornea: 10, slime: 11, bone: 12, solid: 13,
  };
  const [width, height] = fit.pattern ? [1536, 1024] : [1561, 1008];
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
    const n = cut.sides ?? 52;
    const open = !!(cut.aperture || cut.gap);
    const steps = open ? n + 1 : n;
    const start = positions.length / 3;
    const dye = new T.Color(cut.dye ?? fit.dye);
    rings.forEach(([y, x, radius, depth, z = 0], row) => {
      const gap = cut.aperture?.(row) ?? cut.gap ?? 0;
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
        // Keep the scroll beside the Tide Reader's sleeve, off the cuff.
        const underScroll = id === "tidereader" && cut.layer === "sleeve"
          ? T.MathUtils.smoothstep(point.y, 300, 370) * (1 - T.MathUtils.smoothstep(point.y, 470, 505)) : 0;
        // Sample the fur behind Greyfang’s crescent on the moving sleeve.
        const underClasp = id === "greyfang" && cut.layer === "sleeve"
          ? T.MathUtils.smoothstep(point.y, 138, 175) * (1 - T.MathUtils.smoothstep(point.y, 195, 256)) : 0;
        const profile = fit.side - point.z + (cut.sideOffset ?? 0) +
          underScroll * (26 + point.z * 0.41) + underClasp * Math.max(0, point.z - 9) * 0.64;
        const plate = fit.face + x - ((point.z - z) * radius * 0.82) / depth;
        const rear = fit.back - point.x * (cut.rearWidth ?? 1);
        // Never transfer a hanging lantern or a hand to the garment
        // *under* it. Borrow the same embroidered panel on the other side.
        let lining = 0, underHand = 0;
        if (fit.handY !== undefined && layers[cut.layer ?? "robe"] < layers.sleeve) {
          // The profile of the coat is hidden by the arm. Reconstruct the
          // obscured strip from the front and back at the same height.
          const fromShoulder = Math.max(
            cut.linedBodice ? T.MathUtils.smoothstep(point.z, 18, 39) : 0,
            T.MathUtils.smoothstep(point.y, 245, 323),
          );
          const tips = id === "gravehand" ? 724 : id === "palesaint" ? 750 : fit.handY + 93;
          const aboveFingers = 1 - T.MathUtils.smoothstep(point.y, tips, tips + 40);
          lining = fromShoulder * aboveFingers;
          if (cloth) {
            const outer = T.MathUtils.smoothstep(Math.abs(point.x), fit.wrist - 60, fit.wrist - 34);
            underHand = outer * aboveFingers * T.MathUtils.smoothstep(point.y, fit.handY - 104, fit.handY - 43);
          }
        } else if (cut.layer === "mantle") {
          const underSleeve = 1 - T.MathUtils.smoothstep(point.y, 535, 611);
          const underWrist = 1 - T.MathUtils.smoothstep(Math.abs(point.x), fit.wrist + 18, fit.wrist + 42);
          lining = underSleeve * underWrist * T.MathUtils.smoothstep(point.y, 218, 302);
        }
        const texel = cut.texel?.(point, angle, row);
        if (texel?.length === 4) {
          const [u, v, w, y] = texel;
          views.push(u / width, v / width, w / width, 1 - y / height);
        } else if (texel) {
          const [x, y] = texel;
          views.push(x / width, x / width, x / width, 1 - y / height);
        } else views.push(
          (lantern ? fit.face - point.x : fit.face + point.x) / width,
          (cut.layer === "plate" ? plate : profile) / width,
          (lantern ? fit.back + point.x * 0.91 : rear) / width,
          1 - (point.y * fit.floor) / (1000 * height),
        );
        const patch = cut.patch?.(point, angle, row);
        const facing = cut.facing?.(angle, row) ?? front;
        surfaces.push(
          facing,
          cut.detail ?? 0,
          cut.layer ? layers[cut.layer] : 0,
          patch?.[1] ?? lining,
        );
        // Follow the width of the lining round the back of a long coat.
        // A depth-only lookup stretches a single thread across the hem.
        let liningX = fit.pattern ? point.z * 0.74 : point.x * 0.49;
        if (cut.layer === "mantle" && fit.pattern && facing < 0) {
          const panel = id === "redtusk" ? point.x * 0.46 - 96 : point.x * 0.74;
          liningX = T.MathUtils.lerp(liningX, panel, T.MathUtils.smoothstep(-facing, 0.21, 0.76));
        }
        liningUv.push((patch?.[0] ?? fit.back - liningX) / width, underHand);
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
    if (!open) {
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
      ["liningUV", liningUv, 2],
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
