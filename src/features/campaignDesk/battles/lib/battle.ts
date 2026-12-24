import { d20, groupOrder, type RestRolls } from "./restOrder";
import { encounterCombatants, hasSavedBattle } from "@/features/game/lib/combatPresentation";
import { battleStats } from "@/features/game/lib/enemies";
import { emptyEncounter } from "@/features/play/lib/turnTimer";
import type { Combatant, EncounterState, EnemyStats, EnemyTemplate } from "@/types";
import type { Opponent } from "./encounters";

export type BattleMode = "start" | "resume" | "new";
export type NewCombatant = Omit<Combatant, "id" | "createdAt">;

export interface PcSeed {
  characterId: string;
  name: string;
  dexMod: number;
}

export interface BattleRequest {
  mode: BattleMode;
  encounter: EncounterState;
  combatantIds: string[];
  pcs: PcSeed[];
  rest?: RestRolls;
  enemies: EnemyTemplate[];
  opponents?: Opponent[];
  /** Unsaved foes entered at the table, never copied into the bestiary. */
  quickEnemies?: MonsterInput[];
}

export interface BattleRecord {
  id: string;
  combat: EncounterState;
  combatants: Combatant[];
  archivedAt: number;
}

/** Only these messages, never a database error or a private row, reach the UI. */
export class BattleError extends Error {
  constructor(message = "The battle changed on another screen. Check the latest turn and try again.") {
    super(message);
  }
}

export function checkEncounter(current: EncounterState, expected: EncounterState) {
  if (current.active !== expected.active || current.round !== expected.round || current.revision !== expected.revision
    || current.turnId !== expected.turnId || current.encounterId !== expected.encounterId) {
    throw new BattleError();
  }
}

export function checkEditable(combat: EncounterState) {
  if (!combat.active && hasSavedBattle(combat)) {
    throw new BattleError("Resume the saved battle before changing its combatants.");
  }
}

/** Retain the DM's arrangement and append new arrivals by initiative.
 * Missing rows never create placeholders or resurrect removed enemies. */
export function initiativeOrder(rows: Combatant[], combat?: EncounterState | null): Combatant[] {
  const rank = new Map(combat?.turnOrder?.map((id, index) => [id, index]));
  return [...rows].sort((a, b) => (rank.get(a.id) ?? rank.size) - (rank.get(b.id) ?? rank.size)
    || b.initiative - a.initiative
    || a.name.localeCompare(b.name) || a.id.localeCompare(b.id));
}

export type MonsterInput = Pick<EnemyStats, "name" | "initiative" | "ac" | "maxHp">
  & Partial<EnemyStats> & { enemyTemplateId?: string | null };

export function monsterRow(enemy: MonsterInput, encounterId: number): NewCombatant {
  const baseStats: EnemyStats = {
    name: enemy.name,
    initiative: enemy.initiative,
    ac: enemy.ac,
    maxHp: enemy.maxHp,
    note: enemy.note ?? null,
    hideHp: enemy.hideHp === true,
    hideStats: enemy.hideStats === true,
  };
  return {
    ...baseStats,
    kind: "monster",
    encounterId,
    defeated: false,
    tempHp: null,
    damageTaken: enemy.maxHp === null ? 0 : null,
    characterId: null,
    currentHp: baseStats.maxHp,
    conditions: [],
    conditionSince: {},
    enemyTemplateId: enemy.enemyTemplateId ?? null,
    baseStats,
  };
}

/** Build the entire proposed state before writing anything. The preview and
 * the Firestore transaction run the same checks and use the same turn order. */
