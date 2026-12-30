import { key, point, type Plan } from "./model";
import { obstructed } from "./obstruction";
import type { Drawing } from "./vector";

// Opening a door changes sight, not which room a square belongs to.
// Never write derived regions back into an imported map or its saved exploration.
type Regions = { byCell: Map<string, string>; byZone: Map<string, string[][]> };
const cache = new WeakMap<Drawing, WeakMap<Plan["floor"], Regions>>();

function adjacent(p: Plan, s: string, visit: (k: string) => void) {
  const a = point(s);
  for (const [dx, dy] of [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ]) {
    const b = { x: a.x + dx, y: a.y + dy },
      k = key(b);
    if (p.floor[k] !== undefined && !obstructed(p, a, b, true)) visit(k);
  }
}

function regions(p: Plan) {
  const drawing = p.drawing!;
  let floors = cache.get(drawing);
  if (!floors) {
    floors = new WeakMap();
    cache.set(drawing, floors);
  }
  const found = floors.get(p.floor);
  if (found) return found;
  const byCell = new Map<string, string>(),
    byZone = new Map<string, string[][]>();
  for (const [s, zone] of Object.entries(p.floor)) {
    if (byCell.has(s)) continue;
    const group = [s];
    byCell.set(s, s);
    for (const k of group)
      adjacent(p, k, (n) => {
        if (!byCell.has(n) && p.floor[n] === zone) {
          byCell.set(n, s);
          group.push(n);
        }
      });
    if (!byZone.has(zone)) byZone.set(zone, []);
    byZone.get(zone)!.push(group);
  }
  const result = { byCell, byZone };
  floors.set(p.floor, result);
  return result;
}
export function roomKey(p: Plan, s: string) {
  return p.drawing ? regions(p).byCell.get(s) : p.floor[s];
}
export function section(p: Plan, zone: string, x: number, y: number) {
  if (!p.drawing)
    return Object.keys(p.floor).filter((k) => p.floor[k] === zone);
  const groups = regions(p).byZone.get(zone) ?? [];
  if (groups.length < 2) return groups[0]?.slice() ?? [];
  return nearest(groups, x, y).slice();
}
function nearest(groups: string[][], x: number, y: number) {
  let best: string[] = [],
    distance = Infinity;
  for (const group of groups)
    for (const k of group) {
      const a = point(k),
        d = (a.x + 0.5 - x) ** 2 + (a.y + 0.5 - y) ** 2;
      if (d < distance) {
        distance = d;
        best = group;
      }
    }
  return best;
}
export function connected(p: Plan, keys: string[], x: number, y: number) {
  if (!p.drawing || keys.length < 2) return keys;
  const remaining = new Set(keys);
  const group = nearest(
    keys.map((k) => [k]),
    x,
    y,
  );
  remaining.delete(group[0]);
  for (const s of group)
    adjacent(p, s, (k) => {
      if (remaining.delete(k)) group.push(k);
    });
  return group;
}
