export function swingEnd(a:XY,b:XY):XY {
  const angle=-Math.PI*.39, x=b[0]-a[0], y=b[1]-a[1];
  return [a[0]+x*Math.cos(angle)-y*Math.sin(angle),a[1]+x*Math.sin(angle)+y*Math.cos(angle)];
}
export function leafShape(d:Drawing,i:number,open:boolean):XY[] {
  const {start,end}=openings(d)[i];
  const tip=open?swingEnd(start,end):end;
  const dx=tip[0]-start[0],dy=tip[1]-start[1],len=Math.hypot(dx,dy)||1;
  const source=d.leaves[i], span=axis(source);
  const half=Math.hypot(source[0][0]-span.start[0],source[0][1]-span.start[1]);
  const x=-dy*half/len,y=dx*half/len;
  return [[start[0]+x,start[1]+y],[tip[0]+x,tip[1]+y],[tip[0]-x,tip[1]-y],[start[0]-x,start[1]-y]];
}
import { passable } from "./doors";
import { axis, intersects, type XY, type Drawing } from "./vector";
import type { Point, Plan } from "./model";

type Segment = [XY, XY];
const spatial = new WeakMap<Drawing, Map<string, Segment[]>>();
function buckets(a: XY, b: XY, put: (k: string) => void) {
  for (
    let x = Math.floor(Math.min(a[0], b[0]) / 8);
    x <= Math.floor(Math.max(a[0], b[0]) / 8);
    x++
  )
    for (
      let y = Math.floor(Math.min(a[1], b[1]) / 8);
      y <= Math.floor(Math.max(a[1], b[1]) / 8);
      y++
    )
      put(x + "," + y);
}
function geometry(d: Drawing) {
  const old = spatial.get(d);
  if (old) return old;
  const index = new Map<string, Segment[]>();
  function add(points: XY[], closed: boolean) {
    for (let i = closed ? 0 : 1; i < points.length; i++) {
      const seg: Segment = [points[i ? i - 1 : points.length - 1], points[i]];
      buckets(...seg, (k) => {
        if (!index.has(k)) index.set(k, []);
        index.get(k)!.push(seg);
      });
    }
  }
  for (const layer of d.layers) {
    if (layer.width > 0)
      for (const poly of layer.rings) for (const ring of poly) add(ring, true);
    for (const line of layer.lines) add(line, false);
  }
  spatial.set(d, index);
  return index;
}
export function distanceTo([x, y]: XY, [a, b]: XY, [c, d]: XY) {
  const t = Math.max(
    0,
    Math.min(
      1,
      ((x - a) * (c - a) + (y - b) * (d - b)) /
        ((c - a) ** 2 + (d - b) ** 2 || 1),
    ),
  );
  return Math.hypot(a + t * (c - a) - x, b + t * (d - b) - y);
}
export function nearestDoor(p: Plan, at: XY) {
  let hit = -1,
    best = 0.44;
  p.doors.forEach(([x, y], i) => {
    const poly = p.drawing?.leaves[i];
    const span = poly && openings(p.drawing!)[i];
    const d = span
      ? Math.min(distanceTo(at, span.start, span.end),p.doors[i][3]==="open" ? distanceTo(at, span.start, swingEnd(span.start,span.end)) : Infinity)
      : Math.hypot(x - at[0], y - at[1]) / 3;
    if (d < best) {
      best = d;
      hit = i;
    }
  });
  return hit;
}
export function obstructed(p: Plan, from: Point, to: Point, partition = false) {
  const drawing = p.drawing;
  if (!drawing) {
    const a: XY = [from.x + 0.5, from.y + 0.5],
      b: XY = [to.x + 0.5, to.y + 0.5];
    return p.doors.some(([x, y, h, state]) => {
      if (!partition && passable(state)) return false;
      const u = Math.round(x),
        v = Math.round(y);
      return h
        ? intersects(a, b, [u - 1, v], [u + 1, v])
        : intersects(a, b, [u, v - 1], [u, v + 1]);
    });
  }
  const a: XY = [from.x + 0.5, from.y + 0.5],
    b: XY = [to.x + 0.5, to.y + 0.5];
  if (a[0] === b[0] && a[1] === b[1]) return false;
  const gaps: Segment[] = [];
  const spans = openings(drawing);
  for (let i = 0; i < spans.length; i++) {
    const { start, end } = spans[i];
    if (!intersects(a, b, start, end)) continue;
    if (partition || !passable(p.doors[i][3])) return true;
    gaps.push([start, end]);
  }
  const index = geometry(drawing);
  let blocked = false;
  buckets(a, b, (k) => {
    if (blocked) return;
    for (const [u, v] of index.get(k) ?? []) {
      if (!intersects(a, b, u, v)) continue;
      if (gaps.length) {
        const dx = v[0] - u[0],
          dy = v[1] - u[1];
        const t =
          ((u[0] - a[0]) * dy - (u[1] - a[1]) * dx) /
          ((b[0] - a[0]) * dy - (b[1] - a[1]) * dx);
        const pt: XY = [a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])];
        if (gaps.some(([start, end]) => distanceTo(pt, start, end) < 0.25))
          continue;
      }
      blocked = true;
      return;
    }
  });
  return blocked;
}

