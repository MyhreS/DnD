import { footprint, sides, type Fixture } from "./fixtures";
import { key, type Point } from "./model";
import type { XY } from "./vector";
type Edge = [XY, XY];
const cache = new WeakMap<Fixture, Edge[]>();

// Trace the exposed edges of the union, including internal holes. Coalesce
// collinear runs so a long barricade costs the same as a one-square crate.
export function outline(o: Fixture, source: Point): Edge[] {
  const cells = footprint(o);
  const inside = cells.some((c) => c.x === source.x && c.y === source.y);
  const saved = cache.get(o);
  if (!inside && saved) return saved;
  const active = inside
    ? cells.filter((c) => c.x !== source.x || c.y !== source.y)
    : cells;
  if (!active.length) return [];
  if (cells.length === 1) {
    const result = sides(o);
    cache.set(o, result);
    return result;
  }
  const used = new Set(active.map(key));
  const rows = new Map<number, number[]>(),
    cols = new Map<number, number[]>();
  function push(lines: Map<number, number[]>, line: number, start: number) {
    const list = lines.get(line);
    if (list) list.push(start);
    else lines.set(line, [start]);
  }
  for (const { x, y } of active) {
    if (!used.has(x + "," + (y - 1))) push(rows, y, x);
    if (!used.has(x + "," + (y + 1))) push(rows, y + 1, x);
    if (!used.has(x - 1 + "," + y)) push(cols, x, y);
    if (!used.has(x + 1 + "," + y)) push(cols, x + 1, y);
  }
  const result: Edge[] = [];
  for (const lines of [rows, cols])
    for (const [line, values] of lines) {
      values.sort((a, b) => a - b);
      let start = values[0];
      for (let i = 0; i < values.length; i++) {
        const end = values[i] + 1;
        if (values[i + 1] === end) continue;
        result.push(
          lines === rows
            ? [
                [start, line],
                [end, line],
              ]
            : [
                [line, start],
                [line, end],
              ],
        );
        start = values[i + 1];
      }
    }
  if (!inside) cache.set(o, result);
  return result;
}
