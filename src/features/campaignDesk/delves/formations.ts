import type { Combatant, Game } from "@/types";
import { type Piece, type Point, type Plan } from "./model";
import { location, travel, copyName } from "./tokens";
import type { EncounterPlan } from "../battles/lib/encounters";
export type Formation = { id: string; name: string; members: Piece[] };
export const actor = (v: Piece) => v.kind === "hunter" || v.kind === "enemy";
export function moveFormation(
  p: Plan,
  ids: string[],
  dx: number,
  dy: number,
  override = false,
) {
  const members = p.pieces.filter((v) => ids.includes(v.id));
  if (
    members.length !== ids.length ||
    !members.length ||
    !Number.isInteger(dx) ||
    !Number.isInteger(dy)
  )
    return;
  const pieces = p.pieces.filter((v) => !ids.includes(v.id));
  const next = new Map<string, Piece>();
  for (const member of members) {
    const moved = travel(
      { ...p, pieces },
      member,
      { x: member.x + dx, y: member.y + dy },
      override,
    );
    if (!moved) return;
    pieces.push(moved);
    next.set(moved.id, moved);
  }
  return p.pieces.map((v) => next.get(v.id) ?? v);
}
export function saveFormation(
  name: string,
  selection: Piece[],
  id: string,
): Formation {
  if (
    !name.trim() ||
    !selection.length ||
    selection.some((v) => v.kind !== "enemy" || !v.enemyId)
  )
    throw Error("Select linked enemies and name this encounter.");
  const x = Math.min(...selection.map((v) => v.x)),
    y = Math.min(...selection.map((v) => v.y));
  return {
    id,
    name: name.trim(),
    members: selection.map((v) => ({
      ...v,
      battleLink: undefined,
      x: v.x - x,
      y: v.y - y,
      hidden: true,
    })),
  };
}
export function deploy(
  p: Plan,
  group: Formation,
  at: Point,
  makeId: () => string,
) {
  const pieces = p.pieces.slice(),
    ids: string[] = [];
  for (const member of group.members) {
    const id = makeId();
    const token = location(
      { ...p, pieces },
      {
        ...member,
        formationId: group.id,
        battleLink: undefined,
        hidden: true,
        name: copyName(member.name, pieces),
        id,
      },
      { x: at.x + member.x, y: at.y + member.y },
    );
    if (!token) return;
    ids.push(id);
    pieces.push(token);
  }
  return { pieces, ids };
}
export function placement(pieces: Piece[], ids: string[]) {
  return pieces
    .filter((t) => ids.includes(t.id))
    .map(({ id, x, y, slot }) => ({ id, x, y, slot }));
}
export type Position = ReturnType<typeof placement>[number];
export function restorePositions(p: Plan, prior: Position[]) {
  const others = p.pieces.filter((v) => !prior.some((a) => a.id === v.id));
  const replacements = new Map<string, Piece>();
  for (const a of prior) {
    const v = p.pieces.find((t) => t.id === a.id);
    if (!v) return;
    const restored = location({ ...p, pieces: others }, v, a);
    if (!restored) return;
    others.push(restored);
    replacements.set(a.id, restored);
  }
  return p.pieces.map((v) => replacements.get(v.id) ?? v);
}
export function lineup(selection: Piece[], title: string): EncounterPlan {
  if (
    !selection.length ||
    selection.length > 40 ||
    selection.some((v) => !v.enemyId || v.kind !== "enemy" || v.hp === 0)
  )
    throw Error("Select 1–40 living Bestiary enemies.");
  return {
    id: "delve-" + crypto.randomUUID(),
    revision: 1,
    updatedAt: Date.now(),
    title: title.trim() || "Dungeon encounter",
    notes:
      "Selected from the dungeon. Starting combat lists these foes in Battles. Map visibility stays separate.",
    mapRows: selection.map((t) => ({ name: t.name, hp: t.hp, maxHp: t.maxHp })),
    slots: selection.map((t) => ({
      enemyId: t.enemyId!,
      targetId: null,
      hidden: true,
    })),
  };
}
export function linkedFoe(
  v: Piece,
  game: Game | null,
  rows: Combatant[] | null,
  mapId?: string,
) {
  const encounter = game?.combat?.encounterId;
  if (!game || encounter == null || !rows || !v.enemyId || v.kind !== "enemy")
    return;
  const link = v.battleLink;
  const key = mapId && JSON.stringify([mapId, v.id]);
  // Rows are already scoped to the private session by useSessionCombatants.
  // Match modern rows by exact map and token even if their map save failed.
  const matches = rows.filter(
    (row) =>
      row.kind === "monster" &&
      (row.encounterId ?? 0) === encounter &&
      row.enemyTemplateId === v.enemyId &&
      (row.mapToken != null
        ? row.mapToken === key
        : link?.game === game.id &&
          link.encounter === encounter &&
          link.row === row.id),
  );
  return matches.length === 1 ? matches[0] : undefined;
}

