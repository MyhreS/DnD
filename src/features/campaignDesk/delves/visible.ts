import { beam, key, lights, point, type Plan, type Point } from "./model";
export function edges(p: Plan, closed = true) {
  const block = new Set<string>();
  for (const [x, y, h, state] of p.doors) {
    if (closed && state === "open") continue;
    for (let i = -1; i < 1; i++)
      block.add(
        h ? "h" + (Math.round(x) + i) + "," + Math.round(y) : "v" + Math.round(x) + "," + (Math.round(y) + i),
      );
  }
  return block;
}
function clear(a: Point, b: Point, p: Plan, walls: Set<string>) {
  const n = Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y)) * 2;
  let x = a.x,
    y = a.y;
  for (let i = 1; i <= n; i++) {
    const u = Math.round(a.x + ((b.x - a.x) * i) / n),
      v = Math.round(a.y + ((b.y - a.y) * i) / n);
    if (!p.floor[u + "," + v] || !p.floor[x + "," + v] || !p.floor[u + "," + y]) return false;
    if (x !== u && [v, y].some((j) => walls.has("v" + Math.max(x, u) + "," + j))) return false;
    if (y !== v && [x, u].some((j) => walls.has("h" + j + "," + Math.max(y, v)))) return false;
    x = u;
    y = v;
  }
  return true;
}
export function projection(p: Plan) {
  const seen = new Set(p.seen),
    here = new Set(p.pieces.filter((t) => t.kind === "hunter").map((t) => p.floor[key(t)]));
  const sources = p.pieces.filter(
    (t) =>
      !t.hidden && t.light !== "Unlit" && seen.has(key(t)) && (p.away === "show" || here.has(p.floor[key(t)])),
  );
  const walls = edges(p),
    cells = new Map<string, number>();
  for (const s of seen) {
    if (!p.floor[s]) continue;
    const b = point(s);
    if (!here.has(p.floor[s]) && p.away !== "show") {
      if (p.away === "black") cells.set(s, 0);
      continue;
    }
    let level = p.dark ? 0 : 1;
    for (const a of sources) {
      const [bright, outer] = lights[a.light];
      if (beam(a, b, outer || a.range) && clear(a, b, p, walls))
        level = Math.max(level, beam(a, b, bright || a.range) ? 3 : 2);
    }
    cells.set(s, level);
  }
  return cells;
}
export function shown(p: Plan, cells: Map<string, number>) {
  return p.pieces.filter(
    (t) =>
      !t.hidden &&
      t.kind !== "light" &&
      ((cells.get(key(t)) ?? 0) > 0 || (t.kind === "hunter" && cells.has(key(t)))),
  );
}
