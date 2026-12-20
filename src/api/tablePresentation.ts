import {
  collection, deleteDoc, doc, onSnapshot, serverTimestamp, setDoc, writeBatch,
} from "firebase/firestore";
import { app, auth, db } from "@/lib/firebase";
import type { CueChannel } from "@/features/campaignDesk/types";
import { checkMediaHeader, mediaKind } from "@/features/campaignDesk/media/lib/mediaFiles";

// Three layers: the screen (image or film), looping music and a voice or
// sound effect over it. Leftover "ambience" from older desks is ignored.
export const channels = ["screen", "music", "effect"] as const;
export interface MediaCue {
  kind: "audio" | "video" | "image";
  nonce: string;
  fileId: string;
  contentType: string;
  size: number;
  position: number;
  volume: number;
  muted: boolean;
  loop: boolean;
  playing: boolean;
  /** Music only: lower it while the film or voice has sound. */
  duck?: boolean;
}

export type Cue = MediaCue | { kind: "handout"; nonce: string; text: string };
export type ReceivedCue = Cue & { stamp: number };
export type PresentationFeed = Partial<Record<CueChannel, ReceivedCue>>;

export function sendToTable(gameId: string, channel: CueChannel, cue: Cue | null, starting = false) {
  const output = doc(db, "games", gameId, "presentation", channel);
  const data = cue && { ...cue, stamp: serverTimestamp() };
  if (channel === "music" && (starting || !data)) {
    // Retire old sounds in the same update for Hunters still using an older
    // client. Volume, seek and pause only touch the current track.
    const batch = writeBatch(db);
    batch.delete(doc(output.parent, "ambience"));
    if (data) batch.set(output, data);
    else batch.delete(output);
    return batch.commit();
  }
  return data ? setDoc(output, data) : deleteDoc(output);
}

export function watchTable(gameId: string, receive: (feed: PresentationFeed) => void, fail: () => void) {
  const outputs = collection(db, "games", gameId, "presentation");
  return onSnapshot(outputs, { includeMetadataChanges: true }, snapshot => {
    // Wait for the server to confirm this seat and this session. Never play a
    // previous session's cached sound while opening a resumed game.
    if (snapshot.metadata.fromCache || snapshot.metadata.hasPendingWrites) return;
    const feed: PresentationFeed = {};
    for (const row of snapshot.docs) {
      const channel = channels.find(key => key === row.id);
      const data = row.data();
      if (!channel || typeof data.stamp?.toMillis !== "function") continue;
      feed[channel] = { ...data as Cue, stamp: data.stamp.toMillis() };
    }
    receive(feed);
  }, fail);
}

// Each chunk must still be the live cue. The browser never sees a Storage
// path, long-lived download token, DM library or server-supplied URL.
const chunkSize = 6 * 1024 * 1024;
export async function receiveTableMedia(gameId: string, channel: CueChannel,
  cue: Pick<MediaCue, "kind" | "fileId" | "nonce" | "size" | "contentType">, signal: AbortSignal) {
  const user = auth.currentUser;
  if (!user || !["image", "audio", "video"].includes(cue.kind)
    || mediaKind(cue.contentType, cue.size) !== cue.kind) throw new Error("Unavailable media");
  const project = app.options.projectId;
  const url = import.meta.env.DEV && import.meta.env.VITE_FIREBASE_EMULATORS === "1"
    ? "http://127.0.0.1:5001/" + project + "/europe-west1/tableMedia"
    : "https://europe-west1-" + project + ".cloudfunctions.net/tableMedia";
  const parts: Blob[] = [];
  for (let offset = 0; offset < cue.size; offset += chunkSize) {
    signal.throwIfAborted();
    if (user !== auth.currentUser) throw new Error("Session changed");
    const response = await fetch(url, {
      method: "POST", signal, cache: "no-store", credentials: "omit", redirect: "error", referrerPolicy: "no-referrer",
      headers: { "Content-Type": "application/json", Authorization: "Bearer " + await user.getIdToken() },
      body: JSON.stringify({ gameId, channel, nonce: cue.nonce, offset }),
    });
    if (!response.ok) throw new Error("Media changed");
    const part = await response.blob();
    if (part.size !== Math.min(chunkSize, cue.size - offset)) throw new Error("Incomplete media");
    parts.push(part);
  }
  const file = new Blob(parts, { type: cue.contentType });
  await checkMediaHeader(file, cue.contentType);
  return file;
}
