import {
  addDoc,
  collection,
  deleteField,
  doc,
  onSnapshot,
  serverTimestamp,
  updateDoc,
  writeBatch,
  type DocumentData,
  type Timestamp,
} from "firebase/firestore";
import { db } from "@/lib/firebase";
import type { EnemyStats, EnemyTemplate } from "@/types";

function enemiesCol(uid: string, worldId?: string | null) {
  if (!uid || uid.includes("/")) throw new Error("Missing owner.");
  if (worldId == null || worldId === "legacy") return collection(db, "users", uid, "enemies");
  if (!worldId || worldId.includes("/")) throw new Error("Invalid campaign.");
  return collection(db, "users", uid, "worlds", worldId, "enemies");
}

function ms(value: unknown): number {
  if (typeof value === "number") return value;
  if (value && typeof (value as Timestamp).toMillis === "function") return (value as Timestamp).toMillis();
  return 0;
}

function fromDoc(id: string, data: DocumentData): EnemyTemplate {
  return {
    id,
    name: String(data.name ?? "Enemy"),
    initiative: Number(data.initiative ?? 0),
    ac: typeof data.ac === "number" ? data.ac : null,
    maxHp: typeof data.maxHp === "number" ? Math.max(1, data.maxHp) : null,
    note: typeof data.note === "string" ? data.note : null,
    hideHp: data.hideHp === true,
    hideStats: data.hideStats === true,
    archived: data.archived === true,
    createdAt: ms(data.createdAt),
    updatedAt: ms(data.updatedAt),
  };
}

export function subscribeEnemyTemplates(
  uid: string,
  onValue: (templates: EnemyTemplate[], tactics: ReadonlyMap<string, string>) => void,
  onError?: (error: unknown) => void,
  worldId?: string | null,
): () => void {
  return onSnapshot(enemiesCol(uid, worldId), (snapshot) => {
    // The session picker and combatants receive only the original template shape.
    const tactics = new Map<string, string>();
    const templates = snapshot.docs.map((item) => {
      const data = item.data();
      if (typeof data.tactics === "string" && data.tactics) tactics.set(item.id, data.tactics);
      return fromDoc(item.id, data);
    });
    onValue(templates.sort((a, b) => a.name.localeCompare(b.name) || b.updatedAt - a.updatedAt), tactics);
  }, onError);
}

function newEnemy(stats: EnemyStats, tactics?: string | null) {
  return {
    ...stats,
    ...(tactics ? { tactics } : {}),
    archived: false,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
}

export async function createEnemyTemplate(
  uid: string,
  stats: EnemyStats,
  worldId?: string | null,
  tactics?: string | null,
): Promise<string> {
  const created = await addDoc(enemiesCol(uid, worldId), newEnemy(stats, tactics));
  return created.id;
}

/** A failed copy leaves no partial selection in the destination campaign. */
export async function copyEnemyTemplates(
  uid: string,
  worldId: string,
  entries: { stats: EnemyStats; tactics?: string }[],
): Promise<string[]> {
  if (!worldId || worldId === "legacy") throw new Error("Choose a saved campaign for these copies.");
  const destination = enemiesCol(uid, worldId);
  const batch = writeBatch(db);
  const ids = entries.map(({ stats, tactics }) => {
    const ref = doc(destination);
    batch.set(ref, newEnemy(stats, tactics));
    return ref.id;
  });
  await batch.commit();
  return ids;
}

export async function updateEnemyTemplate(
  uid: string,
  id: string,
  patch: Partial<EnemyStats> & { archived?: boolean },
  worldId?: string | null,
  tactics?: string | null,
): Promise<void> {
  if (!id || id.includes("/")) throw new Error("Invalid enemy.");
  await updateDoc(doc(enemiesCol(uid, worldId), id), {
    ...patch,
    // Old opt-in flags mean nothing under the visible-by-default model.
    revealHp: deleteField(),
    revealStats: deleteField(),
    // A partial edit from the existing session dialog must leave tactics alone.
    ...(tactics !== undefined ? { tactics } : {}),
    updatedAt: serverTimestamp(),
  });
}
