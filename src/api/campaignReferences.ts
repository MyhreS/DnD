import { getAuth } from "firebase/auth";
import { Bytes, doc, getDocFromServer, getFirestore } from "firebase/firestore";
import type { CampaignScope } from "@/features/campaignDesk/types";
import { empty, type Catalogue } from "@/features/campaignDesk/reference/model";

// Owner-only catalogue. Media are opaque document IDs, never download URLs.
export async function readReferences({ uid, worldId, preview }: CampaignScope): Promise<Catalogue> {
  if (preview || worldId === "legacy") return empty;
  const auth = getAuth();
  if (auth.currentUser?.uid !== uid || !/^[A-Za-z0-9]{20}$/.test(worldId)) throw Error("No campaign");
  const snap = await getDocFromServer(doc(getFirestore(auth.app), "users", uid, "worlds", worldId));
  if (auth.currentUser?.uid !== uid) throw Error("Account changed");
  if (!snap.exists()) return empty;
  const catalogue = snap.get("referenceCatalogue");
  if (catalogue == null) return empty;
  if (!(catalogue instanceof Bytes)) throw Error("Invalid catalogue");
  const compressed = new Blob([new Uint8Array(catalogue.toUint8Array())]);
  const stream = compressed.stream().pipeThrough(new DecompressionStream("gzip"));
  const data: Catalogue = await new Response(stream).json();
  if (auth.currentUser?.uid !== uid) throw Error("Account changed");
  if (!Array.isArray(data.items) || !Array.isArray(data.albums) || !Array.isArray(data.imports) ||
      !data.links || typeof data.links !== "object") throw Error("Unreadable catalogue");
  return data;
}
