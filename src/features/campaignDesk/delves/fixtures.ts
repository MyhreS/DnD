import { key, type Plan, type Point } from "./model";
import { intersects, type XY } from "./vector";
export const symbols = {
  Chest:
    "M3 9Q3 4 7 4H17Q21 4 21 9V19H3ZM3 10H21M7 4V19M17 4V19M11 10V14H13V10",
  Furniture: "M3 7H21V17H3ZM6 4H10M14 4H18M6 20H10M14 20H18",
  Bookshelf:
    "M3 3H21V21H3ZM3 12H21M6 5V12M10 5V12M13 6L16 12M7 13V20M12 15V21M16 14V20",
  Altar: "M3 13H21V16H3ZM6 16V21M18 16V21M7 12V8M17 12V8M12 11L9 7L12 3L15 7Z",
  Statue:
    "M4 21H20M6 18H18L16 8H8ZM9 5A3 3 0 1 0 15 5A3 3 0 1 0 9 5M9 10L15 15",
  Corpse:
    "M4 20L20 4M4 4L20 20M6 10A6 6 0 1 1 15 15V18H9V15Q6 13 6 10ZM9 10H10M14 10H15M12 16V18",
  Barrel: "M6 4Q1 12 6 20H18Q23 12 18 4ZM4 8H20M4 16H20M10 4V20M14 4V20",
  Crate: "M3 3H21V21H3ZM4 4L20 20M4 20L20 4",
  Trap: "M2 7L6 11L9 6L12 11L15 6L18 11L22 7M2 17L6 13L9 18L12 13L15 18L18 13L22 17",
  Lever: "M4 20H20L17 16H7ZM11 16L16 8M14 5A3 3 0 1 0 20 5A3 3 0 1 0 14 5",
  "Pressure plate": "M2 15L12 11L22 15L12 20ZM12 2V10M8 6L12 10L16 6",
  Elevator: "M3 3H21V21H3ZM8 17V7L5 10M8 7L11 10M16 7V17L13 14M16 17L19 14",
  Stairs: "M2 20H7V15H12V10H17V5H22M4 12V5H11M4 5L10 11",
  Portal: "M4 21V11A8 8 0 1 1 20 11V21ZM8 20V11A4 4 0 1 1 16 11V20M12 3V7",
  Ladder: "M6 2V22M18 2V22M6 5H18M6 10H18M6 15H18M6 20H18",
  Pit: "M2 10Q12 2 22 10Q12 18 2 10ZM5 15L9 19H15L19 15M9 14L11 19",
  Barricade: "M3 5L20 16L18 19L2 8ZM21 5L15 9M9 14L4 19M7 3V7M17 17V21",
};
export type Kind = keyof typeof symbols;
export type Fixture = Point & {
  id: string;
  footprint?: XY[];
  fitArt?: boolean;
  kind: Kind;
  title: string;
  notes: string;
  hidden: boolean;
  locked?: boolean;
  needle?: "armed" | "disarmed";
  doorLink?: [number, number, boolean];
  active?: boolean;
  searchable?: boolean;
  searched?: boolean;
  destructible?: boolean;
  destroyed?: boolean;
  looted?: boolean;
  retractable?: boolean;
  solid?: boolean;
  opaque?: boolean;
  light?: number;
  gear?: string[];
  journal?: string;
  image?: string;
};
export function createFixture(kind: Kind, at: Point): Fixture {
  return {
    id: crypto.randomUUID(),
    x: at.x,
    y: at.y,
    title: kind,
    ...(kind === "Pit" ? { retractable: true } : {}),
    kind,
    notes: "",
    hidden: true,
    searchable: [
      "Chest",
      "Corpse",
      "Bookshelf",
      "Barrel",
      "Crate",
      "Furniture",
    ].includes(kind),
    destructible: [
      "Chest",
      "Crate",
      "Barrel",
      "Barricade",
      "Furniture",
      "Bookshelf",
    ].includes(kind),
    solid: ["Barricade", "Bookshelf", "Statue", "Pit"].includes(kind),
    opaque: ["Barricade", "Bookshelf"].includes(kind),
  };
}
// Offsets exclude the anchor. Cache only immutable fixture snapshots.
const footprints = new WeakMap<Fixture, Point[]>();
export function footprint(o: Fixture): Point[] {
  let cells = footprints.get(o);
  if (!cells) {
    cells = [
      { x: o.x, y: o.y },
      ...(o.footprint ?? []).map(([dx, dy]) => ({ x: o.x + dx, y: o.y + dy })),
    ];
    footprints.set(o, cells);
  }
  return cells;
}
export function covers(o: Fixture, at: Point) {
  return footprint(o).some((c) => c.x === at.x && c.y === at.y);
}
export function rectangle(w: number, h: number): XY[] {
  const out: XY[] = [];
  for (let row = 0; row < h; row++)
    for (let col = 0; col < w; col++) {
      const dx = col - Math.floor(w / 2),
        dy = row - Math.floor(h / 2);
      if (dx || dy) out.push([dx, dy]);
    }
  return out;
}
export function blocks(o: Fixture) {
  return (
    !o.destroyed &&
    !(
      o.active &&
      (o.kind === "Barricade" || (o.kind === "Pit" && o.retractable))
    )
  );
}
export function blockedBy(
  p: Plan,
  a: Point,
  b: Point,
  mode: "solid" | "opaque",
) {
  if (!p.fixtures?.length) return false;
  // Cull by the path bounds before constructing any edges. Sight checks
  // run for every visible cell and light, often with many distant props.
  const x0 = Math.min(a.x, b.x),
    x1 = Math.max(a.x, b.x),
    y0 = Math.min(a.y, b.y),
    y1 = Math.max(a.y, b.y);
  for (const o of p.fixtures) {
    if (!o[mode] || !blocks(o) || (mode === "opaque" && o.hidden)) continue;
    for (const cell of footprint(o)) {
      if (
        cell.x < x0 ||
        cell.x > x1 ||
        cell.y < y0 ||
        cell.y > y1 ||
        (cell.x === a.x && cell.y === a.y)
      )
        continue;
      const target = cell.x === b.x && cell.y === b.y;
      if (mode === "opaque" && (o.hidden || target)) continue;
      if (target) return true;
      const start: XY = [a.x + 0.5, a.y + 0.5],
        end: XY = [b.x + 0.5, b.y + 0.5];
      for (const [c, d] of sides(cell, o.footprint?.length ? 0 : 0.04))
        if (intersects(start, end, c, d)) return true;
    }
  }
  return false;
}
export function sides(o: Point, inset = 0.04): [XY, XY][] {
  const x = o.x + inset,
    y = o.y + inset,
    u = o.x + 1 - inset,
    v = o.y + 1 - inset;
  return [
    [
      [x, y],
      [u, y],
    ],
    [
      [u, y],
      [u, v],
    ],
    [
      [u, v],
      [x, v],
    ],
    [
      [x, v],
      [x, y],
    ],
  ];
}
export function exposed(o: Fixture, cells: Map<string, number>) {
  return (
    !o.hidden &&
    !o.destroyed &&
    footprint(o).some((c) => (cells.get(key(c)) ?? 0) > 0)
  );
}
export function assertFixtures(p: Plan) {
  const used = new Set<string>();
  for (const o of p.fixtures ?? []) {
    for (const cell of footprint(o)) {
      if (!Number.isInteger(cell.x) || !Number.isInteger(cell.y))
        throw Error("Choose whole grid squares.");
      if (!p.floor[key(cell)] || used.has(key(cell)))
        throw Error("Choose a separate floor square for each object.");
      used.add(key(cell));
      if (
        o.solid &&
        blocks(o) &&
        p.pieces.some((t) => {
          const n =
            t.squares ??
            ({ Large: 2, Huge: 3, Gargantuan: 4 } as Record<string, number>)[
              t.size ?? ""
            ] ??
            1;
          return (
            (t.kind === "hunter" || t.kind === "enemy") &&
            cell.x >= t.x &&
            cell.x < t.x + n &&
            cell.y >= t.y &&
            cell.y < t.y + n
          );
        })
      )
        throw Error("Move the token before blocking this square.");
    }
  }
}
export function mergeFixtures(
  original: Fixture[],
  draft: Fixture[],
  live: Fixture[],
) {
  const result = new Map(live.map((o) => [o.id, o]));
  const same = (a?: Fixture, b?: Fixture) =>
    JSON.stringify(a) === JSON.stringify(b);
  for (const id of new Set([...original, ...draft].map((o) => o.id))) {
    const old = original.find((o) => o.id === id),
      next = draft.find((o) => o.id === id),
      now = result.get(id);
    if (same(old, next)) continue;
    if (!same(old, now) && !same(now, next))
      throw Error(
        "An object changed during play. Reopen a fresh draft before changing that object.",
      );
    if (next) result.set(id, next);
    else result.delete(id);
  }
  return [...result.values()];
}
export function paintFixtures(
  ctx: CanvasRenderingContext2D,
  p: Plan,
  publicView: boolean,
  cells: Map<string, number>,
  painted?: Set<string>,
  clips?: Path2D[],
  turn=0, showIcons=true,
) {
  // A lit cell can straddle a sight line or a lantern edge.
  if (publicView && clips?.length) {
    ctx.save();
    try {
      for (const clip of clips) ctx.clip(clip);
      paintFixtureCells(ctx, p, publicView, cells, painted, turn, showIcons);
    } finally {
      ctx.restore();
    }
  } else paintFixtureCells(ctx, p, publicView, cells, painted, turn, showIcons);
}
function hiddenMarker(ctx: CanvasRenderingContext2D, o: Fixture, turn:number) {
  const cells = footprint(o);
  const color = o.destroyed ? "#ada59d" :
    (o.kind === "Trap" || o.kind === "Pit") ? "#ff7968" :
    (o.kind === "Lever" || o.kind === "Pressure plate") ? "#d1a0ff" :
    "#73ded7";
  const occupied = new Set(cells.map(key));
  ctx.save();
  ctx.strokeStyle = color;
  ctx.globalAlpha *= 0.32;
  ctx.lineWidth = 0.065;
  ctx.setLineDash([0.16, 0.09]);
  ctx.beginPath();
  for (const {x,y} of cells) {
    for (const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]) {
      if (occupied.has(key({x:x+dx,y:y+dy}))) continue;
      const a=x+0.5+dx*0.47, b=y+0.5+dy*0.47;
      ctx.moveTo(a-dy/2,b+dx/2);
      ctx.lineTo(a+dy/2,b-dx/2);
    }
  }
  ctx.stroke();
  ctx.setLineDash([]);
  const xs=cells.map(c=>c.x), ys=cells.map(c=>c.y);
  const w=Math.max(...xs)-Math.min(...xs)+1, h=Math.max(...ys)-Math.min(...ys)+1;
  const regular=w*h===cells.length;
  const size=regular ? Math.min(w,h,2)*0.88 : 0.88;
  ctx.translate(regular ? Math.min(...xs)+w/2 : o.x+0.5, regular ? Math.min(...ys)+h/2 : o.y+0.5);
  ctx.rotate(-turn*Math.PI/2);
  ctx.scale(size/24,size/24);
  ctx.translate(-12,-12);
  ctx.lineWidth=1.9;
  ctx.lineJoin="round";
  ctx.lineCap="round";
  ctx.stroke(new Path2D(symbols[o.kind]));
  ctx.restore();
}
function paintFixtureCells(
  ctx: CanvasRenderingContext2D,
  p: Plan,
  publicView: boolean,
  cells: Map<string, number>,
  painted: Set<string>|undefined,
  turn:number, showIcons:boolean,
) {
  for (const o of p.fixtures ?? []) {
    // Artwork and searchable loot stay in the scene without a treasure badge.
    if (o.kind === "Chest") continue;
    if (o.hidden) {
      const hazardOrControl = ["Pit", "Trap", "Lever", "Pressure plate"].includes(o.kind);
      if (showIcons && !publicView && (hazardOrControl || !o.gear?.length)) hiddenMarker(ctx, o,turn);
      continue;
    }
    if (publicView && (o.destroyed || painted?.has(o.id))) continue;
    for (const cell of footprint(o)) {
      if (publicView && (cells.get(key(cell)) ?? 0) <= 0) continue;
      if (o.kind === "Pit" && o.retractable && !o.destroyed && !o.hidden) {
        ctx.save();
        ctx.translate(cell.x, cell.y);
        ctx.fillStyle = o.active ? "#71695d" : "#141316";
        ctx.fillRect(0, 0, 1, 1);
        ctx.strokeStyle = o.active ? "#a1967e" : "#564744";
        ctx.lineWidth = 0.035;
        ctx.strokeRect(0.025, 0.025, 0.95, 0.95);
        if (!o.active) {
          ctx.fillStyle = "#beaa90";
          for (const x of [0.25, 0.73]) {
            ctx.beginPath();
            ctx.moveTo(x - 0.17, 0.81);
            ctx.lineTo(x, 0.15);
            ctx.lineTo(x + 0.1, 0.81);
            ctx.fill();
          }
        }
        ctx.restore();
        continue;
      }
      if(!showIcons) continue;
      if (!publicView && cell !== footprint(o)[0]) {
        ctx.save();
        ctx.globalAlpha *= 0.32;
        ctx.strokeStyle = "#e1bd83aa";
        ctx.lineWidth = 0.035;
        ctx.strokeRect(cell.x + 0.04, cell.y + 0.04, 0.92, 0.92);
        ctx.restore();
        continue;
      }
      ctx.save();
      if (painted?.has(o.id)) {
        ctx.translate(o.x + 0.64, o.y + 0.64);
        ctx.scale(0.4, 0.4);
      } else ctx.translate(cell.x + 0.05, cell.y + 0.05);
      ctx.translate(.45,.45);
      ctx.rotate(-turn*Math.PI/2);
      ctx.translate(-.45,-.45);
      ctx.scale(0.9 / 24, 0.9 / 24);
      ctx.globalAlpha *= 0.32;
      ctx.strokeStyle = o.destroyed
        ? "#e66b58"
        : o.active
            ? "#8ee6d2"
            : "#e1bd83";
      ctx.lineWidth = 1.4;
      ctx.lineJoin = "round";
      ctx.lineCap = "round";

      ctx.strokeRect(0, 0, 24, 24);
      ctx.setLineDash([]);
      ctx.stroke(new Path2D(symbols[o.kind]));
      if (o.destroyed) ctx.stroke(new Path2D("M2 2L22 22M2 22L22 2"));
      ctx.restore();
    }
  }
}
