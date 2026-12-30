import { covers } from "./fixtures";
import { blocks, blockedBy } from "./fixtures";
import { obstructed } from "./obstruction";
import { key, type Piece, type Plan, type Point } from "./model";
export const sizes = {
  Tiny: 0.5,
  Small: 1,
  Medium: 1,
  Large: 2,
  Huge: 3,
  Gargantuan: 4,
};
export function tokenSize(text: string) {
  return (
    (Object.keys(sizes) as (keyof typeof sizes)[]).find((n) =>
      text.toLowerCase().startsWith(n.toLowerCase()),
    ) ?? "Medium"
  );
}
export function span(t: Piece) {
  return t.squares ?? sizes[t.size ?? "Medium"];
}
export function occupied(t: Piece, at: Point = t) {
  const list: Point[] = [];
  for (let y = 0; y < span(t); y++)
    for (let x = 0; x < span(t); x++) list.push({ x: at.x + x, y: at.y + y });
  return list;
}
export function location(p: Plan, t: Piece, at: Point, override = false) {
  const cells = occupied(t, at);
  if (cells.some((c) => !p.floor[key(c)])) return;
  if (!["hunter", "enemy"].includes(t.kind) || override)
    return { ...t, x: at.x, y: at.y };
  if (
    p.fixtures?.some(
      (o) => o.solid && blocks(o) && cells.some((c) => covers(o, c)),
    )
  )
    return;
  const others = p.pieces.filter(
    (o) => o.id !== t.id && ["hunter", "enemy"].includes(o.kind),
  );
  const target = new Set(cells.map(key));
  const hits = others.filter((o) =>
    occupied(o).some((c) => target.has(key(c))),
  );
  if (hits.length && (span(t) !== 0.5 || hits.some((o) => span(o) !== 0.5)))
    return;
  const slot = [0, 1, 2, 3].find((i) => !hits.some((h) => (h.slot ?? 0) === i));
  if (slot === undefined) return;
  if (
    cells.some(
      (c) =>
        (c.x > at.x && obstructed(p, c, { ...c, x: c.x - 1 })) ||
        (c.y > at.y && obstructed(p, c, { ...c, y: c.y - 1 })),
    )
  )
    return;
  return { ...t, x: at.x, y: at.y, slot };
}
export function travel(p: Plan, t: Piece, b: Point, override: boolean) {
  const dest = location(p, t, b, override);
  if (!dest || override || !["hunter", "enemy"].includes(t.kind)) return dest;
  const dx = b.x - t.x,
    dy = b.y - t.y;
  const steps = Math.max(Math.abs(dx), Math.abs(dy));
  for (const a of occupied(t)) {
    if (blockedBy(p, a, { x: a.x + dx, y: a.y + dy }, "solid")) return;
    if (obstructed(p, a, { x: a.x + dx, y: a.y + dy })) return;
    for (let i = 1; i < steps; i++)
      if (
        !p.floor[
          key({
            x: Math.round(a.x + (dx * i) / steps),
            y: Math.round(a.y + (dy * i) / steps),
          })
        ]
      )
        return;
  }
  return dest;
}

// Clip multi-square portraits to the portion currently on the player map.
export function tokenMask(t: Piece, cells: Map<string, number>) {
  const n = span(t);
  if (n <= 1) return;
  const visible = occupied(t).filter((v) => (cells.get(key(v)) ?? 0) > 0);
  if (visible.length === n * n) return;
  if (!visible.length) return "linear-gradient(transparent, transparent)";
  return visible
    .map(
      (v) =>
        "linear-gradient(black,black) " +
        ((v.x - t.x) * 100) / (n - 1) +
        "% " +
        ((v.y - t.y) * 100) / (n - 1) +
        "% / " +
        100 / n +
        "% " +
        100 / n +
        "% no-repeat",
    )
    .join(",");
}
export function spawnHP(
  group: string,
  expression: string,
  base: number | undefined,
  random = Math.random,
) {
  if (!/^General\b/i.test(group)) return base;
  const m = expression.match(/\b(\d+)d(\d+)(?:\s*([+−-])\s*(\d+))?/i);
  if (!m) return base;
  const count = Number(m[1]),
    die = Number(m[2]);
  if (count < 1 || count > 500 || die < 2 || die > 1000) return base;
  let hp = Number(m[4] ?? 0) * (m[3] === "+" ? 1 : -1);
  for (let i = 0; i < count; i++) hp += 1 + Math.floor(random() * die);
  return Math.max(1, hp);
}
export function copyName(name: string, pieces: Piece[]) {
  const names = new Set(pieces.map((t) => t.name));
  if (!names.has(name)) return name;
  let n = 2;
  while (names.has(name + " " + n)) n++;
  return name + " " + n;
}
export function closingOn(p: Plan, next: Plan) {
  return p.pieces.find(
    (t) =>
      span(t) > 1 &&
      occupied(t).some((a) =>
        [
          { x: a.x - 1, y: a.y },
          { x: a.x, y: a.y - 1 },
        ].some(
          (b) =>
            b.x >= t.x &&
            b.y >= t.y &&
            obstructed(next, a, b) &&
            !obstructed(p, a, b),
        ),
      ),
  );
}
