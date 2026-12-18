import { addDoc, collection, limit, onSnapshot, orderBy, query, serverTimestamp } from "firebase/firestore";
import { auth, db } from "@/lib/firebase";

export interface ChatPost {
  id: string;
  authorUid: string;
  text: string;
  createdAt: number;
}

function feed(uid: string, gameId: string) {
  if (!uid || auth.currentUser?.uid !== uid || !gameId || gameId.includes("/")) {
    throw new Error("No current session.");
  }
  return collection(db, "games", gameId, "chat");
}

export function watchChat(uid: string, gameId: string, receive: (messages: ChatPost[], fromCache?: boolean) => void, fail: () => void) {
  const recent = query(feed(uid, gameId), orderBy("createdAt", "desc"), limit(80));
  return onSnapshot(recent, { includeMetadataChanges: true }, (snapshot) => {
    // Don't project a pending, rejected or cached message onto the table.
    if (snapshot.metadata.fromCache) return receive([], true);
    receive(snapshot.docs.flatMap((row) => {
      const data = row.data();
      const createdAt = data.createdAt?.toMillis?.();
      if (row.metadata.hasPendingWrites || !Number.isFinite(createdAt) ||
          typeof data.authorUid !== "string" || typeof data.text !== "string") return [];
      return [{ id: row.id, authorUid: data.authorUid, createdAt, text: data.text }];
    }).reverse());
  }, fail);
}

export async function postChat(uid: string, gameId: string, value: string) {
  const text = value.trim();
  if (!text || text.length > 1000) throw new Error("Use 1 to 1000 characters.");
  await addDoc(feed(uid, gameId), { authorUid: uid, text, createdAt: serverTimestamp() });
}
