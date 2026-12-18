import { collection, doc, getCountFromServer, onSnapshot, orderBy, query } from "firebase/firestore";
import { prepareCampaign } from "./campaignAccess";
import { auth, db } from "@/lib/firebase";

export interface SavedWorld {
  id: string;
  name: string;
  joinCode?: string;
}

function worlds(uid: string) {
  if (!uid || uid !== auth.currentUser?.uid) throw new Error("Sign in again to open your campaigns.");
  return collection(db, "users", uid, "worlds");
}

/** Count the two unopened chapters without downloading their notes or files. */
export async function countPreparations(uid: string, worldId: string) {
  if (!worldId || worldId.includes("/")) throw new Error("Choose a campaign.");
  const owned = worlds(uid);
  const [journal, media] = await Promise.all(["entries", "media"].map(async chapter =>
    (await getCountFromServer(collection(owned, worldId, chapter))).data().count,
  ));
  return { journal, media };
}

export function watchWorlds(uid: string, next: (worlds: SavedWorld[]) => void, fail: () => void) {
  if (uid !== auth.currentUser?.uid) {
    fail();
    return () => {};
  }
  return onSnapshot(query(worlds(uid), orderBy("createdAt", "desc")), (snapshot) => {
    next(snapshot.docs.map((item) => ({ id: item.id, name: String(item.data().name), joinCode: item.data().joinCode })));
  }, fail);
}

export async function createWorld(uid: string, title: string) {
  const name = title.trim();
  if (!name || name.length > 80) throw new Error("Use a campaign name of 1 to 80 characters.");
  const world = doc(worlds(uid));
  await prepareCampaign({ worldId: world.id, name });
  return world.id;
}
