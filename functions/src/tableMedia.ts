import { getAuth } from "firebase-admin/auth";
import { getFirestore } from "firebase-admin/firestore";
import { getStorage } from "firebase-admin/storage";
import { onRequest } from "firebase-functions/v2/https";
import { recordId } from "./sessionRoster";

const channels = new Set(["screen", "music", "ambience", "effect"]);
const maxChunk = 6 * 1024 * 1024;

// Never hand out a Storage token or grant a player access to the DM's bucket.
// Each bounded response checks attendance and the currently presented cue,
// including when a large film needs another chunk.
export const tableMedia = onRequest({
  region: "europe-west1", cors: true, maxInstances: 5, concurrency: 12, memory: "512MiB",
}, async (req, res) => {
  res.set("Cache-Control", "private, no-store");
  res.set("X-Content-Type-Options", "nosniff");
  const deny = (status = 403) => { res.status(status).end(); };
  if (req.method !== "POST") return deny(405);
  const token = req.headers.authorization?.match(/^Bearer (\S+)$/)?.[1];
  if (!token) return deny(401);
  const user = await getAuth().verifyIdToken(token).catch(() => null);
  if (!user || !user.email_verified) return deny(401);
  const { gameId, channel, nonce, offset } = req.body ?? {};
  if (!recordId(gameId) || !channels.has(channel) || !recordId(nonce) ||
      !Number.isSafeInteger(offset) || offset < 0 || offset % maxChunk !== 0) return deny(400);
  const db = getFirestore();
  try {
    const ref = db.collection("games").doc(gameId);
    const [session, cue] = await db.getAll(ref, ref.collection("presentation").doc(channel));
    const game = session.data();
    const track = cue.data();
    if (game?.status !== "active" || game.campaignId !== null || !recordId(game.dmUid)
      || !/^[A-Za-z0-9]{20}$/.test(game.worldId) || !Array.isArray(game.participantUids)
      || !game.participantUids.includes(user.uid) || !track || track.nonce !== nonce
      || !["image", "video", "audio"].includes(track.kind) || !/^[A-Za-z0-9]{20}$/.test(track.fileId)
      || !Number.isSafeInteger(track.size) || track.size > 250 * 1024 * 1024 || offset >= track.size) return deny();
    const file = getStorage().bucket().file(`users/${game.dmUid}/worlds/${game.worldId}/media/${track.fileId}`);
    const [metadata] = await file.getMetadata();
    if (Number(metadata.size) !== track.size || metadata.contentType !== track.contentType
      || !metadata.contentType?.startsWith(track.kind + "/")) return deny();
    const end = Math.min(offset + maxChunk, track.size) - 1;
    const [bytes] = await file.download({ start: offset, end, validation: false, decompress: false });
    if (bytes.length !== end - offset + 1) return deny(409);
    res.type("application/octet-stream").send(bytes);
  } catch {
    deny(503);
  }
});
