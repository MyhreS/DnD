import type { EnemyTemplate, GameParticipant } from "@/types";

/** `hidden` hides this foe's HP and AC from players for the battle. */
export interface Matchup { enemyId: string; targetId: string | null; hidden?: boolean }
export interface EncounterDraft { title: string; notes: string; slots: Matchup[] }
// Only populated in memory for an explicit Delves review. Never part of a saved draft.
export type LinkEncounter = (gameId:string, encounterId:number, monsterIds:string[]) => void;
export type MapRow = { token?: string; name: string; hp?: number; maxHp?: number };
export interface EncounterPlan extends EncounterDraft { isCurrent?: () => boolean; onLinked?: LinkEncounter; mapRows?: MapRow[]; id: string; revision: number; updatedAt: number }
export interface Opponent { onLinked?: LinkEncounter; mapRow?: MapRow; template: EnemyTemplate; targetId: string | null; hidden?: boolean }

const validId = (id: unknown) => typeof id === "string" && /^[\w-]{1,128}$/.test(id);
export const maxOpponents = 40;

export function validEncounter(value: unknown): value is EncounterDraft {
  if (!value || typeof value !== "object") return false;
  const draft = value as Partial<EncounterDraft>;
  return typeof draft.title === "string" && !!draft.title.trim() && draft.title.length <= 100 &&
    typeof draft.notes === "string" && draft.notes.length <= 4000 &&
    Array.isArray(draft.slots) && draft.slots.length > 0 && draft.slots.length <= maxOpponents &&
    draft.slots.every(slot => slot && validId(slot.enemyId) && (slot.targetId === null || validId(slot.targetId))
      && (slot.hidden === undefined || typeof slot.hidden === "boolean"));
}

/** Plans reference the bestiary, so an update made during preparation
 * applies to future encounters. Never drop a missing foe without warning. */
export function resolveMatchups(slots: Matchup[], enemies: EnemyTemplate[], party: GameParticipant[]) {
  const active = new Map(enemies.filter(row => !row.archived).map(row => [row.id, row]));
  const targets = new Map(party.filter(pc => pc.characterId).map(pc => [pc.characterId, pc.name]));
  return slots.map(({ enemyId, targetId, hidden }) => ({
    enemy: active.get(enemyId),
    target: targetId ? targets.get(targetId) : undefined,
    targetId,
    hidden: hidden === true,
  }));
}
