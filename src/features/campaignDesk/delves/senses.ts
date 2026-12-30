import type { Piece, Point } from "./model";
export const senses = {
  darkvision: "Darkvision",
  truesight: "Truesight",
  blindsight: "Blindsight",
};
export function blinded(t: Piece) {
  return t.blinded || /\bblinded\b/i.test(t.condition);
}
export function visualRange(t: Piece, limit: number) {
  return blinded(t) ? 0 : Math.max(limit, t.darkvision ?? 0, t.truesight ?? 0);
}
export function reach(t: Piece, limit: number) {
  return Math.max(visualRange(t, limit), t.blindsight ?? 0);
}
export function distance(a: Point, b: Point) {
  return Math.hypot(a.x - b.x, a.y - b.y) * 5;
}
export function perceived(
  h: Piece,
  feet: number,
  ambient: number,
  limit: number,
) {
  if (!blinded(h)) {
    if ((h.truesight ?? 0) > 0 && feet <= h.truesight!) return 5;
    if ((h.darkvision ?? 0) > 0 && feet <= h.darkvision!)
      return ambient === 0 ? 4 : ambient === 2 ? 3 : ambient;
    if (feet <= limit && ambient > 0) return ambient;
  }
  return (h.blindsight ?? 0) > 0 && feet <= h.blindsight! ? 6 : 0;
}