export function battleResults(
  pieces: Piece[],
  game: Game | null,
  rows: Combatant[] | null,
  mapId?: string,
) {
  return pieces.map((v) => {
    const row = linkedFoe(v, game, rows, mapId);
    if (!row || !game?.combat) return v;
    const link = v.battleLink;
    if (
      row.mapToken &&
      (link?.row !== row.id ||
        link.game !== game.id ||
        link.encounter !== game.combat.encounterId)
    ) {
      v = {
        ...v,
        battleLink: {
          game: game.id,
          encounter: game.combat.encounterId,
          row: row.id,
        },
      };
    }
    if (row.currentHp == null) return v;
    const hp = Math.max(0, row.currentHp),
      maxHp = row.maxHp ?? v.maxHp;
    return hp === v.hp && maxHp === v.maxHp ? v : { ...v, hp, maxHp };
  });
}

// A review may remain open while a second GM edits the map. Position and
// visibility changes do not alter the lineup or require another review.
export function lineupCurrent(before: Piece[], live?: Piece[]) {
  return (
    !!live &&
    before.every((v) =>
      live.some(
        (t) =>
          t.id === v.id &&
          t.kind === "enemy" &&
          t.enemyId === v.enemyId &&
          t.hp === v.hp &&
          t.maxHp === v.maxHp &&
          t.name === v.name,
      ),
    )
  );
}

import { key, point } from "./model";
import { occupied, span } from "./tokens";
import { fogRoom } from "./rooms";

// Preserve the authored layout when it fits. Otherwise try larger footprints
// first, then fill nearby free cells. Keep only template indices in reserve.
export function roomDeployment(
  p: Plan,
  group: Formation,
  at: Point,
  makeId: () => string,
) {
  const area = new Set(fogRoom(p, at.x, at.y) ?? []);
  if (!area.size) return;
  const pending = p.reserves?.[group.id];
  if (!pending) {
    const exact = deploy(p, group, at, makeId);
    if (
      exact &&
      exact.pieces
        .slice(p.pieces.length)
        .every((t) => occupied(t).every((c) => area.has(key(c))))
    )
      return { ...exact, reserves: { ...p.reserves }, adjusted: false };
  }
  const order = (pending?.slice() ?? group.members.map((_, i) => i)).sort(
    (a, b) => span(group.members[b]) - span(group.members[a]),
  );
  const candidates = Array.from(area, point);
  const distance = (c: Point) => (c.x - at.x) ** 2 + (c.y - at.y) ** 2;
  candidates.sort((a, b) => distance(a) - distance(b));
  const pieces = p.pieces.slice(),
    ids: string[] = [],
    remaining: number[] = [];
  for (const index of order) {
    const member = group.members[index],
      id = makeId();
    const draft = {
      ...member,
      id,
      formationId: group.id,
      battleLink: undefined,
      hidden: true,
      name: copyName(member.name, pieces),
    };
    let token: Piece | undefined;
    for (const cell of candidates) {
      if (!occupied(member, cell).every((c) => area.has(key(c)))) continue;
      token = location({ ...p, pieces }, draft, cell);
      if (token) break;
    }
    if (token) {
      pieces.push(token);
      ids.push(id);
    } else remaining.push(index);
  }
  if (!ids.length) return;
  const reserves = { ...p.reserves };
  if (remaining.length) reserves[group.id] = remaining;
  else delete reserves[group.id];
  return { pieces, ids, reserves, adjusted: true };
}
