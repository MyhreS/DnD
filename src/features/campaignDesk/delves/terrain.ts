import { key, type Plan, type Piece } from "./model";
import { occupied } from "./tokens";

import { cells } from "./blueprints";
const cache = new WeakMap<NonNullable<Plan["drawing"]>, Set<string>>();
export function roughZones(p: Plan) {
  const d = p.drawing;
  if (!d) return new Set<string>();
  const hit = cache.get(d);
  if (hit) return hit;
  const result = new Set<string>();
  if (d.layers.some((l) => l.difficult))
    for (const l of d.layers) {
      if (!l.editable || !l.rings.length) continue;
      for (const poly of l.rings)
        for (const k of cells(poly[0])) {
          if (l.difficult) result.add(k);
          else result.delete(k);
        }
    }
  cache.set(d, result);
  return result;
}
// Sample the same squares as travel(). Charge once per step even for large tokens.
export function walkingCost(
  p: Plan,
  t: Piece,
  dx: number,
  dy: number,
  zones = roughZones(p),
) {
  const distance = 5 * Math.hypot(dx, dy);
  const steps = Math.max(Math.abs(dx), Math.abs(dy));
  if (t.travelMode === "Fly" || !steps || !zones.size) return distance;
  let extra = 0;
  for (let i = 1; i <= steps; i++) {
    const at = {
      x: Math.round(t.x + (dx * i) / steps),
      y: Math.round(t.y + (dy * i) / steps),
    };
    if (occupied(t, at).some((a) => zones.has(key(a)))) extra++;
  }
  return distance * (1 + extra / steps);
}
export function legCosts(
  p: Plan,
  ids: string[],
  next: Piece[],
  costs = new Map<string, number>(),
  zones = roughZones(p),
) {
  for (const t of p.pieces) {
    if (!ids.includes(t.id)) continue;
    const end = next.find((v) => v.id === t.id)!;
    costs.set(
      t.id,
      (costs.get(t.id) ?? 0) +
        walkingCost(p, t, end.x - t.x, end.y - t.y, zones),
    );
  }
  return costs;
}

type Surface = { elevation: number; depth: number };
type Crossing = { up: number; down: number; deepest: number };
const levelCache = new WeakMap<
  NonNullable<Plan["drawing"]>,
  Map<string, Surface>
>();
const baseline = { elevation: 0, depth: 0 };
function levels(p: Plan) {
  const d = p.drawing;
  if (!d) return;
  const previous = levelCache.get(d);
  if (previous) return previous;
  const map = new Map<string, Surface>();
  for (const l of d.layers) {
    if (!l.editable || (l.elevation === undefined && l.depth === undefined))
      continue;
    for (const poly of l.rings)
      for (const k of cells(poly[0])) {
        const old = map.get(k) ?? baseline;
        map.set(k, {
          elevation: l.elevation ?? old.elevation,
          depth: l.depth ?? old.depth,
        });
      }
  }
  levelCache.set(d, map);
  return map;
}
export function groundLabel(p: Plan, t: Piece) {
  const map = levels(p);
  if (!map?.size) return "";
  const height = map.get(key(t))?.elevation ?? 0;
  const depth = Math.max(
    0,
    ...occupied(t).map((a) => map.get(key(a))?.depth ?? 0),
  );
  return (
    "Elevation " +
    height +
    " ft." +
    (depth ? " · Water " + depth + " ft. deep" : "")
  );
}
export function crossings(
  p: Plan,
  t: Piece,
  dx: number,
  dy: number,
  prior?: Crossing,
) {
  const map = levels(p);
  if (!map?.size) return prior;
  const n = Math.max(Math.abs(dx), Math.abs(dy));
  let height = map.get(key(t))?.elevation ?? 0;
  const result = prior ?? { up: 0, down: 0, deepest: 0 };
  for (let i = 0; i <= n; i++) {
    const at = {
      x: t.x + Math.round((dx * i) / (n || 1)),
      y: t.y + Math.round((dy * i) / (n || 1)),
    };
    const h = map.get(key(at))?.elevation ?? 0;
    result.up += Math.max(0, h - height);
    result.down += Math.max(0, height - h);
    height = h;
    for (const a of occupied(t, at))
      result.deepest = Math.max(result.deepest, map.get(key(a))?.depth ?? 0);
  }
  return result;
}
export function crossingLabel(v?: Crossing) {
  if (!v) return "";
  return [
    v.up && "Rise " + v.up + " ft.",
    v.down && "Drop " + v.down + " ft.",
    v.deepest && "Water up to " + v.deepest + " ft. deep",
  ]
    .filter(Boolean)
    .join(" · ");
}
