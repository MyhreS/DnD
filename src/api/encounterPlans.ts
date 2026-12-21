import { collection, doc, onSnapshot, runTransaction, serverTimestamp } from "firebase/firestore";
import { auth, db } from "@/lib/firebase";
import type { CampaignScope } from "@/features/campaignDesk/types";
import {
  validEncounter, type EncounterDraft, type EncounterPlan,
} from "@/features/campaignDesk/battles/lib/encounters";

function directory({ preview, uid, worldId }: CampaignScope) {
  if (preview || auth.currentUser?.uid !== uid || !/^[A-Za-z0-9]{20}$/.test(worldId)) throw Error("Unavailable");
  return collection(db, "users", uid, "worlds", worldId, "encounters");
}

export function watchPlans(scope: CampaignScope, receive: (plans: EncounterPlan[]) => void, fail: () => void) {
  return onSnapshot(directory(scope), { includeMetadataChanges: true }, snapshot => {
    if (snapshot.metadata.fromCache || snapshot.metadata.hasPendingWrites) return;
    const rows: EncounterPlan[] = [];
    for (const entry of snapshot.docs) {
      const data = entry.data();
      const { revision, updatedAt } = data;
      if (!Number.isSafeInteger(revision) || revision < 1 || !updatedAt?.toMillis || !validEncounter(data)) {
        fail();
        return;
      }
      rows.push({
        id: entry.id, title: data.title, notes: data.notes, slots: data.slots,
        revision, updatedAt: updatedAt.toMillis(),
      });
    }
    receive(rows.sort((a, b) => b.updatedAt - a.updatedAt));
  }, fail);
}

export async function writePlan(scope: CampaignScope, current: EncounterPlan | null, draft: EncounterDraft | null) {
  if (draft && !validEncounter(draft)) throw Error("Invalid encounter");
  const plans = directory(scope);
  const ref = current ? doc(plans, current.id) : doc(plans);
  await runTransaction(db, async tx => {
    const before = await tx.get(ref);
    if (current ? before.data()?.revision !== current.revision : before.exists()) throw Error("Changed");
    if (draft) {
      tx.set(ref, {
        title: draft.title.trim(), notes: draft.notes,
        slots: draft.slots.map(({ enemyId, targetId, hidden }) => ({ enemyId, targetId, ...(hidden && { hidden: true }) })),
        revision: (current?.revision ?? 0) + 1, updatedAt: serverTimestamp(),
      });
    } else if (current) tx.delete(ref);
  });
  return ref.id;
}
