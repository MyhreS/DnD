import { assertFixtures, createFixture, exposed, type Kind } from "./fixtures";
import type { Plan } from "./model";
import type { XY, Decoration } from "./vector";
import { transformObject } from "./blueprints";

export function anchor(o: Decoration) {
  const [a, b, c, d, x, y] = o.matrix;
  // Snap away floating point noise after rotations about a grid line.
  return {
    x: Math.floor(x + (a * o.width + c * o.height) / 2 + 1e-8),
    y: Math.floor(y + (b * o.width + d * o.height) / 2 + 1e-8),
  };
}
// Include square centres inside the rotated sprite. Half-open edges avoid
// counting both sides of a boundary when a prop sits on a half-square.
export function artFootprint(o: Decoration): XY[] {
  const [a, b, c, d, x, y] = o.matrix,
    det = a * d - b * c,
    centre = anchor(o);
  const w = Math.ceil((Math.abs(a * o.width) + Math.abs(c * o.height)) / 2),
    h = Math.ceil((Math.abs(b * o.width) + Math.abs(d * o.height)) / 2);
  if (!det || !Number.isFinite(w + h) || w > 16 || h > 16)
    throw Error("Resize this prop or choose a manual footprint.");
  const cells: XY[] = [];
  for (let j = -h; j <= h; j++)
    for (let i = -w; i <= w; i++) {
      if (!i && !j) continue;
      const u = centre.x + i + 0.5 - x,
        v = centre.y + j + 0.5 - y;
      const r = (u * d - v * c) / det,
        t = (v * a - u * b) / det;
      if (r >= -1e-8 && r < o.width - 1e-8 && t >= -1e-8 && t < o.height - 1e-8)
        cells.push([i, j]);
    }
  return cells;
}
export function propVisible(
  p: Plan,
  o: Decoration,
  cells: Map<string, number>,
) {
  if (!o.fixtureId) return !!o.public;
  const f = p.fixtures?.find((v) => v.id === o.fixtureId);
  return !!f && exposed(f, cells);
}
export function privateCopy(o: Decoration): Decoration {
  const copy = { ...o, public: false };
  delete copy.fixtureId;
  return copy;
}
function replace(p: Plan, i: number, obj: Decoration, fixtures = p.fixtures) {
  const objects = p.drawing!.objects.slice();
  objects[i] = obj;
  const next = { ...p, fixtures, drawing: { ...p.drawing!, objects } };
  assertFixtures(next);
  return next;
}
export function detachProp(p: Plan, i: number) {
  const obj = p.drawing!.objects[i];
  return replace(
    p,
    i,
    privateCopy(obj),
    p.fixtures?.map((f) =>
      f.id === obj.fixtureId && f.fitArt ? { ...f, fitArt: false } : f,
    ),
  );
}
export function attachProp(p: Plan, i: number, kind: Kind) {
  const o = p.drawing!.objects[i],
    at = anchor(o);
  if (!p.floor[at.x + "," + at.y])
    throw Error("Move the centre of the artwork onto a floor square first.");
  const old = p.fixtures?.find((v) => v.x === at.x && v.y === at.y);
  if (old && p.drawing!.objects.some((v) => v.fixtureId === old.id))
    throw Error("This object already has artwork. Unlink it first.");
  const f = old ?? createFixture(kind, at);
  return replace(
    p,
    i,
    { ...o, fixtureId: f.id, public: false },
    old ? p.fixtures : [...(p.fixtures ?? []), f],
  );
}
export function adjustProp(
  p: Plan,
  i: number,
  dx: number,
  dy: number,
  factor: number,
  angle: number,
  duplicate: boolean,
) {
  const d = p.drawing!,
    o = d.objects[i],
    changed = transformObject(o, dx, dy, factor, angle);
  if (duplicate) return replace(p, d.objects.length, privateCopy(changed));
  const fixtures = o.fixtureId
    ? p.fixtures?.map((f) =>
        f.id === o.fixtureId
          ? {
              ...f,
              ...anchor(changed),
              ...(f.fitArt ? { footprint: artFootprint(changed) } : {}),
            }
          : f,
      )
    : p.fixtures;
  return replace(p, i, changed, fixtures);
}
