import { outline } from "./silhouette";
import { blocks } from "./fixtures";
import { passable } from "./doors";
import { nearbyWalls, openings, distanceTo } from "./obstruction";
import type { XY } from "./vector";
import type { Plan, Piece } from "./model";

type Segment = [XY, XY];
const turn = Math.PI * 2;
// Distance along a unit ray, with both endpoints of a wall treated as solid.
function hit([x, y]: XY, dx: number, dy: number, [[a, b], [c, d]]: Segment) {
  const u = c - a,
    v = d - b,
    det = dx * v - dy * u;
  if (Math.abs(det) < 1e-10) return Infinity;
  const s = ((a - x) * dy - (b - y) * dx) / det;
  if (s < -1e-8 || s > 1.00000001) return Infinity;
  const t = ((a - x) * v - (b - y) * u) / det;
  return t >= -1e-8 ? Math.max(0, t) : Infinity;
}
export function sightFan(
  p: Plan,
  source: Pick<Piece, "x" | "y">,
  feet: number,
  angle = 0,
  spread = 360,
): XY[] {
  const d = p.drawing;
  if (!d || !Number.isFinite(feet) || feet <= 0) return [];
  const at: XY = [source.x + 0.5, source.y + 0.5],
    r = Math.min(feet / 5, 120);
  const walls = nearbyWalls(d, at, r),
    gaps: Segment[] = [];
  openings(d).forEach(({ start, end }, i) => {
    if (distanceTo(at, start, end) > r) return;
    const list = passable(p.doors[i][3]) ? gaps : walls;
    list.push([start, end]);
  });
  const objects = (p.fixtures ?? [])
    .filter((o) => o.opaque && !o.hidden && blocks(o))
    .flatMap((o) => outline(o, source))
    .filter(([a, b]) => distanceTo(at, a, b) <= r);
  const width = (Math.min(360, Math.max(1, spread)) * Math.PI) / 180;
  const base = (angle * Math.PI) / 180 - width / 2;
  const steps = Math.max(12, Math.ceil(width * 32));
  const angles = Array.from(
    { length: steps + 1 },
    (_, i) => (width * i) / steps,
  );
  // Sample both sides of every silhouette edge so a narrow jamb casts a full shadow.
  for (const seg of [...walls, ...objects, ...gaps])
    for (const [x, y] of seg) {
      const a = Math.atan2(y - at[1], x - at[0]) - base;
      for (const delta of [-1e-6, 0, 1e-6]) {
        const offset = (((a + delta) % turn) + turn) % turn;
        if (offset < width) angles.push(offset);
      }
    }
  const result: XY[] = width < turn ? [at] : [];
  for (const a of angles.sort((a, b) => a - b)) {
    const dx = Math.cos(base + a),
      dy = Math.sin(base + a);
    let range = r;
    for (const wall of walls) {
      const t = hit(at, dx, dy, wall);
      if (t >= range) continue;
      if (
        gaps.some(
          (seg) =>
            hit(at, dx, dy, seg) <= r &&
            distanceTo([at[0] + t * dx, at[1] + t * dy], ...seg) < 0.25,
        )
      )
        continue;
      range = t;
    }
    for (const edge of objects) range = Math.min(range, hit(at, dx, dy, edge));
    if (range < r) range = Math.max(0, range - 1e-5);
    result.push([at[0] + range * dx, at[1] + range * dy]);
  }
  return result;
}
