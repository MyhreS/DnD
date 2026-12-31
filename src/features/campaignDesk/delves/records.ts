import type { Plan } from "./model";

export function fresh(source: Plan, name: string, sourceId?: string): Plan {
  const p = structuredClone(source);
  return {
    ...p,
    name,
    record: sourceId ? "delve" : "map",
    sourceId,
    archived: false,
    seen: [],
    history: [],
    draws: undefined,
    stretchUndo: undefined,
    viewer: undefined,
    working: undefined,
    previous: undefined,
    passages: [],
    reserves: undefined,
    pieces: p.pieces
      .filter((t) => t.kind === "enemy" || t.kind === "light")
      .map((t) => {
        delete t.battleLink;
        return t;
      }),
  };
}
