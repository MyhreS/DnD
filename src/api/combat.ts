import {
  collection,
  doc,
  getDocsFromServer,
  onSnapshot,
  runTransaction,
  serverTimestamp,
  type DocumentData,
  type Timestamp,
  type Transaction,
} from "firebase/firestore";
import { httpsCallable } from "firebase/functions";
import { db, functions } from "@/lib/firebase";
import type { BattleAction } from "../../functions/src/battleVitals";
import type { Combatant, EncounterState } from "@/types";
import { normalizeEncounterState } from "@/features/play/lib/turnTimer";
import {
  BattleError, battleGroups, checkEditable, checkEncounter, planBattle, playerRow,
  type BattleRecord, type BattleRequest, type NewCombatant,
} from "@/features/campaignDesk/battles/lib/battle";

const gameRef = (gameId: string) => doc(db, "games", gameId);
const combatantsCol = (gameId: string) => collection(gameRef(gameId), "combatants");
const battleViewCol = (gameId: string) => collection(gameRef(gameId), "battleView");
const battlesCol = (gameId: string) => collection(gameRef(gameId), "battles");

function ms(v: unknown): number {
  if (typeof v === "number") return v;
  if (v && typeof (v as Timestamp).toMillis === "function") return (v as Timestamp).toMillis();
  return 0;
}

function fromDoc(id: string, data: DocumentData): Combatant {
  const conditions: string[] = Array.isArray(data.conditions) ? data.conditions.filter(id => typeof id === "string") : [];
  const conditionSince = Object.fromEntries(conditions.flatMap(key => {
    const round = data.conditionSince?.[key];
    return typeof round === "number" && Number.isInteger(round) && round > 0 ? [[key, round]] : [];
  }));
  return {
    id,
    ...(typeof data.waveId === "string" && { waveId: data.waveId }),
    ...(typeof data.mapToken === "string" && { mapToken: data.mapToken }),
    encounterId: Number.isSafeInteger(data.encounterId) && data.encounterId >= 0 ? data.encounterId : 0,
    kind: data.kind === "pc" ? "pc" : "monster",
    name: typeof data.name === "string" ? data.name : "Combatant",
    characterId: typeof data.characterId === "string" ? data.characterId : null,
    initiative: typeof data.initiative === "number" ? data.initiative : 0,
    ac: typeof data.ac === "number" ? data.ac : null,
    maxHp: typeof data.maxHp === "number" ? data.maxHp : null,
    currentHp: typeof data.currentHp === "number" ? data.currentHp : null,
    conditions,
    conditionSince,
    note: typeof data.note === "string" ? data.note : null,
    hideHp: data.hideHp === true,
    hideStats: data.hideStats === true,
    enemyTemplateId: typeof data.enemyTemplateId === "string" ? data.enemyTemplateId : null,
    targetId: typeof data.targetId === "string" ? data.targetId : null,
    baseStats: data.baseStats ? {
      name: String(data.baseStats.name ?? data.name ?? "Enemy"),
      initiative: Number(data.baseStats.initiative ?? data.initiative ?? 0),
      ac: typeof data.baseStats.ac === "number" ? data.baseStats.ac : null,
      maxHp: typeof (data.baseStats.maxHp ?? data.maxHp) === "number"
        ? Math.max(1, data.baseStats.maxHp ?? data.maxHp) : null,
      note: typeof data.baseStats.note === "string" ? data.baseStats.note : null,
      hideHp: data.baseStats.hideHp === true,
      hideStats: data.baseStats.hideStats === true,
    } : null,
    damageTaken: typeof data.damageTaken === "number" ? data.damageTaken : null,
    tempHp: typeof data.tempHp === "number" ? data.tempHp : null,
    ...(typeof data.bloodTingeRound === "number" && { bloodTingeRound: data.bloodTingeRound }),
    defeated: data.defeated === true,
    createdAt: ms(data.createdAt),
  };
}

async function readGame(tx: Transaction, gameId: string, expected?: EncounterState) {
  const ref = gameRef(gameId);
  const data = (await tx.get(ref)).data();
  if (!data || data.status === "ended") throw new BattleError("This session is closed. Open session history to review it.");
  const combat = normalizeEncounterState(data.combat);
  if (expected) checkEncounter(combat, expected);
  return { ref, data, combat };
}

