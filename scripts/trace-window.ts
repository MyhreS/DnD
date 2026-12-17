import { DataTexture, LinearFilter, Ray, Vector3, type SkinnedMesh } from "three";

import { windowLight, tileSize as size } from "../src/world/windowShadow";
const pixelsPerMetre = size / 6;
const samples = 20;

export function traceWindowShadow(mesh: SkinnedMesh) {
  mesh.updateMatrixWorld(true);
  const geometry = mesh.geometry;
  const indices = geometry.index!.array;
  const points = Array.from({ length: geometry.attributes.position.count }, (_, i) =>
    mesh.getVertexPosition(i, new Vector3()).applyMatrix4(mesh.matrix),
  );
  const data = new Uint8Array(size * size * 4);
  const blocked = new Uint8Array(size * size);
  const ray = new Ray(),
    hit = new Vector3();
  const u = new Float32Array(points.length),
    v = new Float32Array(points.length);
  for (let sample = 0; sample < samples; sample++) {
    const light = new Vector3(...windowLight);
    light.z += ((sample % 5) - 2) * 0.5;
    light.y += (Math.floor(sample / 5) - 1.5) * 0.42;
    blocked.fill(0);
    // Project a conservative box per triangle to skip rays that cannot hit it.
    for (let i = 0; i < points.length; i++) {
      const p = points[i];
      const k = light.y / (light.y - p.y);
      u[i] = (3 + light.x + (p.x - light.x) * k) * pixelsPerMetre;
      v[i] = (3 - light.z - (p.z - light.z) * k) * pixelsPerMetre;
    }
    for (let i = 0; i < indices.length; i += 3) {
      const a = indices[i],
        b = indices[i + 1],
        c = indices[i + 2];
      const left = Math.max(0, Math.floor(Math.min(u[a], u[b], u[c])));
      const right = Math.min(size, Math.ceil(Math.max(u[a], u[b], u[c])));
      const bottom = Math.max(0, Math.floor(Math.min(v[a], v[b], v[c])));
      const top = Math.min(size, Math.ceil(Math.max(v[a], v[b], v[c])));
      for (let y = bottom; y < top; y++) {
        for (let x = left; x < right; x++) {
          const index = y * size + x;
          if (blocked[index]) continue;
          ray.origin.set((x + 0.5) / pixelsPerMetre - 3, 0, 3 - (y + 0.5) / pixelsPerMetre);
          ray.direction.subVectors(light, ray.origin).normalize();
          if (ray.intersectTriangle(points[a], points[b], points[c], false, hit) && hit.y < light.y) {
            blocked[index] = 1;
            data[index * 4 + 3] += Math.round(165 / samples);
          }
        }
      }
    }
  }
  const texture = new DataTexture(data, size, size);
  texture.magFilter = texture.minFilter = LinearFilter;
  texture.needsUpdate = true;
  return texture;
}
