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
    history: [],lightOrders:undefined,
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

import { blank } from "./model";
import { emptyDrawing, rectangle, strip } from "./blueprints";
import { decodePlan, encodePlan } from "./planCodec";
import type { XY } from "./vector";

export type Entry = {
  id: string;
  plan: Plan;
  companion?: { id: string; plan: Plan };
};

// Early versions stored both roles under one id. Keep the original id for
// map references. Never persist either half alone on its first change.
export function shelves(plans: Record<string, Plan>) {
  const entries: Entry[] = [];
  const resumed = new Set(Object.values(plans).map((p) => p.legacyOf));
  for (const [id, p] of Object.entries(plans)) {
    if (p.purged) continue;
    if (p.record) {
      entries.push({ id, plan: p });
      continue;
    }
    const map: Entry = { id, plan: fresh(p, p.name) };
    entries.push(map);
    if (resumed.has(id)) continue;
    const run = {
      id: "run:" + id,
      plan: { ...p, record: "delve" as const, sourceId: id },
    };

    if (
      p.archived ||
      p.history.length ||
      p.seen.length ||
      p.pieces.some((v) => v.kind === "hunter") ||
      p.working
    ) {
      map.companion = run;
      entries.push({ ...run, companion: { id, plan: map.plan } });
    }
  }
  return {
    maps: entries.filter((e) => !e.plan.archived && e.plan.record === "map"),
    runs: entries.filter((e) => !e.plan.archived && e.plan.record === "delve"),
    archive: entries.filter((e) => e.plan.archived),
  };
}

// Keep the revision so an older tab cannot recreate a deleted record.
export function purge(p: Plan): Plan {
  if (!p.archived) throw Error("Archive this entry first.");
  return {
    ...blank("Deleted"),
    floor: {},
    archived: true,
    purged: true,
    record: p.record,
    legacyOf: p.legacyOf,
  };
}

export function editable(p: Plan): Plan {
  if (p.drawing) return p;
  const drawing = emptyDrawing();
  const rows = new Map<number, number[]>();
  for (const key of Object.keys(p.floor)) {
    const [x, y] = key.split(",").map(Number);
    if (!rows.has(y)) rows.set(y, []);
    rows.get(y)!.push(x);
  }
  const rings: XY[][][] = [];
  for (const [y, xs] of rows) {
    xs.sort((a, b) => a - b);
    for (let i = 0; i < xs.length; i++) {
      const start = xs[i];
      while (xs[i + 1] === xs[i] + 1) i++;
      rings.push([rectangle([start, y], [xs[i] + 1, y + 1])]);
    }
  }
  drawing.layers.push({
    name: "Original floor",
    rings,
    lines: [],
    width: 0,
    solid: false,
    terrain: "Stone",
  });
  drawing.leaves = p.doors.map(([x, y, h]) =>
    h
      ? strip([x - 0.5, y], [x + 0.5, y], 0.14)
      : strip([x, y - 0.5], [x, y + 0.5], 0.14),
  );
  return { ...p, drawing };
}

export function exportMap(p: Plan) {
  return JSON.stringify({
    format: "C&S map 1",
    payload: encodePlan({ ...p, record: "map", archived: false }),
  });
}
export function readMap(text: string): Plan {
  const file = JSON.parse(text);
  if (file?.format !== "C&S map 1" || typeof file.payload !== "string")
    throw Error("Select a C&S map export.");
  const p = decodePlan(file.payload);
  if (
    p?.record !== "map" ||
    p.purged ||
    typeof p.name !== "string" ||
    !p.name.trim() ||
    !p.floor ||
    typeof p.floor !== "object" ||
    Array.isArray(p.floor) ||
    Object.keys(p.floor).length > 18000 ||
    !Object.entries(p.floor).every(
      ([k, v]) => /^-?\d+,-?\d+$/.test(k) && typeof v === "string",
    ) ||
    ![p.labels, p.doors, p.stairs, p.pieces, p.seen, p.history].every(
      Array.isArray,
    ) ||
    (p.drawing &&
      ![
        p.drawing.layers,
        p.drawing.images,
        p.drawing.objects,
        p.drawing.leaves,
      ].every(Array.isArray))
  )
    throw Error("Invalid map file.");
  return {
    ...p,
    archived: false,
    legacyOf: undefined,
    sourceId: undefined,
    passages: [],
  };
}
