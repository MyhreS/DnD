import { point, type Plan, type Piece } from "./model";
import { span } from "./tokens";
import { rememberSight } from "./visible";

export function frameCells(cells: Iterable<string>, padding = 1, minWidth = 6) {
  let left = Infinity,
    right = -Infinity,
    top = Infinity,
    bottom = -Infinity;
  for (const cell of cells) {
    const { x, y } = point(cell);
    left = Math.min(left, x);
    right = Math.max(right, x + 1);
    top = Math.min(top, y);
    bottom = Math.max(bottom, y + 1);
  }
  if (left === Infinity) return { x: 0, y: 0, width: 40 };
  return {
    x: (left + right) / 2,
    y: (top + bottom) / 2,
    width: Math.max(
      minWidth,
      right - left + 2 * padding,
      (bottom - top + 2 * padding) / 0.6,
    ),
  };
}
export function frameToken(t: Piece) {
  const size = span(t);
  const offset = Math.max(0.5, size / 2);
  return {
    x: t.x + offset,
    y: t.y + offset,
    width: Math.max(12, (size + 2) / 0.6),
  };
}

// Camera and room metadata edits do not constitute exploration.
export function editedPlan(p: Plan, delta: Partial<Plan>) {
  const next = { ...p, ...delta };
  // Reordering the marching list changes no token or light position.
  if (
    delta.pieces &&
    Object.keys(delta).length === 1 &&
    delta.pieces.length === p.pieces.length &&
    delta.pieces.some((v, i) => v !== p.pieces[i])
  ) {
    if (
      delta.pieces.every((v, i) => {
        const old = p.pieces[i];
        if (v === old) return true;
        return Object.keys({ ...old, ...v }).every(
          (k) =>
            ["walkFeet", "travelMode", "specialFeet"].includes(k) ||
            old[k as keyof Piece] === v[k as keyof Piece],
        );
      })
    )
      return next;
    const prior = new Set(p.pieces);
    if (delta.pieces.every((v) => prior.delete(v))) return next;
  }
  // A manual fog operation already supplies the intended memory. Recomputing
  // sight here would mark currently visible squares on undo and redo.
  if (
    delta.seen &&
    delta.concealed &&
    Object.keys(delta).every((k) =>
      ["seen", "concealed", "dynamic"].includes(k),
    )
  )
    return next;
  return Object.keys(delta).every(
    (k) => k === "roomBook" || k === "cameraBookmarks",
  )
    ? next
    : rememberSight(next);
}
