export type XY = [number, number];
export type Matrix = [number, number, number, number, number, number];
export type Texture = { image: number; name: string; span: number };
export type Layer = {
  floorTile?: Texture;
  wallTile?: Texture;
  zone?: string;
  editable?: boolean;
  name: string;
  rings: XY[][][];
  lines: XY[][];
  width: number;
  solid: boolean;
  terrain?: string;
  difficult?: boolean;
  elevation?: number;
  depth?: number;
};
export type Emission = {
  tint:string; bright:number; radius:number; intensity:number;
  spread:number; angle:number; falloff:number;
  effect:"Steady"|"Pulse"|"Flicker"; off?:boolean;
};
export type Decoration = {
  emission?:Emission;
  pinned?:boolean;
  opacity?:number;
  name: string;
  image: number;
  matrix: Matrix;
  width: number;
  height: number;
  group: string;
  public?: boolean;
  fixtureId?: string;
};
export type Drawing = {
  marks?: import("./annotations").Mark[];
  palette?: import("./palette").Swatch[];
  templates?: import("./templates").Template[];
  sourceFloor?: Record<string, string>;
  unit: number;
  layers: Layer[];
  leaves: XY[][];
  images: string[];
  objects: Decoration[];
};
export const identity: Matrix = [1, 0, 0, 1, 0, 0];
export function compose(
  [a, b, c, d, x, y]: Matrix,
  [u, v, w, h, l, t]: Matrix,
): Matrix {
  return [
    a * u + c * v,
    b * u + d * v,
    a * w + c * h,
    b * w + d * h,
    a * l + c * t + x,
    b * l + d * t + y,
  ];
}
export function warp([a, b, c, d, x, y]: Matrix, unit: number) {
  return ([u, v]: XY): XY => {
    const pt: XY = [(a * u + c * v + x) / unit, (b * u + d * v + y) / unit];
    if (!pt.every((n) => Number.isFinite(n) && Math.abs(n) < 100000))
      throw Error("Unsupported map bounds");
    return pt;
  };
}
export function axis(poly: XY[]) {
  const [a, b, c, d] = poly;
  const mid = (p: XY, q: XY): XY => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
  const len = (p: XY, q: XY) => Math.hypot(p[0] - q[0], p[1] - q[1]);
  const [start, end] =
    len(a, b) > len(b, c) ? [mid(a, d), mid(b, c)] : [mid(a, b), mid(c, d)];
  return {
    start,
    end,
    center: mid(start, end),
    horizontal: Math.abs(end[0] - start[0]) > Math.abs(end[1] - start[1]),
  };
}
export function intersects([x, y]: XY, [u, v]: XY, [a, b]: XY, [c, d]: XY) {
  const det = (u - x) * (d - b) - (v - y) * (c - a);
  if (Math.abs(det) < 1e-10) return false;
  const t = ((a - x) * (d - b) - (b - y) * (c - a)) / det,
    s = ((a - x) * (v - y) - (b - y) * (u - x)) / det;
  return t >= -1e-8 && t <= 1 + 1e-8 && s >= -1e-8 && s <= 1 + 1e-8;
}
export function crossingEdges(block: Set<string>, a: XY, b: XY) {
  const x0 = Math.floor(Math.min(a[0], b[0])),
    x1 = Math.ceil(Math.max(a[0], b[0]));
  const y0 = Math.floor(Math.min(a[1], b[1])),
    y1 = Math.ceil(Math.max(a[1], b[1]));
  if (x1 - x0 > 1200 || y1 - y0 > 1200) throw Error("Wall too long");
  // Only inspect grid edges crossed by the segment, including both axes at a corner.
  for (let x = x0; x < x1; x++) {
    if (a[0] === b[0]) break;
    const t = (x + 0.5 - a[0]) / (b[0] - a[0]);
    if (t >= 0 && t <= 1)
      block.add("h" + x + "," + Math.round(a[1] + t * (b[1] - a[1])));
  }
  for (let y = y0; y < y1; y++) {
    if (a[1] === b[1]) break;
    const t = (y + 0.5 - a[1]) / (b[1] - a[1]);
    if (t >= 0 && t <= 1)
      block.add("v" + Math.round(a[0] + t * (b[0] - a[0])) + "," + y);
  }
}
