import { contains } from "./blueprints";
import { distanceTo } from "./obstruction";
import { key, point, type Point, type Plan } from "./model";
import type { XY } from "./vector";
export const brushes = [
  "Square",
  "Circle",
  "Corridor",
  "Polygon",
  "Paint",
] as const;
export type Brush = (typeof brushes)[number];
export function footprint(
  p: Plan,
  brush: Brush,
  points: Point[],
  radius: number,
) {
  const cells = new Set<string>();
  const vertices: XY[] = points.map(({ x, y }) => [x, y]);
  if (!vertices.length) return [];
  if (brush === "Polygon") {
    if (points.length < 3) return [];
    for (const k of Object.keys(p.floor)) {
      const { x, y } = point(k);
      if (
        contains(vertices, [x, y]) ||
        vertices.some(
          (v, i) =>
            distanceTo([x, y], v, vertices[(i + 1) % vertices.length]) <
            0.00001,
        )
      )
        cells.add(k);
    }
  } else {
    const pad = radius - 1;
    for (const [i, b] of vertices.entries()) {
      const a =
        brush === "Corridor" || brush === "Paint" ? (vertices[i - 1] ?? b) : b;
      const steps = Math.max(
        1,
        Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1])),
      );
      for (let n = 0; n <= steps; n++) {
        const x = Math.round(a[0] + ((b[0] - a[0]) * n) / steps),
          y = Math.round(a[1] + ((b[1] - a[1]) * n) / steps);
        for (let u = -pad; u <= pad; u++)
          for (let v = -pad; v <= pad; v++) {
            if (brush === "Circle" && Math.hypot(u, v) > pad) continue;
            const k = key({ x: x + u, y: y + v });
            if (p.floor[k]) cells.add(k);
          }
      }
    }
  }
  return [...cells];
}
