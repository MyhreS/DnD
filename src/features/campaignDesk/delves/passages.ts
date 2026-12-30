import { covers } from "./fixtures";
import { key, type Point, type Plan, type Piece } from "./model";
import { location, travel, span } from "./tokens";
import { edges, rememberSight } from "./visible";

export const kinds = [
  "Stairs",
  "Elevator",
  "Tunnel",
  "Door",
  "Portal",
  "Secret passage",
  "Entrance",
  "Exit",
] as const;
export type Passage = {
  id: string;
  kind: (typeof kinds)[number];
  title: string;
  from: Point;
  to: Point;
  destination: string;
  both: boolean;
};
export function routes(plans: Record<string, Plan>, id: string) {
  const local = (plans[id]?.passages ?? []).map((link) => ({
    ...link,
    owner: id,
  }));
  const back = Object.entries(plans).flatMap(([owner, p]) =>
    (p.passages ?? [])
      .filter((link) => link.both && link.destination === id)
      .map((link) => ({
        ...link,
        from: link.to,
        to: link.from,
        destination: owner,
        owner,
      })),
  );
  return [...local, ...back];
}
export function validateLink(from: Plan, to: Plan | undefined, link: Passage) {
  if (
    !to ||
    from === to ||
    !from.floor[key(link.from)] ||
    !to.floor[key(link.to)]
  )
    throw Error("Choose a floor square on each of two different maps.");
  for (const [p, at] of [
    [from, link.from],
    [to, link.to],
  ] as const) {
    const obj = p.fixtures?.find((o) => covers(o, at));
    if (obj?.locked && !obj.destroyed)
      throw Error("Unlock the connection first.");
  }
}
// Search outwards from the landing, never through a closed passage or wall.
function land(p: Plan, actor: Piece, at: Point) {
  const walls = edges(p);
  const empty = { ...p, pieces: [] };
  const queue = [at],
    seen = new Set([key(at)]);
  for (let i = 0; i < queue.length; i++) {
    const a = queue[i];
    const placed = location(p, actor, a);
    if (placed) return placed;
    if (Math.abs(a.x - at.x) + Math.abs(a.y - at.y) >= 6) continue;
    for (const [dx, dy] of [
      [1, 0],
      [0, 1],
      [-1, 0],
      [0, -1],
    ]) {
      const b = { x: a.x + dx, y: a.y + dy };
      if (
        walls.has(
          dx
            ? "v" + Math.max(a.x, b.x) + "," + a.y
            : "h" + a.x + "," + Math.max(a.y, b.y),
        )
      )
        continue;
      if (
        seen.has(key(b)) ||
        !location(empty, actor, a) ||
        !travel(empty, { ...actor, ...a }, b, false)
      )
        continue;
      seen.add(key(b));
      queue.push(b);
    }
  }
  throw Error(
    "Not enough reachable space near the landing for " +
      actor.name +
      ". Move blockers or split the group.",
  );
}
export function transferPlans(
  from: Plan,
  to: Plan,
  link: Passage,
  ids: string[],
) {
  validateLink(from, to, link);
  const moving = from.pieces.filter((t) => ids.includes(t.id));
  if (
    new Set(moving.map((t) => t.id)).size !== ids.length ||
    !ids.length ||
    moving.length !== ids.length ||
    new Set(ids).size !== ids.length ||
    moving.some((t) => t.kind !== "hunter")
  )
    throw Error("Select Hunters from this map.");
  const target = { ...to, pieces: [...to.pieces] };
  const arrivals = new Map<string, Piece>();
  for (const t of [...moving].sort((a, b) => span(b) - span(a))) {
    if (
      target.pieces.some(
        (v) => v.id === t.id || (t.hunterId && v.hunterId === t.hunterId),
      )
    )
      throw Error(t.name + " is already on the destination map.");
    const placed = land(target, t, link.to);
    target.pieces.push(placed);
    arrivals.set(t.id, placed);
  }
  target.pieces = [...to.pieces, ...moving.map((t) => arrivals.get(t.id)!)];
  const source = {
    ...from,
    pieces: from.pieces.filter((t) => !ids.includes(t.id)),
    viewer: ids.includes(from.viewer ?? "") ? undefined : from.viewer,
  };
  return [source, rememberSight(target)] as const;
}
