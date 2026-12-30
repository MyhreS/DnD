import { crossings, legCosts, roughZones } from "./terrain";
import { marchStep } from "./marching";
import { moveFormation } from "./formations";
import { key, type Plan, type Point } from "./model";
import { occupied } from "./tokens";
import { rememberSight } from "./visible";

export function traceRoute(
  p: Plan,
  ids: string[],
  legs: Point[],
  override = false,
  discover = false,
  march = false,
) {
  const track =
    discover && p.pieces.some((t) => t.kind === "hunter" && ids.includes(t.id));
  let current = track ? rememberSight(p) : p;
  const costs = new Map<string, number>(),
    zones = roughZones(p);
  const profiles = new Map<string, ReturnType<typeof crossings>>();
  let feet = 0;
  for (const [index, leg] of legs.entries()) {
    const pieces = march
      ? marchStep(current, ids, leg)
      : moveFormation(current, ids, leg.x, leg.y, override);
    if (!pieces) return { blocked: index + 1, feet, costs, profiles };
    for (const t of current.pieces) {
      if (!ids.includes(t.id)) continue;
      const dest = pieces.find((v) => v.id === t.id)!;
      profiles.set(
        t.id,
        crossings(current, t, dest.x - t.x, dest.y - t.y, profiles.get(t.id)),
      );
    }
    legCosts(current, ids, pieces, costs, zones);
    feet += 5 * Math.hypot(leg.x, leg.y);
    current = { ...current, pieces };
    if (track && index < legs.length - 1) current = rememberSight(current);
  }
  return { blocked: 0, feet, costs, profiles, plan: current };
}
export function routePreview(
  p: Plan,
  ids: string[],
  points: Point[],
  override: boolean,
  march = false,
) {
  const legs = points
    .slice(1)
    .map((v, i) => ({ x: v.x - points[i].x, y: v.y - points[i].y }));
  const result = traceRoute(p, ids, legs, override, false, march);
  const end =
    result.plan?.pieces
      .filter((t) => ids.includes(t.id))
      .flatMap((t) => occupied(t).map(key)) ?? [];
  return {
    ...result,
    legs,
    marks: {
      vertices: points,
      pending: [...new Set(end)],
      hide: !!result.blocked,
    },
  };
}

// Four-neighbour A* keeps corners solid. A node is the leader's square.
// The rest of the formation keeps its original offsets throughout the search.
export function findPath(
  p: Plan,
  ids: string[],
  leaderId: string,
  target: Point,
) {
  const leader = p.pieces.find((t) => t.id === leaderId);
  if (!leader || !ids.includes(leaderId) || !p.floor[key(target)]) return;
  const distance = (v: Point) =>
    Math.abs(v.x - target.x) + Math.abs(v.y - target.y);
  type Node = { at: Point; cost: number; previous?: Node };
  const start = { x: leader.x, y: leader.y };
  const best = new Map([[key(start), 0]]);
  let rank = distance(start);
  const zones = roughZones(p);
  const queue = new Map<number, Node[]>([[rank, [{ at: start, cost: 0 }]]]);
  const dirs = [
    { x: 1, y: 0 },
    { x: -1, y: 0 },
    { x: 0, y: 1 },
    { x: 0, y: -1 },
  ];
  while (queue.size) {
    const now = queue.get(rank);
    if (!now) {
      rank++;
      continue;
    }
    const node = now.pop()!;
    if (!now.length) queue.delete(rank);
    if (node.cost !== best.get(key(node.at))) continue;
    if (distance(node.at) === 0) {
      const path: Point[] = [];
      for (let n: Node | undefined = node; n?.previous; n = n.previous)
        path.push(n.at);
      return path.reverse();
    }
    const pieces = p.pieces.map((t) =>
      ids.includes(t.id)
        ? { ...t, x: t.x + node.at.x - start.x, y: t.y + node.at.y - start.y }
        : t,
    );
    const board = { ...p, pieces };
    for (const d of dirs) {
      const at = { x: node.at.x + d.x, y: node.at.y + d.y },
        s = key(at);
      const prior = best.get(s) ?? Infinity;
      if (!p.floor[s] || node.cost + 1 >= prior) continue;
      const next = moveFormation(board, ids, d.x, d.y);
      if (!next) continue;
      const weight = zones.size
        ? Math.max(...legCosts(board, ids, next, new Map(), zones).values()) / 5
        : 1;
      const cost = node.cost + weight;
      if (cost >= prior) continue;
      best.set(s, cost);
      const priority = cost + distance(at);
      if (!queue.has(priority)) queue.set(priority, []);
      queue.get(priority)!.push({
        at,
        cost,
        previous: node,
      });
    }
  }
}
