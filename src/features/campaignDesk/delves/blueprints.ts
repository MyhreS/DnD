import { encodePlan } from "./planCodec";
import { mergeFixtures, assertFixtures, type Fixture } from "./fixtures";
import { occupied } from "./tokens";
import { changeDoor } from "./doors";
import { blank, type Plan, type Door } from "./model";
import {
  axis,
  type XY,
  type Layer,
  type Drawing,
  type Decoration,
} from "./vector";
export type Site = {
  id?: string;
  x: number;
  y: number;
  title: string;
  notes: string;
  monster?: string;
  loot?: string;
  journal?: string;
  exit?: string;
  elevation?: number;
  light?: number;
};
export function emptyDrawing(): Drawing {
  return { unit: 36, layers: [], objects: [], images: [], leaves: [] };
}
export function studioMap(name: string): Plan {
  return { ...blank(name), floor: {}, drawing: emptyDrawing() };
}
export function contains(ring: XY[], [x, y]: XY) {
  let inside = false;
  for (let i = 0; i < ring.length; i++) {
    const [u, v] = ring[i],
      [a, b] = ring[(i + 1) % ring.length];
    if (v > y !== b > y && x < ((a - u) * (y - v)) / (b - v) + u)
      inside = !inside;
  }
  return inside;
}
export function cells(ring: XY[]) {
  const xs = ring.map((p) => p[0]),
    ys = ring.map((p) => p[1]);
  const left = Math.floor(Math.min(...xs)),
    right = Math.ceil(Math.max(...xs)),
    top = Math.floor(Math.min(...ys)),
    bottom = Math.ceil(Math.max(...ys));
  if ((right - left) * (bottom - top) > 40000 || ring.length > 500)
    throw Error("Draw a smaller area.");
  const floor: string[] = [];
  for (let y = top; y < bottom; y++)
    for (let x = left; x < right; x++)
      if (contains(ring, [x + 0.5, y + 0.5])) floor.push(x + "," + y);
  return floor;
}
export function rectangle([x, y]: XY, [u, v]: XY): XY[] {
  return [
    [x, y],
    [u, y],
    [u, v],
    [x, v],
  ];
}
export function strip([x, y]: XY, [u, v]: XY, w: number): XY[] {
  const len = Math.hypot(u - x, v - y);
  if (len < 0.1 || len > 400)
    throw Error("Choose two different endpoints within 400 squares.");
  const a = ((v - y) * w) / len / 2,
    b = ((x - u) * w) / len / 2;
  return [
    [x + a, y + b],
    [u + a, v + b],
    [u - a, v - b],
    [x - a, y - b],
  ];
}
export function door(p: Plan, poly: XY[], state: Door[3], replace = -1): Plan {
  const drawing = p.drawing!;
  const { center, horizontal } = axis(poly);
  const doors = [...p.doors],
    leaves = [...drawing.leaves];
  const i = replace < 0 ? doors.length : replace;
  doors[i] =
    replace < 0 ? [...center, horizontal, state] : changeDoor(doors[i], state);
  doors[i][0] = center[0];
  doors[i][1] = center[1];
  doors[i][2] = horizontal;
  leaves[i] = poly;
  return { ...p, doors, drawing: { ...drawing, leaves } };
}
export function rebuild(p: Plan, layers: Layer[]) {
  const art = p.drawing!;
  const floor = { ...(art.sourceFloor ?? p.floor) };
  for (const k of Object.keys(floor))
    if (floor[k].startsWith("draft-")) delete floor[k];
  for (const l of layers)
    if (l.zone)
      for (const poly of l.rings)
        for (const k of cells(poly[0])) floor[k] = l.zone;
  if (Object.keys(floor).length > 18000)
    throw Error("This floor is full. Start another level.");
  for (const l of layers)
    if (
      l.editable &&
      !l.zone &&
      l.rings.some((poly) => cells(poly[0]).some((k) => !floor[k]))
    )
      throw Error("Keep ground patches on existing floors.");
  return {
    ...p,
    floor,
    drawing: { ...art, layers, sourceFloor: art.sourceFloor ?? p.floor },
  };
}
export function shape(
  p: Plan,
  kind: string,
  points: XY[],
  terrain: string,
  width: number,
  state: Door[3],
  difficult = false,
) {
  const art = p.drawing!,
    [a, b] = points;
  if (kind === "Door") return door(p, strip(a, b, 0.22), state);
  const line = kind === "Wall";
  const poly =
    kind === "Room" || kind === "Ground"
      ? rectangle(a, b)
      : kind === "Corridor"
        ? strip(a, b, width)
        : points;
  if (!line && !cells(poly).length) throw Error("Include at least one square.");
  const layer: Layer = {
    ...(difficult ? { difficult: true } : {}),
    name: kind + " " + (art.layers.length + 1),
    terrain,
    rings: line ? [] : [[poly]],
    lines: line ? [points] : [],
    solid: false,
    width: kind === "Ground" ? 0 : 0.135,
    editable: true,
    zone:
      line || kind === "Ground" ? undefined : "draft-" + crypto.randomUUID(),
  };
  return rebuild(p, [...art.layers, layer]);
}
export function transformObject(
  o: Decoration,
  dx: number,
  dy: number,
  factor: number,
  angle: number,
): Decoration {
  const [a, b, c, d, x, y] = o.matrix,
    s = Math.sin(angle) * factor,
    k = Math.cos(angle) * factor;
  const A = a * k - b * s,
    B = b * k + a * s,
    C = c * k - d * s,
    D = d * k + c * s;
  return {
    ...o,
    matrix: [
      A,
      B,
      C,
      D,
      x + dx + ((a - A) * o.width) / 2 + ((c - C) * o.height) / 2,
      y + dy + ((b - B) * o.width) / 2 + ((d - D) * o.height) / 2,
    ],
  };
}
export function customObject(
  image: number,
  name: string,
  [x, y]: XY,
  aspect: number,
): Decoration {
  return {
    name,
    image,
    group: "Props",
    width: 1,
    height: aspect,
    matrix: [1, 0, 0, 1, x - 0.5, y - aspect / 2],
    public: false,
  };
}
export function pointOn(o: Decoration, [u, v]: XY) {
  const [a, b, c, d, x, y] = o.matrix,
    det = a * d - b * c;
  if (!det) return false;
  const r = ((u - x) * d - (v - y) * c) / det,
    t = ((v - y) * a - (u - x) * b) / det;
  return r >= 0 && r <= o.width && t >= 0 && t <= o.height;
}
export function commitDraft(
  live: Plan,
  draft: Plan,
  original = live.working?.initial,
  initialFixtures = live.working?.initialFixtures ?? live.fixtures ?? [],
): Plan {
  const next = {
    ...live,
    working: undefined,
    previous: snapshot(draft, live),
    fixtures: mergeFixtures(
      initialFixtures,
      draft.fixtures ?? [],
      live.fixtures ?? [],
    ),
    floor: draft.floor,
    doors: draft.doors.map((door, i) => {
      const liveLeaf = live.drawing?.leaves[i],
        draftLeaf = draft.drawing?.leaves[i];
      const initial = original?.[i];
      if (
        liveLeaf &&
        initial &&
        JSON.stringify(liveLeaf) === JSON.stringify(draftLeaf) &&
        door[3] === initial[3]
      )
        return live.doors[i];
      return door;
    }),
    drawing: draft.drawing,
    sites: draft.sites,
    labels: draft.labels,
    stairs: draft.stairs,
  };
  assertFixtures(next);
  if (!Object.keys(next.floor).length) throw Error("Draw a floor first.");
  if (
    live.pieces.some((t) =>
      occupied(t).some((c) => !next.floor[c.x + "," + c.y]),
    )
  )
    throw Error("Move tokens off the removed area first.");
  if (new TextEncoder().encode(encodePlan(next)).length > 750000)
    throw Error("Map too large. Use smaller artwork.");
  return next;
}

