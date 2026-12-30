import { cells, rebuild } from "./blueprints";
import { assertFixtures, footprint, type Fixture } from "./fixtures";
import { key, type Door, type Plan } from "./model";
import { anchor } from "./propLinks";
import { type Layer, type XY, type Decoration } from "./vector";

export type Template = {
  id: string;
  name: string;
  origin: XY;
  end: XY;
  layers: Layer[];
  doors: Door[];
  leaves: XY[][];
  objects: Decoration[];
  fixtures: Fixture[];
};

export function capture(p: Plan, name: string, a: XY, b: XY): Plan {
  const d = p.drawing!;
  const origin: XY = [
      Math.floor(Math.min(a[0], b[0])),
      Math.floor(Math.min(a[1], b[1])),
    ],
    end: XY = [
      Math.ceil(Math.max(a[0], b[0])),
      Math.ceil(Math.max(a[1], b[1])),
    ];
  if (!name.trim()) throw Error("Name this template first.");
  const inside = ([x, y]: XY) =>
    x >= origin[0] && x <= end[0] && y >= origin[1] && y <= end[1];
  const layers = d.layers.filter(
    (l) =>
      l.editable &&
      l.rings.flat(2).every(inside) &&
      l.lines.flat().every(inside),
  );
  if (!layers.some((l) => l.zone))
    throw Error("Enclose a complete room or corridor drawn in Build.");
  const area = new Set(
    layers
      .filter((l) => l.zone)
      .flatMap((l) => l.rings.flatMap((poly) => cells(poly[0]))),
  );
  const onFloor = (pt: { x: number; y: number }) => area.has(key(pt));
  const doors: Door[] = [],
    leaves: XY[][] = [];
  p.doors.forEach(([x, y, h, state, info], i) => {
    if (!inside([x, y]) || !d.leaves[i]) return;
    const [u, v] = [Math.floor(x), Math.floor(y)];
    if (
      ![
        [u, v],
        [u - 1, v],
        [u, v - 1],
        [u - 1, v - 1],
      ].some(([x, y]) => onFloor({ x, y }))
    )
      return;
    const door: Door = [
      x,
      y,
      h,
      info?.secret
        ? "secret"
        : state === "open" || state === "destroyed"
          ? "closed"
          : state,
    ];
    if (info) door.push({ ...info });
    doors.push(door);
    leaves.push(d.leaves[i]);
  });
  const fixtures = (p.fixtures ?? [])
    .filter((f) => footprint(f).every(onFloor))
    .map((f) => {
      const copy = { ...f };
      delete copy.active;
      delete copy.looted;
      delete copy.searched;
      delete copy.destroyed;
      if (copy.needle) copy.needle = "armed";
      if (
        copy.doorLink &&
        !doors.some((d) =>
          d.slice(0, 3).every((v, i) => v === copy.doorLink![i]),
        )
      )
        delete copy.doorLink;
      return copy;
    });
  const objects = d.objects.filter((o) =>
    o.fixtureId
      ? fixtures.some((f) => f.id === o.fixtureId)
      : onFloor(anchor(o)),
  );
  const t: Template = structuredClone({
    id: crypto.randomUUID(),
    name: name.trim(),
    origin,
    end,
    layers,
    doors,
    leaves,
    objects,
    fixtures,
  });
  return { ...p, drawing: { ...d, templates: [...(d.templates ?? []), t] } };
}

export function stamp(p: Plan, t: Template, assets: string[], at: XY): Plan {
  const d = p.drawing!;
  const dx = Math.round(at[0]) - t.origin[0],
    dy = Math.round(at[1]) - t.origin[1];
  const move = ([x, y]: XY): XY => [x + dx, y + dy];
  const images = d.images.slice();
  function transfer(index: number) {
    const src = assets[index];
    if (!src) throw Error("Template artwork is missing.");
    let image = images.indexOf(src);
    if (image < 0) image = images.push(src) - 1;
    return image;
  }
  const layers = t.layers.map((l) => ({
    ...l,
    ...(l.floorTile
      ? { floorTile: { ...l.floorTile, image: transfer(l.floorTile.image) } }
      : {}),
    ...(l.wallTile
      ? { wallTile: { ...l.wallTile, image: transfer(l.wallTile.image) } }
      : {}),
    zone: l.zone ? "draft-" + crypto.randomUUID() : undefined,
    rings: l.rings.map((poly) => poly.map((r) => r.map(move))),
    lines: l.lines.map((line) => line.map(move)),
  }));
  for (const l of layers)
    if (
      l.zone &&
      l.rings.some((poly) =>
        cells(poly[0]).some(
          (k) => Object.hasOwn(p.floor, k) || p.seen.includes(k),
        ),
      )
    )
      throw Error("Place the template on unused squares.");
  const doors = t.doors.map(([x, y, h, s, info]) => {
    const next: Door = [x + dx, y + dy, h, s];
    if (info) next.push({ ...info });
    return next;
  });
  if (
    doors.some(([x, y]) =>
      p.doors.some(([u, v]) => Math.hypot(x - u, y - v) < 0.01),
    )
  )
    throw Error("A doorway already occupies that position.");
  const ids = new Map(t.fixtures.map((f) => [f.id, crypto.randomUUID()]));
  const fixtures = t.fixtures.map((f) => {
    const next: Fixture = {
      ...f,
      id: ids.get(f.id)!,
      x: f.x + dx,
      y: f.y + dy,
    };
    if (f.doorLink) {
      const [x, y, h] = f.doorLink;
      next.doorLink = [x + dx, y + dy, h];
    }
    return next;
  });
  const objects = t.objects.map((o) => {
    const image = transfer(o.image);
    const copy: Decoration = { ...o, image, matrix: [...o.matrix] };
    copy.matrix[4] += dx;
    copy.matrix[5] += dy;
    if (o.fixtureId) copy.fixtureId = ids.get(o.fixtureId)!;
    return copy;
  });
  const next = rebuild(
    {
      ...p,
      doors: [...p.doors, ...doors],
      fixtures: [...(p.fixtures ?? []), ...fixtures],
      drawing: {
        ...d,
        images,
        objects: [...d.objects, ...objects],
        leaves: [...d.leaves, ...t.leaves.map((l) => l.map(move))],
      },
    },
    [...d.layers, ...layers],
  );
  assertFixtures(next);
  return next;
}
