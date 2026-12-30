import { encodePlan } from "./planCodec";
import { connected, section } from "./partitions";
import type { Plan } from "./model";
export const flags = [
  "Explored",
  "Occupied",
  "Cleared",
  "Looted",
  "Locked",
  "Changed",
  "Destroyed",
] as const;
export const sections = [
  "Read aloud",
  "GM notes",
  "Lore notes",
  "Handout",
  "Dialogue tree",
  "Loot",
  "Traps",
  "Secrets",
  "Lighting",
  "Ambient sound",
  "Environment",
] as const;
export type Room = {
  id: string;
  x: number;
  y: number;
  number: string;
  name: string;
  notes: Partial<Record<(typeof sections)[number], string>>;
  links: string[];
  connections: string[];
  flags: (typeof flags)[number][];
  encounter?: string;
  bounds?: [number, number, number, number];
  zone?: string;
  effect?: import("./atmosphere").Effect;
  strength?: number;
};
export function newRoom(
  id: string,
  x: number,
  y: number,
  number: string,
): Room {
  return {
    id,
    x,
    y,
    number,
    name: "",
    notes: {},
    links: [],
    flags: [],
    connections: [],
  };
}
export function rooms(p: Plan) {
  const result = new Map<string, Room>();
  p.labels.forEach(([x, y, n], i) => {
    const r = newRoom("label:" + i, x, y, n);
    r.zone = String(i);
    result.set(r.id, r);
  });
  p.sites?.forEach((s, i) => {
    const r = newRoom(
      "site:" + (s.id ?? JSON.stringify([s.x, s.y])),
      s.x,
      s.y,
      String(i + 1),
    );
    r.name = s.title;
    r.notes["GM notes"] = s.notes;
    if (s.journal) r.links.push("journal:" + s.journal);
    if (s.monster) r.links.push("enemy:" + s.monster);
    if (s.loot) r.links.push("item:" + s.loot);
    result.set(r.id, r);
  });
  for (const room of p.roomBook ?? []) result.set(room.id, room);
  return [...result.values()];
}
function footprint(p: Plan, r: Room) {
  const box = r.bounds;
  return Object.keys(p.floor).filter((k) => {
    if (!box) return r.zone !== undefined && p.floor[k] === r.zone;
    const [x, y] = k.split(",").map(Number);
    return x >= box[0] && x <= box[2] && y >= box[1] && y <= box[3];
  });
}
export function roomCells(p: Plan, r: Room) {
  if (r.bounds) return connected(p, footprint(p, r), r.x, r.y);
  if (r.zone === undefined) return [];
  const cells = section(p, r.zone, r.x, r.y);
  return excludeReserved(p, cells, r.x, r.y);
}
function excludeReserved(p: Plan, cells: string[], x: number, y: number) {
  const boxes = p.roomBook?.filter((r) => r.bounds) ?? [];
  if (!boxes.length) return cells;
  const reserved = new Set(boxes.flatMap((r) => footprint(p, r)));
  return connected(
    p,
    cells.filter((k) => !reserved.has(k)),
    x,
    y,
  );
}
export function saveRoom(p: Plan, r: Room) {
  if (!r.number.trim()) throw Error("Enter a room number or code.");
  const roomBook = [...(p.roomBook ?? []).filter((old) => old.id !== r.id), r];
  if (
    new TextEncoder().encode(JSON.stringify(r)).length > 800000 ||
    new TextEncoder().encode(encodePlan({ ...p, roomBook })).length > 800000
  )
    throw Error("Map is full. Link a Journal entry instead of copying text.");
  return roomBook;
}
export const roomTitle = (r: Room) =>
  [r.number, r.name].filter(Boolean).join(" · ");
export const stateLine = (r: Room) =>
  [
    r.flags.includes("Explored") ? "Explored" : "Unexplored",
    ...r.flags.filter((f) => f !== "Explored"),
  ].join(" · ");

// A hand-drawn boundary takes priority over the source map's broad zones.
// Reject ambiguous intersections rather than revealing either room by mistake.
export function fogRoom(p: Plan, x: number, y: number) {
  const matches =
    p.roomBook?.filter((r) => {
      const b = r.bounds;
      return b && x >= b[0] && y >= b[1] && x <= b[2] && y <= b[3];
    }) ?? [];
  if (matches.length > 1) return null;
  const zone = p.floor[x + "," + y];
  if (zone === undefined) return [];
  if (matches.length)
    return connected(p, footprint(p, matches[0]), x + 0.5, y + 0.5);
  return excludeReserved(
    p,
    section(p, zone, x + 0.5, y + 0.5),
    x + 0.5,
    y + 0.5,
  );
}
