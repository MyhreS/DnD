import * as T from "three";

// The nave windows relative to the hunter, expressed in Three.js axes.
// The baker and the shader use the same tile order, including the wrap
// through zero when a drag crosses the front of the hunter.
export const windowLight = [-4.7, 6.8, -3.8] as const;
export const tileSize = 192;
export const columns = 9;
export const rows = 8;
export const tileCount = columns * rows;

// Project through the centre of the same window as the offline ray tracer.
// Keep the height to spread each sample over the penumbra on the paving.
function project(p: T.Vector3) {
  const [x, y, z] = windowLight;
  const k = y / (y - p.y);
  p.x = x + (p.x - x) * k;
  p.z = z + (p.z - z) * k;
}

export function shadowFloor() {
  const span = 6;
  const segments = 40;
  const geometry = new T.PlaneGeometry(span, span, segments, segments);
  const weights = new Float32Array(geometry.attributes.position.count);
  const offset = new T.BufferAttribute(new Float32Array(weights.length * 2), 2).setUsage(T.DynamicDrawUsage);
  geometry.setAttribute("shadowOffset", offset);
  const rest = new T.Vector3();
  const posed = new T.Vector3();

  function update(mesh: T.SkinnedMesh) {
    mesh.updateMatrixWorld(true);
    weights.fill(0);
    offset.array.fill(0);
    const vertices = mesh.geometry.attributes.position;
    // A prime stride samples around the costume rings without repeatedly
    // hitting the same side. Both positions are mesh-local, so the matrix
    // applies the hunter's scale and current turn exactly once to each.
    for (let i = 0; i < vertices.count; i += 31) {
      project(rest.fromBufferAttribute(vertices, i).applyMatrix4(mesh.matrix));
      project(mesh.getVertexPosition(i, posed).applyMatrix4(mesh.matrix));

      // At the live projection, look back into the baked pose. Plane rows
      // run along +Z but the atlas V coordinate runs along -Z.
      const x = (0.5 + posed.x / span) * segments;
      const y = (0.5 + posed.z / span) * segments;
      const r = ((0.24 + 0.08 * posed.y) * segments) / span;
      for (let row = Math.max(0, Math.ceil(y - r)); row <= Math.min(segments, y + r); row++) {
        for (let col = Math.max(0, Math.ceil(x - r)); col <= Math.min(segments, x + r); col++) {
          const w = Math.max(0, 1 - ((col - x) ** 2 + (row - y) ** 2) / (r * r)) ** 2;
          const index = row * (segments + 1) + col;
          weights[index] += w;
          offset.array[2 * index] += (rest.x - posed.x) * w;
          offset.array[2 * index + 1] += (posed.z - rest.z) * w;
        }
      }
    }
    for (let i = 0; i < weights.length; i++) {
      // A small stationary weight fades the field smoothly at its edges.
      const divisor = span * (weights[i] + 0.125);
      offset.array[i * 2] /= divisor;
      offset.array[i * 2 + 1] /= divisor;
    }
    offset.needsUpdate = true;
  }
  return { geometry, update };
}
