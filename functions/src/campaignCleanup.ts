import { getFirestore, type DocumentReference } from "firebase-admin/firestore";
import { getStorage } from "firebase-admin/storage";
import { logger } from "firebase-functions/v2";
import { HttpsError, onCall, type CallableRequest } from "firebase-functions/v2/https";
import { activeSeatUids } from "./sessionRoster";

// Guided clean-up before `deleteEmptyCampaign`. That function stays the only
// way to delete a campaign and keeps its "empty only" rule; this file reads
// the same conditions it checks and lets the DM clear each one on purpose.
const options = { region: "europe-west1", maxInstances: 5 } as const;
const worldPattern = /^[A-Za-z0-9]{20}$/;
const contentGroups = ["sessionPrep", "entries", "enemies", "encounters", "media"];

function owner(request: CallableRequest) {
  const uid = request.auth?.uid;
  if (!uid || request.auth?.token.email_verified !== true) throw new HttpsError("unauthenticated", "Sign in to manage campaigns.");
  const worldId = request.data?.worldId;
  if (typeof worldId !== "string" || !worldPattern.test(worldId)) throw new HttpsError("invalid-argument", "Choose a campaign.");
  const db = getFirestore();
  return { uid, worldId, db, world: db.doc(`users/${uid}/worlds/${worldId}`), table: db.doc(`campaignTables/${worldId}.${uid}`) };
}

async function existing(world: DocumentReference) {
  if (!(await world.get()).exists) throw new HttpsError("not-found", "This campaign no longer exists.");
}

async function games(db: FirebaseFirestore.Firestore, uid: string, worldId: string) {
  return (await db.collection("games").where("worldId", "==", worldId).where("dmUid", "==", uid).get()).docs;
}

/** Counts what keeps a campaign from being empty, one entry per kind. */
export const campaignCleanupStatus = onCall(options, async request => {
  const { uid, worldId, db, world, table } = owner(request);
  await existing(world);
  const [members, sessions, seat, children] = await Promise.all([
    db.collection("campaignMembers").where("worldId", "==", worldId).where("dmUid", "==", uid).count().get(),
    games(db, uid, worldId), table.get(), world.listCollections(),
  ]);
  const groups = new Set([...contentGroups, ...children.map(child => child.id)]);
  const content: Record<string, number> = {};
  for (const group of groups) {
    const count = (await world.collection(group).count().get()).data().count;
    if (count) content[group] = count;
  }
  return {
    members: members.data().count,
    sessions: sessions.length,
    live: sessions.some(game => game.get("status") === "active") || seat.get("status") === "active",
    // A pointer left without a game still blocks deletion; clearing sessions resets it.
    table: !!(seat.get("gameId") || seat.get("status")),
    content,
  };
});

/** Clears one kind of blocker. Members go through `removeFromCampaign`. */
export const clearCampaignData = onCall(options, async request => {
  const { uid, worldId, db, world, table } = owner(request);
  const kind = request.data?.kind;
  await existing(world);
  if (kind === "sessions") {
    const docs = await games(db, uid, worldId);
    if (docs.some(game => game.get("status") === "active")) throw new HttpsError("failed-precondition", "End the live session first.");
    await db.runTransaction(async tx => {
      const fresh = await Promise.all(docs.map(game => tx.get(game.ref)));
      const pointer = await tx.get(table);
      if (fresh.some(game => game.get("status") === "active")) throw new HttpsError("failed-precondition", "End the live session first.");
      const seats = new Map<string, DocumentReference>();
      for (const game of fresh) for (const id of [uid, ...activeSeatUids(game.data() ?? {})]) seats.set(id, db.doc(`activeGameSeats/${id}`));
      const gameIds = new Set(fresh.map(game => game.id));
      for (const seat of await Promise.all([...seats.values()].map(ref => tx.get(ref)))) {
        if (gameIds.has(seat.get("gameId"))) tx.delete(seat.ref);
      }
      for (const game of fresh) {
        tx.delete(game.ref);
        tx.delete(world.collection("sessionPrep").doc(game.id));
      }
      if (pointer.exists) tx.set(table, { gameId: null, status: null, title: "" });
    });
    for (const game of docs) {
      try { await db.recursiveDelete(game.ref); } catch (error) {
        logger.warn("Session was deleted but child cleanup failed", { gameId: game.id, error: String(error) });
      }
    }
    return { ok: true };
  }
  if (typeof kind !== "string" || !/^[A-Za-z0-9_-]{1,64}$/.test(kind)) throw new HttpsError("invalid-argument", "Choose what to clear.");
  if (kind === "sessionPrep" && (await games(db, uid, worldId)).length) {
    throw new HttpsError("failed-precondition", "Delete the sessions first; their prep goes with them.");
  }
  await db.recursiveDelete(world.collection(kind));
  if (kind === "media") {
    await getStorage().bucket().deleteFiles({ prefix: `users/${uid}/worlds/${worldId}/media/` }).catch(error => {
      logger.warn("Campaign media files were not all removed", { worldId, error: String(error) });
    });
  }
  return { ok: true };
});
