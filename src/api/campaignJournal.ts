import {
  collection,
  doc,
  onSnapshot,
  runTransaction,
  serverTimestamp,
  type DocumentData,
} from "firebase/firestore";
import { auth, db } from "@/lib/firebase";
import type { CampaignScope } from "@/features/campaignDesk/types";
import {
  entryText,
  sameEntry,
  validEntry,
  type JournalEntry,
} from "@/features/campaignDesk/journal/lib/entries";

function entries({ uid, worldId, preview }: CampaignScope) {
  if (preview || auth.currentUser?.uid !== uid ||
      [uid, worldId].some(part => !part || part === "." || part === ".." || part.includes("/"))) {
    throw new Error("Invalid journal scope.");
  }
  return collection(db, "users", uid, "worlds", worldId, "entries");
}

function fromDocument(id: string, data: DocumentData): JournalEntry | null {
  if (typeof data.createdAt?.toMillis !== "function" || typeof data.updatedAt?.toMillis !== "function") return null;
  const createdAt = data.createdAt.toMillis();
  const updatedAt = data.updatedAt.toMillis();
  if (!validEntry(data) || !Number.isFinite(createdAt) || !Number.isFinite(updatedAt)) {
    return null;
  }
  return { id, ...entryText(data), createdAt, updatedAt };
}

/** Only confirmed snapshots can mark a draft saved or populate an export. */
export function watchJournal(
  scope: CampaignScope,
  next: (items: JournalEntry[], incomplete: boolean) => void,
  fail: () => void,
) {
  return onSnapshot(entries(scope), { includeMetadataChanges: true }, snapshot => {
    if (snapshot.metadata.hasPendingWrites || snapshot.metadata.fromCache) return;
    // A damaged record must not lock the DM out of every other page.
    const items = snapshot.docs.map(item => fromDocument(item.id, item.data())).filter(item => item !== null);
    next(items, items.length !== snapshot.docs.length);
  }, fail);
}

/** Add all entries in one commit. Each ID belongs to a freshly created draft,
 * never the file. Rules also require createdAt to be immutable on updates. */
export async function addJournalEntries(scope: CampaignScope, items: JournalEntry[]) {
  const target = entries(scope);
  await runTransaction(db, transaction => {
    for (const item of items) {
      if (!validEntry(item)) throw new Error("Invalid journal entry.");
      transaction.set(doc(target, item.id), {
        ...entryText(item),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    return Promise.resolve();
  });
}

/** Editing on a second device must never silently replace a newer version.
 * Deleting uses the same check against the version the DM confirmed. */
export async function changeJournalEntry(
  scope: CampaignScope,
  original: JournalEntry,
  replacement: JournalEntry | null,
) {
  const ref = doc(entries(scope), original.id);
  await runTransaction(db, async transaction => {
    const snapshot = await transaction.get(ref);
    const current = snapshot.exists() ? fromDocument(snapshot.id, snapshot.data()) : null;
    if (!current || !sameEntry(original, current)) {
      throw new Error("Journal entry has changed.");
    }
    if (replacement === null) {
      transaction.delete(ref);
    } else {
      if (!validEntry(replacement)) throw new Error("Invalid journal entry.");
      transaction.update(ref, { ...entryText(replacement), updatedAt: serverTimestamp() });
    }
  });
}