function publish(tx: Transaction, gameId: string, row: Combatant) {
  const { id, ...fields } = playerRow(row);
  tx.set(doc(battleViewCol(gameId), id), fields);
}

function writeNew(tx: Transaction, gameId: string, row: Combatant, live: boolean) {
  const { id, ...fields } = row;
  tx.set(doc(combatantsCol(gameId), id), { ...fields, createdAt: serverTimestamp() });
  if (live) publish(tx, gameId, row);
}

function freshRow(gameId: string, data: NewCombatant): Combatant {
  return { ...data, id: doc(combatantsCol(gameId)).id, createdAt: Date.now() };
}

/** The web SDK can transactionally read documents but cannot query in a
 * transaction. Read the parent first, then enumerate server IDs and re-read
 * the private rows in the transaction. Every roster change also writes the
 * parent, so a concurrent addition/removal invalidates the entire attempt. */
export async function startBattle(gameId: string, request: BattleRequest): Promise<EncounterState> {
  const result = await runTransaction(db, async tx => {
    const { ref, data, combat } = await readGame(tx, gameId, request.encounter);
    if (data.status !== "active") throw new BattleError("Start the session before beginning a battle.");
    const replacing = request.mode === "new";
    const [privateSnap, publicSnap, participants] = await Promise.all([
      getDocsFromServer(combatantsCol(gameId)),
      getDocsFromServer(battleViewCol(gameId)),
      data.campaignId != null ? getDocsFromServer(collection(ref, "participants")) : null,
    ]);
    // Legacy campaigns store their roster separately from the game document.
    const party = participants
      ? await Promise.all(participants.docs.map(async row => (await tx.get(row.ref)).data()))
      : data.participantRoster;
    if (Array.isArray(party)) {
      const roster = new Set(party.map(pc => pc?.characterId).filter(Boolean));
      const expected = new Set(request.pcs.map(pc => pc.characterId));
      if (expected.size !== roster.size || [...expected].some(id => !roster.has(id))) {
        throw new BattleError("The Hunter roster changed. Check the party and try again.");
      }
    }
    const snapshots = await Promise.all(privateSnap.docs.map(row => tx.get(row.ref)));
    const previous = snapshots.map(snapshot => {
      if (!snapshot.exists()) throw new BattleError();
      return fromDoc(snapshot.id, snapshot.data());
    });
    const plan = planBattle({ ...request, encounter: combat }, previous, row => freshRow(gameId, row));
    if (replacing) {
      // Migrate older sessions with multiple numbered rosters in the same
      // collection without merging their combatants into a single snapshot.
      const archives = battleGroups(combat, previous).map(({ id, combat, combatants }) => ({
        ref: doc(battlesCol(gameId), id), combat, combatants,
      }));
      const prior = await Promise.all(archives.map(archive => tx.get(archive.ref)));
      if (prior.some(snapshot => snapshot.exists())) throw new BattleError();
      for (const archive of archives) {
        tx.set(archive.ref, { combat: archive.combat, combatants: archive.combatants, archivedAt: serverTimestamp() });
      }
      privateSnap.docs.forEach(row => tx.delete(row.ref));
    }
    // The projection contains only this encounter, including on legacy
    // sessions. Remove orphans and republish retained rows with today's mask.
    const retained = new Set(plan.retained.map(row => row.id));
    publicSnap.docs.forEach(row => { if (!retained.has(row.id)) tx.delete(row.ref); });
    plan.retained.forEach(row => publish(tx, gameId, row));
    plan.created.forEach(row => writeNew(tx, gameId, row, true));
    tx.update(ref, { combat: plan.combat });
    return { combat:plan.combat, ids:plan.created.filter(row=>row.kind==="monster").map(row=>row.id) };
  });
  // Run only after commit, never inside a retryable transaction.
  request.opponents?.[0]?.onLinked?.(gameId, result.combat.encounterId, result.ids);
  return result.combat;
}

export async function addCombatant(gameId: string, row: NewCombatant): Promise<void> {
  await runTransaction(db, async tx => {
    const game = await readGame(tx, gameId);
    checkEditable(game.combat);
    if ((row.encounterId ?? 0) !== game.combat.encounterId) throw new BattleError();
    // Staged enemies are visible only to the DM until Start battle.
    writeNew(tx, gameId, freshRow(gameId, row), game.combat.active);
    tx.update(game.ref, { "combat.rosterUpdatedAt": serverTimestamp() });
  });
}

