import { traceRoute } from "./route";
import type { Plan, Point } from "./model";
import { moveFormation, restorePositions, type Position } from "./formations";

export type History<T> = { past: T[]; future: T[] };
export function record<T>(
  history: History<T>,
  entry: T,
  limit: number,
): History<T> {
  return { past: [...history.past, entry].slice(-limit), future: [] };
}
export function step<T>(
  { past, future }: History<T>,
  redo: boolean,
): History<T> {
  if (redo && future.length)
    return {
      past: [...past, future[future.length - 1]],
      future: future.slice(0, -1),
    };
  if (!redo && past.length)
    return {
      past: past.slice(0, -1),
      future: [...future, past[past.length - 1]],
    };
  return { past, future };
}

type Fog = Pick<Plan, "seen" | "concealed" | "dynamic">;
function changes(before: string[] = [], after: string[] = []) {
  const a = new Set(before),
    b = new Set(after);
  return {
    added: after.filter((k) => !a.has(k)),
    removed: before.filter((k) => !b.has(k)),
  };
}
export function fogEdit(p: Fog, next: Fog) {
  const seen = changes(p.seen, next.seen),
    concealed = changes(p.concealed, next.concealed);
  const before = !!p.dynamic,
    after = !!next.dynamic;
  if (
    before === after &&
    !seen.added.length &&
    !seen.removed.length &&
    !concealed.added.length &&
    !concealed.removed.length
  )
    return;
  return { seen, concealed, before, after };
}
export type FogEdit = NonNullable<ReturnType<typeof fogEdit>>;
export function replayFog(p: Plan, e: FogEdit, redo: boolean): Fog {
  function apply(keys: string[] = [], delta: ReturnType<typeof changes>) {
    const result = new Set(keys);
    for (const k of redo ? delta.removed : delta.added) result.delete(k);
    for (const k of redo ? delta.added : delta.removed)
      if (p.floor[k] !== undefined) result.add(k);
    return [...result];
  }
  return {
    seen: apply(p.seen, e.seen),
    concealed: apply(p.concealed, e.concealed),
    dynamic: e.before === e.after ? p.dynamic : redo ? e.after : e.before,
  };
}

export type MoveEdit = {
  march?: boolean;
  round?: string;
  costs?: Map<string, number>;
  feet?: number;
  legs?: Point[];
  before: Position[];
  after: Position[];
  dx: number;
  dy: number;
};
export function replayMove(
  p: Plan,
  e: MoveEdit,
  redo: boolean,
  override = false,
) {
  const start = redo ? e.before : e.after;
  if (
    !start.every((a) =>
      p.pieces.some((t) => t.id === a.id && t.x === a.x && t.y === a.y),
    )
  )
    return;
  if (redo && e.legs)
    return traceRoute(
      p,
      start.map((v) => v.id),
      e.legs,
      override,
      false,
      e.march,
    ).plan?.pieces;
  return redo
    ? moveFormation(
        p,
        start.map((a) => a.id),
        e.dx,
        e.dy,
        override,
      )
    : restorePositions(p, e.before);
}
