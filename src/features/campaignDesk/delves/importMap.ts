import { axis, compose, identity, warp, type Matrix } from "./vector";
import { blank, key, type Door, type Plan } from "./model";
import { edges } from "./visible";

type Coord = [number, number];
type Node = {
  type: string;
  name: string;
  content: string;
  geometryId: string;
  visible: boolean;
  children: string[];
  parentId: string;
  transform: Matrix;
  selectedPage?: string;
  grid?: { cellDiameter: number };
  assetId: string;
  fill?: { colour: { colour: number } };
  stroke?: { width: number; visible: boolean; colour: { colour: number } };
};
type Drawing = {
  state: { document: { nodes: Record<string, Node> } };
  data: {
    assets?: Record<
      string,
      { asset: { dimensions: Coord; scale: Coord }; data: string }
    >;
    geometry: Record<string, { polygons: Coord[][][]; polylines: Coord[][] }>;
  };
};

// The native archive has a single "map" entry. Do not unpack arbitrary assets.
async function read(file: File) {
  if (file.size > 16_000_000) throw Error();
  const bytes = await file.arrayBuffer(),
    v = new DataView(bytes),
    decoder = new TextDecoder();
  if (v.getUint32(0, true) !== 0x04034b50)
    return JSON.parse(decoder.decode(bytes));
  const n = v.getUint16(26, true),
    start = 30 + n + v.getUint16(28, true);
  if (
    decoder.decode(bytes.slice(30, 30 + n)) !== "map" ||
    v.getUint16(8, true) !== 0
  )
    throw Error();
  return JSON.parse(
    decoder.decode(bytes.slice(start, start + v.getUint32(18, true))),
  );
}
export async function importMap(file: File, unit: number) {
  const drawing: Drawing = await read(file),
    nodes = drawing.state.document.nodes;
  const page = nodes[nodes.document?.selectedPage ?? ""];
  unit = unit || page?.grid?.cellDiameter || 36;
  if (!Number.isFinite(unit) || unit < 1) throw Error();
  const p = blank(file.name.replace(/\.ds.*$/i, "").slice(0, 90));
  const art: NonNullable<Plan["drawing"]> = {
    unit,
    layers: [],
    leaves: [],
    images: [],
    objects: [],
  };
  p.drawing = art;
  p.floor = {};
  let work = 0;
  const holes = new Set<string>(),
    images = new Map<string, number>();
  const order = new Set<string>();
  function visit(id: string, transform: Matrix, depth: number) {
    const o = nodes[id];
    if (!o || o.visible === false || order.has(id)) return;
    if (depth > 64) throw Error();
    order.add(id);
    const matrix = compose(transform, o.transform ?? identity),
      map = warp(matrix, unit);
    const parent = nodes[o.parentId];
    if (o.type === "TEXT" && o.content.trim())
      p.labels.push([...map([0, 0]), o.content.slice(0, 60)]);
    if (o.type === "ASSET") {
      const asset = drawing.data.assets?.[o.assetId];
      if (!asset || !/^data:image\/png;base64,iVBORw0KGgo/.test(asset.data))
        throw Error("Embedded artwork unavailable");
      const [w, h] = asset.asset.dimensions,
        [sx, sy] = asset.asset.scale;
      if (w < 1 || h < 1 || w * h > 16000000) throw Error();
      if (!images.has(o.assetId))
        images.set(o.assetId, art.images.push(asset.data) - 1);
      art.objects.push({
        name: o.name,
        image: images.get(o.assetId)!,
        matrix: matrix.map((v) => v / unit) as Matrix,
        width: w * sx,
        height: h * sy,
        group: parent.name,
      });
    }
    if (o.type === "GEOMETRY") {
      const g = drawing.data.geometry[o.geometryId];
      const rings = g.polygons.map((poly) => poly.map((r) => r.map(map))),
        lines = g.polylines.map((line) => line.map(map));
      if (parent.type === "DUNGEON_ASSET") {
        if (o.name === "Door geometry") {
          const pts = rings[0][0],
            style = nodes[o.children[0]];
          if (pts.length !== 4) throw Error("Unsupported door");
          const { center, horizontal } = axis(pts);
          const color = style.stroke?.colour.colour;
          const kind: Door[3] =
            style.fill?.colour.colour === 0xffa00b
              ? "secret"
              : color === 0x16cd0b
                ? "closed"
                : color === 0xb1fcd
                  ? "locked"
                  : "ordinary";
          art.leaves.push(pts);
          p.doors.push([...center, horizontal, kind]);
        } else if (o.name === "Stairs geometry")
          for (const line of lines) p.stairs.push("M" + line.join("L"));
      } else {
        const stroke = o.children
          .map((k) => nodes[k]?.stroke)
          .find((st) => st?.visible);
        art.layers.push({
          name: o.name,
          rings,
          lines,
          width: (stroke?.width ?? 0) / unit,
          solid: o.name === "Interior Wall Fill",
        });
        raster(rings, o);
      }
    }
    for (const child of o.children ?? []) visit(child, matrix, depth + 1);
  }
  if (!page) throw Error("No selected page");
  visit(nodes.document.selectedPage!, identity, 0);
  function raster(polygons: Coord[][][], o: Node) {
    for (const rings of polygons) {
      const ys = rings.flat().map((pt) => pt[1]);
      const max = Math.max(...ys),
        min = Math.floor(Math.min(...ys));
      if (!Number.isFinite(max - min) || max - min > 600) throw Error();
      for (let y = min; y < max; y++) {
        const cuts: number[] = [],
          row = y + 0.5;
        for (const ring of rings)
          ring.forEach(([x1, y1], i) => {
            const [x2, y2] = ring[(i + 1) % ring.length];
            if (y1 > row !== y2 > row)
              cuts.push(x1 + ((row - y1) * (x2 - x1)) / (y2 - y1));
          });
        cuts.sort((a, b) => a - b);
        for (let i = 0; i < cuts.length; i += 2) {
          if (cuts[i + 1] - cuts[i] > 600 || Math.abs(cuts[i]) > 1e5)
            throw Error();
          for (let x = Math.ceil(cuts[i] - 0.5); x < cuts[i + 1] - 0.5; x++) {
            if (o.name === "Interior Wall Fill") holes.add(key({ x, y }));
            else p.floor[key({ x, y })] = "";
            if (++work > 200000) throw Error();
          }
        }
      }
    }
  }
  for (const k of holes) delete p.floor[k];
  const keys = Object.keys(p.floor);
  if (!keys.length || keys.length > 18000 || p.labels.length > 500)
    throw Error();
  zone(p, keys);
  if (new TextEncoder().encode(JSON.stringify(p)).length > 740000)
    throw Error();
  return p;
}
function zone(p: Plan, keys: string[]) {
  const walls = edges(p, false),
    queue: [string, string][] = [];
  for (const [x, y] of p.labels) {
    const distance = (s: string) => {
      const [u, v] = s.split(",").map(Number);
      return (u + 0.5 - x) ** 2 + (v + 0.5 - y) ** 2;
    };
    queue.push([
      keys.reduce((best, s) => (distance(s) < distance(best) ? s : best)),
      String(queue.length),
    ]);
  }
  for (let i = 0; i < queue.length; i++) {
    const [s, r] = queue[i];
    if (p.floor[s] !== "") continue;
    p.floor[s] = r;
    const [x, y] = s.split(",").map(Number);
    for (const [dx, dy] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]) {
      const edge =
        (dx ? "v" : "h") + Math.max(x, x + dx) + "," + Math.max(y, y + dy);
      if (!walls.has(edge)) queue.push([x + dx + "," + (y + dy), r]);
    }
  }
  for (const s of keys)
    if (!p.floor[s]) {
      const [x, y] = s.split(",").map(Number);
      p.floor[s] = "area" + Math.floor(x / 6) + "," + Math.floor(y / 6);
    }
}