export async function adjustHunter(gameId: string, combat: EncounterState, row: Combatant, action: BattleAction, points: number) {
  await httpsCallable(functions, "setGameHunterHp")({
    gameId, characterId: row.characterId, combatantId: row.id, action, points,
    encounterId: combat.encounterId, revision: combat.revision ?? 0,
  });
}

export async function patchCombatant(gameId: string, expected: Combatant, partial: Partial<Combatant>, turn?: EncounterState): Promise<void> {
  await runTransaction(db, async tx => {
    const { combat } = await readGame(tx, gameId, turn);
    checkEditable(combat);
    const ref = doc(combatantsCol(gameId), expected.id);
    const snapshot = await tx.get(ref);
    if (!snapshot.exists()) throw new BattleError();
    const current = fromDoc(expected.id, snapshot.data());
    if (current.encounterId !== combat.encounterId || (expected.encounterId ?? 0) !== combat.encounterId) {
      throw new BattleError();
    }
    for (const key of Object.keys(partial) as (keyof Combatant)[]) {
      if (JSON.stringify(current[key]) !== JSON.stringify(expected[key])) throw new BattleError();
    }
    tx.update(ref, partial);
    // Project from the transaction snapshot, never a stale copy from a second tab.
    if (combat.active) publish(tx, gameId, { ...current, ...partial, id: current.id });
  });
}

/** Hand off the current turn and remove the row in one commit. */
export async function removeCombatant(
  gameId: string, id: string, expected: EncounterState, next: EncounterState,
): Promise<void> {
  await runTransaction(db, async tx => {
    const { ref, data, combat } = await readGame(tx, gameId, expected);
    checkEditable(combat);
    const row = doc(combatantsCol(gameId), id);
    const removed = (await tx.get(row)).data();
    if (!removed || (removed.encounterId ?? 0) !== combat.encounterId) throw new BattleError();
    if (next.turnId && next.turnId !== combat.turnId) {
      const target = (await tx.get(doc(combatantsCol(gameId), next.turnId))).data();
      if (!target || (target.encounterId ?? 0) !== combat.encounterId) throw new BattleError();
    }
    tx.delete(row);
    tx.delete(doc(battleViewCol(gameId), id));
    tx.update(ref, { combat: { ...data.combat, ...next, rosterUpdatedAt: serverTimestamp() } });
  });
}

export async function moveBattle(gameId: string, expected: EncounterState, next: EncounterState): Promise<void> {
  await runTransaction(db, async tx => {
    const { ref, data, combat } = await readGame(tx, gameId, expected);
    if (!combat.active || data.status !== "active") throw new BattleError();
    if (next.active && next.turnId) {
      const target = (await tx.get(doc(combatantsCol(gameId), next.turnId))).data();
      if (!target || (target.encounterId ?? 0) !== combat.encounterId) throw new BattleError();
    }
    tx.update(ref, { combat: { ...data.combat, ...next } });
  });
}

export function subscribeCombatants(
  gameId: string,
  publicView: boolean,
  cb: (combatants: Combatant[]) => void,
  onError?: (err: unknown) => void,
): () => void {
  return onSnapshot(
    publicView ? battleViewCol(gameId) : combatantsCol(gameId),
    snap => cb(snap.docs.map(row => {
      const combatant = fromDoc(row.id, row.data());
      return publicView ? playerRow(combatant) : combatant;
    })),
    err => onError?.(err),
  );
}

export function subscribeBattleHistory(
  gameId: string, cb: (records: BattleRecord[]) => void, onError: () => void,
) {
  return onSnapshot(battlesCol(gameId), snap => {
    const records = snap.docs.map(row => {
      const data = row.data({ serverTimestamps: "estimate" });
      const rows: DocumentData[] = Array.isArray(data.combatants) ? data.combatants : [];
      return {
        id: row.id,
        combat: normalizeEncounterState(data.combat),
        combatants: rows.flatMap(c => typeof c?.id === "string" ? [fromDoc(c.id, c)] : []),
        archivedAt: ms(data.archivedAt),
      };
    });
    cb(records.sort((a, b) => b.combat.encounterId - a.combat.encounterId));
  }, onError);
}