export function planBattle(
  request: BattleRequest,
  rows: Combatant[],
  create: (row: NewCombatant) => Combatant,
) {
  const { mode, encounter, pcs, enemies, combatantIds } = request;
  const current = encounterCombatants(rows, encounter);
  const expected = new Set(combatantIds);
  if (encounter.active || hasSavedBattle(encounter) !== (mode !== "start")
    || current.length !== expected.size || current.some(row => !expected.has(row.id))) {
    throw new BattleError();
  }
  // Older clients can leave rows from a partially started next encounter.
  // Never reuse those IDs or carry those enemies into a fresh encounter.
  const encounterId = mode === "new"
    ? rows.reduce((max, row) => Math.max(max, row.encounterId ?? 0), encounter.encounterId) + 1
    : encounter.encounterId;
  if (!Number.isSafeInteger(encounterId)) throw new BattleError();
  const retained = mode === "new" ? [] : current;
  const rest = mode === "resume" ? undefined : request.rest;
  const hunters = new Set(retained.filter(row => row.kind === "pc").map(row => row.characterId));
  const templates = new Set(retained.map(row => row.enemyTemplateId));
  const created: Combatant[] = [];
  for (const pc of pcs) {
    if (!pc.characterId || hunters.has(pc.characterId)) continue;
    hunters.add(pc.characterId);
    created.push(create({
      kind: "pc",
      encounterId,
      name: pc.name,
      characterId: pc.characterId,
      initiative: rest?.[pc.characterId]?.total ?? d20() + pc.dexMod,
      ac: null,
      maxHp: null,
      currentHp: null,
      conditions: [],
      conditionSince: {},
    }));
  }
  if (mode !== "resume") {
    // A plan can explicitly field several copies of one template. Give each
    // a distinct row, health pool and private assignment. The simple picker
    // still de-duplicates templates that were already at the table.
    const planned = request.opponents ?? [];
    const count = new Map<string, number>();
    for (const { template } of planned) count.set(template.id, (count.get(template.id) ?? 0) + 1);
    const used = new Map<string, number>();
    for (const { template, targetId, hidden } of planned) {
      if (template.archived || (targetId && !hunters.has(targetId))) {
        throw new BattleError("The matchup changed. Check your party and bestiary before starting.");
      }
      const index = (used.get(template.id) ?? 0) + 1;
      used.set(template.id, index);
      templates.add(template.id);
      const name = count.get(template.id) === 1 ? template.name : template.name + " " + index;
      created.push(create({
        ...monsterRow({
          ...battleStats(template), name, enemyTemplateId: template.id,
          ...(hidden && { hideHp: true, hideStats: true }),
        }, encounterId), targetId,
      }));
    }
    for (const enemy of enemies) {
      if (enemy.archived || templates.has(enemy.id)) continue;
      templates.add(enemy.id);
      created.push(create(monsterRow({ ...battleStats(enemy), enemyTemplateId: enemy.id }, encounterId)));
    }
    for (const enemy of request.quickEnemies ?? []) {
      created.push(create(monsterRow(enemy, encounterId)));
    }
  }

  if (rest) {
    const quick = request.quickEnemies?.length ?? 0;
    for (const row of created.slice(0, created.length - quick)) {
      if (row.kind === "monster") row.initiative += d20();
    }
  }
  const combatants = [...retained, ...created];
  const saved = mode === "resume" ? encounter : null;
  const order = rest ? groupOrder(combatants.map(row => ({
    row, base: row.baseStats?.initiative, id: row.id, hunter: row.kind === "pc", total: row.initiative,
    key: row.kind === "pc" ? "P" + (rest[row.characterId ?? ""]?.group ?? 1) : "E",
  }))).flatMap(group => group.members.map(member => member.row)) : initiativeOrder(combatants, saved);
  if (!order.length) throw new BattleError("Choose an enemy or add a Hunter before starting a battle.");
  const first = order.find(row => row.id === saved?.turnId) ?? order[0];
  const revision = (saved?.revision ?? 0) + 1;
  if (!Number.isSafeInteger(revision)) throw new BattleError();
  const combat: EncounterState = {
    ...emptyEncounter(),
    active: true,
    revision,
    round: Math.max(1, saved?.round ?? 1),
    turnId: first.id,
    ...((rest || saved?.turnOrder?.length) && { turnOrder: order.map(row => row.id) }),
    encounterId,
  };
  return { combat, combatants, retained, created };
}

/** Players see an enemy's HP unless the DM hid it for that enemy. */
export const showsHp = (row: Pick<Combatant, "kind" | "hideHp">) => row.kind === "pc" || row.hideHp !== true;
/** Players see an enemy's AC unless the DM hid it for that enemy. */
export const showsAc = (row: Pick<Combatant, "kind" | "hideStats">) => row.kind === "pc" || row.hideStats !== true;

/** Explicit allowlist for players, also applied to old projections on read.
 * HP and AC are public unless hidden. DM notes and template metadata always stay private. */
export function playerRow(row: Combatant): Combatant {
  const showHp = showsHp(row);
  const showAc = showsAc(row);
  return {
    id: row.id,
    kind: row.kind,
    encounterId: row.encounterId ?? 0,
    name: row.name,
    characterId: row.characterId ?? null,
    initiative: row.initiative,
    ac: showAc ? row.ac ?? null : null,
    maxHp: showHp ? row.maxHp ?? null : null,
    currentHp: showHp ? row.currentHp ?? null : null,
    damageTaken: showHp ? row.damageTaken ?? null : null,
    tempHp: showHp ? row.tempHp ?? null : null,
    defeated: row.kind === "monster" && row.defeated === true,
    conditions: row.conditions,
    conditionSince: row.conditionSince ?? {},
    note: null,
    hideHp: row.kind === "monster" && row.hideHp === true,
    hideStats: row.kind === "monster" && row.hideStats === true,
    createdAt: row.createdAt,
  };
}

/** On older versions several battles share the live collection. Keep every
 * group, even before the first archive write. Only the latest has a recorded
 * turn and round. Never invent turn data for a historical roster. */
export function battleGroups(combat: EncounterState, rows: Combatant[]): BattleRecord[] {
  const groups = new Map<number, Combatant[]>();
  if (combat.active || hasSavedBattle(combat)) groups.set(combat.encounterId, []);
  for (const row of rows) {
    const id = row.encounterId ?? 0;
    // A newer group can be an interrupted legacy picker, never a played fight.
    if (id > combat.encounterId || (id === combat.encounterId && !groups.has(id))) continue;
    const group = groups.get(id) ?? [];
    group.push(row);
    groups.set(id, group);
  }
  return [...groups].map(([encounterId, combatants]) => ({
    id: String(encounterId),
    combat: encounterId === combat.encounterId ? combat : { ...emptyEncounter(), encounterId },
    combatants,
    archivedAt: 0,
  }));
}
