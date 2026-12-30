import { rooms, roomTitle, roomCells } from "./rooms";
import { key, type Plan } from "./model";
import { exposed } from "./fixtures";
import { projection, shown } from "./visible";

export type SoundCue = { file: string; level: number };
export type SoundPlan = {
  cues: Record<string, SoundCue>;
  ambience: number;
  effects: number;
};
export const quiet: SoundPlan = { cues: {}, ambience: 45, effects: 55 };
export const looping = (id: string) =>
  id === "dungeon" || id.startsWith("room:") || id.startsWith("loop:");
export function objectLoops(p: Plan) {
  const linked = (p.fixtures ?? []).filter(
    (o) => p.sounds?.cues["loop:" + o.id],
  );
  if (!linked.length) return [];
  const cells = projection(p);
  return linked.filter((o) => exposed(o, cells)).map((o) => "loop:" + o.id);
}
export function targets(p: Plan) {
  return [
    { id: "dungeon", label: "Dungeon ambience" },
    ...rooms(p).map((r) => ({
      id: "room:" + r.id,
      label: "Room · " + roomTitle(r),
    })),
    ...(p.fixtures ?? []).map((o) => ({
      id: "object:" + o.id,
      label: "Object · " + o.title + " · " + key(o),
    })),
    ...(p.fixtures ?? []).map((o) => ({
      id: "loop:" + o.id,
      label: "While visible · " + o.title + " · " + key(o),
    })),
    ...(p.formations ?? []).map((f) => ({
      id: "encounter:" + f.id,
      label: "Encounter · " + f.name,
    })),
    { id: "enemy", label: "Enemy comes into view" },
    { id: "door", label: "Door opens" },
    { id: "stretch", label: "Stretch ends" },
  ];
}
export function ambienceFor(p: Plan, lead: string) {
  const t = p.pieces.find(
    (v) => v.id === lead && v.kind === "hunter" && !v.hidden,
  );
  if (t && !p.concealed?.includes(key(t))) {
    const cell = key(t);
    const matches = rooms(p).filter((r) => roomCells(p, r).includes(cell));
    const exact = matches.filter((r) => r.bounds);
    const group = exact.length ? exact : matches;
    if (group.length === 1) {
      const id = "room:" + group[0].id;
      if (p.sounds?.cues[id]) return id;
    }
  }
  return p.sounds?.cues.dungeon ? "dungeon" : "";
}
export function events(before: Plan, p: Plan) {
  const cues = p.sounds?.cues;
  if (!cues || before === p) return [];
  const result = new Set<string>();
  const cells = projection(p);
  for (const o of p.fixtures ?? []) {
    const old = before.fixtures?.find((v) => v.id === o.id);
    if (!old || old.hidden || o.hidden || old.destroyed || !exposed(old, cells))
      continue;
    if (
      (o.active && !old.active) ||
      (o.searched && !old.searched) ||
      o.destroyed
    )
      result.add("object:" + o.id);
  }
  if (
    p.doors.some(([x, y, h, state], i) => {
      const old = before.doors[i];
      if (
        !old ||
        old[0] !== x ||
        old[1] !== y ||
        old[2] !== h ||
        state !== "open" ||
        old[3] === "open" ||
        old[3] === "secret"
      )
        return false;
      const a = Math.floor(x),
        b = Math.floor(y);
      return [a + "," + b, (h ? a : a - 1) + "," + (h ? b - 1 : b)].some(
        (k) => (cells.get(k) ?? 0) > 0,
      );
    })
  )
    result.add("door");
  if (cues.enemy || Object.keys(cues).some((k) => k.startsWith("encounter:"))) {
    const prior = new Set(
      shown(before, projection(before))
        .filter((t) => t.kind === "enemy")
        .map((t) => t.formationId ?? t.id),
    );
    for (const t of shown(p, cells)) {
      if (t.kind !== "enemy" || prior.has(t.formationId ?? t.id)) continue;
      const specific = t.formationId && "encounter:" + t.formationId;
      result.add(specific && cues[specific] ? specific : "enemy");
    }
  }
  if (p.history.length > before.history.length) result.add("stretch");
  return [...result].filter((id) => cues[id]);
}
