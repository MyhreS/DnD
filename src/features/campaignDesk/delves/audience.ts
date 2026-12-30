import { CONDITIONS } from "@/data/conditions";
import type { Game, Combatant } from "@/types";
import { initiativeOrder } from "../battles/lib/battle";
import { linkedFoe } from "./formations";
import { key, type Plan, type Point } from "./model";
import { occupied } from "./tokens";
import { shown } from "./visible";

export function audienceOrder(
  p: Plan,
  map: string,
  cam: Point & { width: number },
  cells: Map<string, number>,
  game: Game | null,
  rows: Combatant[] | null,
) {
  const turn = game?.combat;
  if (!turn?.active || !rows) return [];
  const visible = visibleTokens(p, cam, cells);
  const entries: {
    piece: string;
    label: string;
    active: boolean;
    number: number;
  }[] = [];
  const foes = new Map<string, string>(),
    hunters = new Map<string, string>();
  for (const t of visible) {
    if (t.kind === "hunter" && t.hunterId) hunters.set(t.hunterId, t.id);
    if (t.kind === "enemy") {
      const foe = linkedFoe(t, game, rows, map);
      if (foe) foes.set(foe.id, t.id);
    }
  }
  for (const row of initiativeOrder(rows, turn)) {
    if ((row.encounterId ?? 0) !== turn.encounterId) continue;
    const token =
      row.kind === "pc" ? hunters.get(row.characterId ?? "") : foes.get(row.id);
    if (!token) continue;
    entries.push({
      piece: token,
      label: row.kind === "pc" ? row.name : "Foe",
      active: row.id === turn.turnId,
      number: entries.length + 1,
    });
  }
  return entries;
}

export const defaultLayers = {
  hunters: false,
  enemies: false,
  effects: true,
  health: false,
  conditions: false,
  march: false,
  measurements: false,
};
export type PlayerLayers = typeof defaultLayers;
export function playerPieces(
  p: Plan,
  layers: Pick<PlayerLayers, "hunters" | "enemies" | "effects">,
) {
  return p.pieces.flatMap((t) => {
    if (t.kind === "hunter" || t.kind === "enemy") {
      const named = t.kind === "hunter" ? layers.hunters : layers.enemies;
      return [named ? t : { ...t, name: "" }];
    }
    return t.kind === "light" || layers.effects ? [t] : [];
  });
}

export type Ruler = [Point, Point];
export function visibleRuler(line: Ruler, cells: Map<string, number>) {
  const [a, b] = line;
  const steps = Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) * 4);
  if (!steps || steps > 20000) return false;
  for (let i = 0; i <= steps; i++) {
    const x = Math.round(a.x + ((b.x - a.x) * i) / steps);
    const y = Math.round(a.y + ((b.y - a.y) * i) / steps);
    if ((cells.get(key({ x, y })) ?? 0) <= 0) return false;
  }
  return true;
}

export function healthBand(current?: number | null, max?: number | null) {
  if (current == null || !max || max < 1) return "";
  return current <= 0
    ? "Down"
    : current <= max / 2
      ? "Bloodied"
      : current < max
        ? "Wounded"
        : "Unhurt";
}

export function audienceDetails(
  p: Plan,
  map: string,
  cam: Point & { width: number },
  cells: Map<string, number>,
  game: Game | null,
  rows: Combatant[] | null,
  layers: PlayerLayers,
  vitals = new Map<string, string>(),
) {
  const details = [];
  let hunter = 0,
    foe = 0;
  for (const t of visibleTokens(p, cam, cells)) {
    if (t.kind !== "hunter" && t.kind !== "enemy") continue;
    const pc = t.kind === "hunter";
    const number = pc ? ++hunter : ++foe;
    const combat = game?.combat;
    const row = !combat?.active
      ? undefined
      : pc
        ? rows?.find(
            (r) =>
              r.kind === "pc" &&
              t.hunterId &&
              r.characterId === t.hunterId &&
              (r.encounterId ?? 0) === combat.encounterId,
          )
        : linkedFoe(t, game, rows, map);
    const health =
      !layers.health || row?.hideHp || row?.hideStats
        ? ""
        : pc
          ? (vitals.get(t.hunterId ?? "") ?? "")
          : vitals.has("enemy:" + t.enemyId)
            ? ""
            : row
              ? healthBand(row.currentHp, row.maxHp)
              : t.battleLink || combat?.active
                ? ""
                : healthBand(t.hp, t.maxHp);
    const terms = new Set(
      [...(row?.conditions ?? []), ...t.condition.split(/[,;\n]/)].map((s) =>
        s.trim().toLowerCase(),
      ),
    );
    const conditions = layers.conditions
      ? CONDITIONS.filter(
          (c) => terms.has(c.id) || terms.has(c.name.toLowerCase()),
        ).map((c) => c.name)
      : [];
    if (layers.conditions && pc && t.fatigue > 0)
      conditions.push("Exhaustion " + t.fatigue);
    const march = pc && layers.march;
    if (!march && !health && !conditions.length) continue;
    const label =
      ((pc ? layers.hunters : layers.enemies) && t.name) ||
      (pc ? "Hunter " : "Foe ") + number;
    details.push({
      piece: t.id,
      label,
      march,
      status: [health, ...conditions].filter(Boolean).join(" · "),
    });
  }
  return details;
}

function visibleTokens(
  p: Plan,
  cam: Point & { width: number },
  cells: Map<string, number>,
) {
  return shown(p, cells).filter((t) =>
    occupied(t).some(
      (c) =>
        (cells.get(key(c)) ?? 0) > 0 &&
        Math.abs(c.x + 0.5 - cam.x) <= cam.width / 2 &&
        Math.abs(c.y + 0.5 - cam.y) <= cam.width * 0.3,
    ),
  );
}
