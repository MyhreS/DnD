import type { Plan, Piece, Point } from "./model";
import { span, travel } from "./tokens";

export function reorderHunters(p: Plan, from: string, to: string) {
  const list = p.pieces.filter((t) => t.kind === "hunter");
  const a = list.findIndex((t) => t.id === from),
    b = list.findIndex((t) => t.id === to);
  if (a < 0 || b < 0 || a === b) return;
  list.splice(b, 0, ...list.splice(a, 1));
  let i = 0;
  return p.pieces.map((t) => (t.kind === "hunter" ? list[i++] : t));
}

export function marchStep(
  p: Plan,
  ids: string[],
  step: Point,
): Piece[] | undefined {
  if (!ids.length || Math.abs(step.x) + Math.abs(step.y) !== 1) return;
  const party = p.pieces.filter((t) => ids.includes(t.id));
  if (
    party.length !== ids.length ||
    party.some(
      (t, i) => t.id !== ids[i] || t.kind !== "hunter" || span(t) !== 1,
    )
  )
    return;
  const pieces = p.pieces.slice();
  for (const [i, t] of party.entries()) {
    const target = i ? party[i - 1] : { x: t.x + step.x, y: t.y + step.y };
    if (Math.abs(t.x - target.x) + Math.abs(t.y - target.y) !== 1) return;
    // Earlier hunters have already vacated their squares. Later ones still block.
    const moved = travel({ ...p, pieces }, t, target, false);
    if (!moved) return;
    pieces[p.pieces.indexOf(t)] = moved;
  }
  return pieces;
}
