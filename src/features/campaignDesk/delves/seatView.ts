import type { Grant, View } from "@/features/game/lib/delveSeat";
import { CONDITIONS } from "@/data/conditions";
import { projection } from "./visible";
import { key, type Plan } from "./model";
export function seatView(
  p: Plan,
  characterId: string,
  grants: Grant[],
  note: string,
  conditions: string[] = [],
) {
  const matches = p.pieces.filter(
    (t) => t.kind === "hunter" && t.hunterId === characterId,
  );
  const t = matches[0];
  if (
    matches.length !== 1 ||
    t.hidden ||
    p.concealed?.includes(key(t)) ||
    !p.floor[key(t)]
  )
    return;
  const cells = [312];
  const released = projection(p);
  const visible = projection({ ...p, dynamic: true, viewer: t.id, seen: [] });
  for (let i = 0; i < 625; i++) {
    const s = key({ x: t.x + (i % 25) - 12, y: t.y + Math.floor(i / 25) - 12 });
    if (i !== 312 && (released.get(s) ?? 0) > 0 && (visible.get(s) ?? 0) > 0)
      cells.push(i);
  }
  const names = new Set(
    [...conditions, ...t.condition.split(/[,;\n]/)].map((s) =>
      s.trim().toLowerCase(),
    ),
  );
  const labels = CONDITIONS.filter(
    (c) => names.has(c.id) || names.has(c.name.toLowerCase()),
  ).map((c) => c.name);
  if (t.fatigue > 0) labels.push("Exhaustion " + t.fatigue);
  const view: View = {
    cells,
    grants: grants.filter(
      (k) => k !== "rotate" || (t.light === "Bullseye" && t.fuel > 0),
    ),
    conditions: grants.includes("conditions") ? labels : [],
    note: grants.includes("inspect") ? note : "",
  };
  return { t, view };
}
