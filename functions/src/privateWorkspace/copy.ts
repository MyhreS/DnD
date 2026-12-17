import { isDeepStrictEqual } from "node:util";
import { FieldValue, type DocumentReference } from "firebase-admin/firestore";
import { db, session, type Settings } from "./auth";
import { book, campaign, checkOwner, edition, policy, type Owner } from "./campaign";
import { entryAt, fileChunks, parseManifest, releaseRoot, verifiedPayload, type Manifest } from "./files";
import { mapImages, validReference } from "./state";

const budget = 6 * 1024 * 1024;
const stateRef = () => db().doc("privateWorkspaceData/reference");
export const campaignState = () => book().collection("data").doc("live");
const unavailable = () => new Error("Unavailable");

function validSnapshot(data?: FirebaseFirestore.DocumentData) {
  if (!data) return { revision: 0, state: null };
  if (!Number.isSafeInteger(data.revision) || data.revision < 0 || !validReference(data.state)
    || JSON.stringify(data.state).length > 256 * 1024) throw unavailable();
  return { revision: data.revision, state: data.state };
}

async function copyFile(root: DocumentReference, target: DocumentReference, manifest: Manifest, path: string) {
  const entry = entryAt(manifest, path);
  const source = entry.sourceRelease ? releaseRoot(entry.sourceRelease) : root;
  const blocks = await verifiedPayload(source, path, entry);
  const refs = fileChunks(target, path, entry);
  let batch = db().batch();
  let size = 0;
  for (const [i, bytes] of blocks.entries()) {
    if (size + bytes.length > budget) {
      await batch.commit();
      batch = db().batch();
      size = 0;
    }
    batch.set(refs[i], { bytes });
    size += bytes.length;
  }
  await batch.commit();
  // Read the copy through the same integrity check used to serve it. Ignore
  // sourceRelease on this side. Copies never depend on older source payloads.
  await verifiedPayload(target, path, entry);
}

async function stage(root: DocumentReference, target: DocumentReference, release: string) {
  const source = await root.get();
  const text: unknown = source.get("manifest");
  const manifest = parseManifest(text, release);
  const paths = Object.keys(manifest).sort();
  if (entryAt(manifest, "index.html").type !== "text/html") throw unavailable();
  const cursor = await db().runTransaction(async tx => {
    const existing = await tx.get(target);
    if (!existing.exists) {
      tx.create(target, { manifest: text, verified: 0 });
      return 0;
    }
    const n = existing.get("verified");
    if (existing.get("manifest") !== text || !Number.isSafeInteger(n) || n < 0 || n > paths.length) throw unavailable();
    return n as number;
  });

  // Keep each request small enough to retry after a disconnect. The server
  // chooses the next group. No resource names or payloads go to the caller.
  let size = 0;
  let end = cursor;
  while (end < paths.length && end - cursor < 12) {
    const entry = entryAt(manifest, paths[end]);
    if (end > cursor && size + entry.bytes > budget) break;
    size += entry.bytes;
    end++;
  }
  await Promise.all(paths.slice(cursor, end).map(path => copyFile(root, target, manifest, path)));
  const verified = await db().runTransaction(async tx => {
    const current = await tx.get(target);
    if (current.get("manifest") !== text) throw unavailable();
    if (current.get("verified") === cursor) tx.update(target, { verified: end });
    return current.get("verified") === cursor ? end : current.get("verified");
  });
  return { verified, count: paths.length, manifest };
}

function checkImages(state: unknown, manifest: Manifest) {
  mapImages(state, path => {
    if (path && !entryAt(manifest, path.slice(5)).type.startsWith("image/")) throw unavailable();
    return path;
  });
}

/** The protected origin can initialize the collection during either normal
 * owner sign-in. Both paths require Google and the existing password proof. */
export async function copyStep(identity: Owner, config: Settings, cookie: string | undefined) {
  const destination = await campaign(identity, true);
  if (destination.ready) return { ready: true, percent: 100 };
  const { uid } = identity.token;
  const root = releaseRoot(config.release);
  const target = edition(uid, destination.id, config.release);
  const { verified, count, manifest } = await stage(root, target, config.release);
  if (verified !== count) return { ready: false, percent: Math.floor(verified * 100 / count) };

  // Publish once, and only after a read-back of the reference edits as well
  // as every file. Concurrent requests cannot replace an already edited copy.
  const snapshot = validSnapshot((await stateRef().get()).data());
  checkImages(snapshot.state, manifest);
  const staged = target.collection("reference").doc("snapshot");
  await db().runTransaction(async tx => {
    const binding = await tx.get(book());
    if (binding.get("ready") !== false) return;
    if (binding.get("uid") !== uid || binding.get("worldId") !== destination.id) throw unavailable();
    if (!isDeepStrictEqual(validSnapshot((await tx.get(stateRef())).data()), snapshot)) throw unavailable();
    tx.set(staged, snapshot);
  });
  const current = await session(cookie);
  if (current.token.uid !== uid) throw unavailable();
  await db().runTransaction(async tx => {
    await checkOwner(tx, current);
    const [binding, setup, source, original, copy, files] = await Promise.all([
      tx.get(book()), tx.get(policy()), tx.get(db().doc("privateWorkspaceSettings/current")),
      tx.get(stateRef()), tx.get(staged), tx.get(target),
    ]);
    if (binding.get("uid") !== uid || binding.get("worldId") !== destination.id ||
        setup.get("enabled") !== true || setup.get("title") !== destination.title) throw unavailable();
    if (binding.get("ready") === true) return;
    if (source.get("enabled") !== true || source.get("release") !== config.release ||
      source.get("origin") !== config.origin || files.get("verified") !== count ||
      !isDeepStrictEqual(parseManifest(files.get("manifest"), config.release), manifest) ||
      !isDeepStrictEqual(copy.data(), snapshot) || !isDeepStrictEqual(validSnapshot(original.data()), snapshot)) throw unavailable();
    tx.create(campaignState(), snapshot);
    tx.delete(staged);
    tx.update(book(), { ready: true, release: config.release, verifiedAt: FieldValue.serverTimestamp() });
  });
  return { ready: true, percent: 100 };
}
