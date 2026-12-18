import { getAuth } from "firebase/auth";
import { doc, getFirestore, onSnapshot, runTransaction, serverTimestamp } from "firebase/firestore";
import type { CampaignScope } from "@/features/campaignDesk/types";
import { readMaterials, type Material } from "@/features/campaignDesk/prep/lib/materials";

function prepDocument({ uid, worldId, preview }: CampaignScope, sessionId: string) {
  const auth = getAuth();
  if (preview || !uid || uid.includes("/") || auth.currentUser?.uid !== uid ||
      !/^[a-zA-Z0-9]{20}$/.test(worldId) || !/^[\w-]{1,128}$/.test(sessionId)) {
    throw Error("Invalid session.");
  }
  return doc(getFirestore(auth.app), "users", uid, "worlds", worldId, "sessionPrep", sessionId);
}

export function watchSessionPrep(
  scope: CampaignScope, sessionId: string,
  receive: (items: Material[], revision: number) => void, fail: () => void,
) {
  return onSnapshot(prepDocument(scope, sessionId), { includeMetadataChanges: true }, snapshot => {
    if (snapshot.metadata.fromCache || snapshot.metadata.hasPendingWrites) return;
    if (!snapshot.exists()) return receive([], 0);
    const { items, revision } = snapshot.data();
    const list = readMaterials(items);
    if (!list || !Number.isSafeInteger(revision) || revision < 1) return fail();
    receive(list, revision);
  }, fail);
}

/** Compare against the revision used to build the new order, including on a
 * transaction retry. Offline and stale clients cannot overwrite newer prep. */
export async function writeSessionPrep(
  scope: CampaignScope, sessionId: string, revision: number, items: Material[],
) {
  const ref = prepDocument(scope, sessionId);
  return runTransaction(ref.firestore, async tx => {
    const before = await tx.get(ref);
    if ((before.exists() ? before.get("revision") : 0) !== revision) return false;
    tx.set(ref, { items, revision: revision + 1, updatedAt: serverTimestamp() });
    return true;
  });
}
