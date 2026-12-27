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
  transform: number[];
  fill?: { colour: { colour: number } };
  stroke?: { colour: { colour: number } };
};
type Drawing = {
  state: { document: { nodes: Record<string, Node> } };
  data: { geometry: Record<string, { polygons: Coord[][][]; polylines: Coord[][] }> };
};

// The native archive has a single "map" entry. Do not unpack arbitrary assets.
async function read(file: File) {
  if (file.size > 16_000_000) throw Error();
  const bytes = await file.arrayBuffer(),
    v = new DataView(bytes),
    decoder = new TextDecoder();
  if (v.getUint32(0, true) !== 0x04034b50) return JSON.parse(decoder.decode(bytes));
  const n = v.getUint16(26, true),
    start = 30 + n + v.getUint16(28, true);
  if (decoder.decode(bytes.slice(30, 30 + n)) !== "map" || v.getUint16(8, true) !== 0) throw Error();
  return JSON.parse(decoder.decode(bytes.slice(start, start + v.getUint32(18, true))));
}
export async function importMap(file: File, unit: number) {
  const drawing: Drawing = await read(file),
    nodes = drawing.state.document.nodes;
  const p = blank(file.name.replace(/\.ds.*$/i, "").slice(0, 90));
  p.floor = {};
  const holes = new Set<string>();
  for (const o of Object.values(nodes)) {
    if (!o.visible) continue;
    if (o.type === "TEXT" && o.content.trim())
      p.labels.push([o.transform[4] / unit, o.transform[5] / unit, o.content.slice(0, 12)]);
    if (o.type !== "GEOMETRY") continue;
    const g = drawing.data.geometry[o.geometryId],
      parent = nodes[o.parentId];
    if (parent.type === "DUNGEON_ASSET") {
      const [a, b, c, d, x, y] = parent.transform;
      const map = ([u, v]: Coord): Coord => [(a * u + c * v + x) / unit, (b * u + d * v + y) / unit];
      if (o.name === "Door geometry") {
        const pts = g.polygons[0][0].map(map),
          style = nodes[o.children[0]];
        const avg = (i: number) => pts.reduce((s, v) => s + v[i], 0) / pts.length;
        const color = style.stroke?.colour.colour;
        const kind: Door[3] =
          style.fill?.colour.colour === 0xffa00b
            ? "secret"
            : color === 0x16cd0b
              ? "open"
              : color === 0xb1fcd
                ? "locked"
                : "closed";
        p.doors.push([avg(0), avg(1), Math.abs(pts[1][0] - pts[0][0]) > Math.abs(pts[1][1] - pts[0][1]), kind]);
      } else if (o.name === "Stairs geometry")
        for (const line of g.polylines) p.stairs.push("M" + line.map(map).join("L"));
      continue;
    }
    for (const rings of g.polygons) {
      const ys = rings.flat().map((pt) => pt[1] / unit);
      const max = Math.max(...ys),
        min = Math.floor(Math.min(...ys));
      if (!Number.isFinite(max - min) || max - min > 600) throw Error();
      for (let y = min; y < max; y++) {
        const cuts: number[] = [],
          row = (y + 0.5) * unit;
        for (const ring of rings)
          ring.forEach(([x1, y1], i) => {
            const [x2, y2] = ring[(i + 1) % ring.length];
            if (y1 > row !== y2 > row) cuts.push((x1 + ((row - y1) * (x2 - x1)) / (y2 - y1)) / unit);
          });
        cuts.sort((a, b) => a - b);
        for (let i = 0; i < cuts.length; i += 2) {
          if (cuts[i + 1] - cuts[i] > 600 || Math.abs(cuts[i]) > 1e5) throw Error();
          for (let x = Math.ceil(cuts[i] - 0.5); x < cuts[i + 1] - 0.5; x++) {
            if (o.name === "Interior Wall Fill") holes.add(key({ x, y }));
            else p.floor[key({ x, y })] = "";
          }
        }
      }
    }
  }
  for (const k of holes) delete p.floor[k];
  const keys = Object.keys(p.floor);
  if (!keys.length || keys.length > 18000 || p.labels.length > 500) throw Error();
  zone(p, keys);
  if (JSON.stringify(p).length > 500000) throw Error();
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
    queue.push([keys.reduce((best, s) => (distance(s) < distance(best) ? s : best)), String(queue.length)]);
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
      const edge = (dx ? "v" : "h") + Math.max(x, x + dx) + "," + Math.max(y, y + dy);
      if (!walls.has(edge)) queue.push([x + dx + "," + (y + dy), r]);
    }
  }
  for (const s of keys)
    if (!p.floor[s]) {
      const [x, y] = s.split(",").map(Number);
      p.floor[s] = "area" + Math.floor(x / 6) + "," + Math.floor(y / 6);
    }
}