// Design snapshots share the immutable artwork and imported geometry with the
// live map. Only editable layers, placements and preparation notes are stored.
export type Blueprint = {
  marks?: Drawing["marks"];
  templates?: Drawing["templates"];
  fixtures?: Fixture[];
  initialFixtures?: Fixture[];
  layers: Layer[];
  objects: Decoration[];
  extras: string[];
  leaves: XY[][];
  doors: Door[];
  sites: Site[];
  initial: Door[];
};
export function snapshot(base: Plan, draft: Plan): Blueprint {
  const d = draft.drawing!;
  return {
    layers: d.layers.filter((l) => l.editable),
    templates: d.templates,
    objects: d.objects,
    marks: d.marks,
    fixtures: draft.fixtures ?? [],
    initialFixtures: base.fixtures ?? [],
    extras: d.images.slice(base.drawing!.images.length),
    leaves: d.leaves,
    doors: draft.doors,
    sites: draft.sites ?? [],
    initial: base.doors,
  };
}
export function reopen(base: Plan, s: Blueprint): Plan {
  const d = base.drawing!;
  const layers = [...d.layers.filter((l) => !l.editable), ...s.layers];
  const drawing = {
    ...d,
    layers,
    templates: s.templates,
    objects: s.objects,
    marks: s.marks ?? [],
    images: [...d.images, ...s.extras],
    leaves: s.leaves,
  };
  return rebuild(
    {
      ...base,
      fixtures: s.fixtures ?? base.fixtures,
      drawing,
      doors: s.doors,
      sites: s.sites,
    },
    layers,
  );
}

// Old floor cells are campaign identifiers. A corrected rendering may only
// reuse them after matching the whole footprint and every door one-to-one.
export function restoreGeometry(live: Plan, native: Plan) {
  const d = native.drawing;
  if (
    live.drawing ||
    !d ||
    live.doors.length !== native.doors.length ||
    Object.keys(live.floor).length !== Object.keys(native.floor).length ||
    Object.keys(live.floor).some((k) => !Object.hasOwn(native.floor, k))
  )
    throw Error("Different map footprint. Import it as a separate dungeon.");
  const indices = new Set<number>();
  const leaves = live.doors.map(([x, y]) => {
    const hits = native.doors.flatMap(([u, v], j) =>
      Math.hypot(x - u, y - v) < 0.00001 ? [j] : [],
    );
    if (hits.length !== 1 || indices.has(hits[0]))
      throw Error("Ambiguous door match. Original map left intact.");
    indices.add(hits[0]);
    return d.leaves[hits[0]];
  });
  const next = {
    ...live,
    drawing: { ...d, leaves },
    stairs: native.stairs,
    doors: live.doors.map((v, i): Door => [
      v[0],
      v[1],
      axis(leaves[i]).horizontal,
      v[3],
      ...(v[4] ? ([v[4]] as const) : ([] as const)),
    ]),
  };
  if (new TextEncoder().encode(encodePlan(next)).length > 740000)
    throw Error("Artwork exceeds available map space.");
  return next;
}