// A decorative door leaf can be narrower than the passage. Meet the closest
// jamb without stretching the source artwork or cutting a larger opening.
const portals = new WeakMap<Drawing, ReturnType<typeof resolvePortal>[]>();
function resolvePortal(d: Drawing, poly: XY[]) {
  const { start, end } = axis(poly);
  const len = Math.hypot(end[0] - start[0], end[1] - start[1]) || 1;
  const index = geometry(d);
  const near = new Set<Segment>();
  buckets(
    [Math.min(start[0], end[0]) - 0.31, Math.min(start[1], end[1]) - 0.31],
    [Math.max(start[0], end[0]) + 0.31, Math.max(start[1], end[1]) + 0.31],
    (k) => {
      for (const seg of index.get(k) ?? []) near.add(seg);
    },
  );
  const walls = [...near];
  function meet(a: XY, b: XY): XY {
    const dx = (a[0] - b[0]) / len,
      dy = (a[1] - b[1]) / len;
    let best = Infinity;
    for (const [u, v] of walls) {
      const x = v[0] - u[0],
        y = v[1] - u[1],
        det = dx * y - dy * x;
      if (Math.abs(det) < 1e-8) {
        for (const pt of [u, v]) {
          const t = (pt[0] - a[0]) * dx + (pt[1] - a[1]) * dy;
          if (
            t > 0 &&
            t <= 0.3 &&
            Math.abs((pt[0] - a[0]) * dy - (pt[1] - a[1]) * dx) < 0.001
          )
            best = Math.min(best, t);
        }
        continue;
      }
      const t = ((u[0] - a[0]) * y - (u[1] - a[1]) * x) / det;
      const s = ((u[0] - a[0]) * dy - (u[1] - a[1]) * dx) / det;
      if (t > 0 && t <= 0.3 && s >= -1e-6 && s <= 1.000001)
        best = Math.min(best, t);
    }
    return Number.isFinite(best) ? [a[0] + best * dx, a[1] + best * dy] : a;
  }
  // Imported leaves can depict a partially open door. Reconstruct the closed
  // span only when two collinear wall ends face each other across a real gap.
  if (Math.min(Math.abs(start[0]-end[0]),Math.abs(start[1]-end[1])) > 0.02) {
    const {center} = axis(poly);
    const tips = [...near].flatMap(([a,b])=>[[a,b],[b,a]] as Segment[])
      .filter(([a])=>Math.hypot(a[0]-center[0],a[1]-center[1]) < len*1.25);
    tips.sort(([a],[b])=>Math.hypot(a[0]-center[0],a[1]-center[1])-Math.hypot(b[0]-center[0],b[1]-center[1]));
    for (const [a,u] of tips) for (const [b,v] of tips) {
      const dx=b[0]-a[0], dy=b[1]-a[1], gap=Math.hypot(dx,dy);
      if (gap<len*.92 || gap>len*1.4 || distanceTo(center,a,b)>len*.55) continue;
      const faces=(x:XY,y:XY,sign:number)=>{
        const w=x[0]-y[0],h=x[1]-y[1];
        return sign*(dx*w+dy*h)>0.025 && Math.abs(dx*h-dy*w)<0.001;
      };
      if (!faces(a,u,1)||!faces(b,v,-1)) continue;
      const mid:XY=[a[0]+dx/2,a[1]+dy/2];
      if (walls.some(([x,y])=>distanceTo(mid,x,y)<.05)) continue;
      return {start:a,end:b,covered:false};
    }
  }
  const covered = Array.from({ length: 17 }, (_, i): XY => [
    start[0] + ((end[0] - start[0]) * i) / 16,
    start[1] + ((end[1] - start[1]) * i) / 16,
  ]).every((pt) => walls.some(([a, b]) => distanceTo(pt, a, b) < 0.003));
  return { start: meet(start, end), end: meet(end, start), covered };
}
export function openings(d: Drawing) {
  let list = portals.get(d);
  if (!list) {
    list = d.leaves.map((poly) => resolvePortal(d, poly));
    portals.set(d, list);
  }
  return list;
}

// Collect each wall once even when a long edge occupies several spatial bins.
export function nearbyWalls(d: Drawing, [x, y]: XY, r: number) {
  const result = new Set<Segment>(),
    index = geometry(d);
  buckets([x - r, y - r], [x + r, y + r], (k) => {
    for (const seg of index.get(k) ?? []) result.add(seg);
  });
  return [...result].filter(([a, b]) => distanceTo([x, y], a, b) <= r);
}
