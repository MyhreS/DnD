// Synthetic data only. Exercise both the in-memory library and the Firebase
// client contract without initializing an app or making network requests.
import assert from "node:assert/strict";
import { mock } from "bun:test";
import type { CampaignMedia } from "../src/features/campaignDesk/types";
import { checkMediaHeader, mediaAccept, mediaKind } from "../src/features/campaignDesk/media/lib/mediaFiles";

const maxSize = 250 * 1024 * 1024;
const signatures = {
  "image/jpeg": "\xff\xd8\xff",
  "image/png": "\x89PNG\r\n\x1a\n",
  "image/gif": "GIF89a",
  "image/webp": "RIFF0000WEBP",
  "audio/mp3": "ID3",
  "audio/mpeg": "\xff\xfb",
  "audio/wav": "RIFF0000WAVE",
  "audio/x-wav": "RIFF0000WAVE",
  "audio/mp4": "\x00\x00\x00\x20ftypM4A ",
  "audio/x-m4a": "\x00\x00\x00\x20ftypM4A ",
  "audio/webm": "\x1a\x45\xdf\xa3",
  "audio/ogg": "OggS",
  "video/mp4": "\x00\x00\x00\x20ftypisom",
  "video/webm": "\x1a\x45\xdf\xa3",
  "video/quicktime": "\x00\x00\x00\x20wide",
};
assert.deepEqual(mediaAccept.split(",").sort(), [...Object.keys(signatures), "application/pdf"].sort());
for (const [type, signature] of Object.entries(signatures)) {
  assert.equal(mediaKind(type, maxSize), type.split("/")[0]);
  await checkMediaHeader(new Blob([Buffer.from(signature, "latin1")]), type);
  await assert.rejects(checkMediaHeader(new Blob(["<svg/>"]), type));
  await assert.rejects(checkMediaHeader(new Blob(["<!DOCTYPE html>"]), type));
}
for (const type of ["", "image/svg+xml", "text/html", "image/bmp", "application/octet-stream"]) {
  assert.throws(() => mediaKind(type, 1));
}
for (const size of [maxSize + 1, 0, -1, 1.5, Infinity]) assert.throws(() => mediaKind("image/png", size));

// Documents may be uploaded and read by the DM, but never played on the table.
const pdfType = "application/pdf";
const documentFile = new File(["%PDF-1.7\nfixture\n%%EOF\n"], "Guide.pdf", { type: pdfType });
assert.equal(mediaKind(pdfType, documentFile.size), "pdf");
assert.ok(mediaAccept.includes(pdfType));
for (const size of [maxSize + 1, 0, -1, 1.5, Infinity]) assert.throws(() => mediaKind(pdfType, size));
await checkMediaHeader(documentFile, pdfType);
for (const invalid of ["", "<html>%%EOF", "%PDF-1.5\ntruncated", "%PDF-1.7\n%%EOF\n<html>"]) {
  await assert.rejects(checkMediaHeader(new Blob([invalid]), pdfType));
}

const scope = { uid: "synthetic-dm", worldId: "world", preview: true };
const live = { ...scope, worldId: "W".repeat(20), preview: false };
const file = new File(["RIFF0000WAVE"], "Bell.wav", { type: "audio/wav" });
const objects = new Map<string, File>();
const records = new Map<string, unknown>();
let uid = scope.uid;
let nextId = 0;
let signedInCalls = 0;
let savedWorld = false;
let checkedWorld = false;
let rejectWrite = false;
let rejectDelete = false;
let observers = 0;
let downloads = 0;
const timestamp = { server: true };
const storage = {};
type Ref = { path: string };

mock.module("firebase/auth", () => ({
  getAuth() {
    signedInCalls++;
    return { app: {}, currentUser: { uid } };
  },
}));
mock.module("firebase/firestore", () => ({
  getFirestore: (app: object) => ({ app }),
  collection: (firestore: object, ...parts: string[]) => ({
    firestore, path: parts.join("/"), parent: { path: parts.slice(0, -1).join("/") },
  }),
  async getDocFromServer({ path }: Ref) {
    assert.equal(path, `users/${live.uid}/worlds/${live.worldId}`);
    checkedWorld = savedWorld;
    return { exists: () => savedWorld };
  },
  doc: (parent: Ref, id = String(++nextId).padStart(20, "X")) => ({ ...parent, id, path: parent.path + "/" + id }),
  serverTimestamp: () => timestamp,
  async setDoc({ path }: Ref, fields: object) {
    assert.ok(objects.has(path), "The file must exist before its library entry");
    if (rejectWrite) throw new Error("Rejected write");
    records.set(path, fields);
  },
  async deleteDoc({ path }: Ref) {
    assert.ok(!objects.has(path), "Delete storage first so a failure can be retried");
    if (rejectDelete) throw new Error("Rejected deletion");
    records.delete(path);
  },
  async updateDoc({ path }: Ref, fields: object) {
    assert.deepEqual(Object.keys(fields), ["title"]);
    records.set(path, { ...records.get(path) as object, ...fields });
  },
  onSnapshot({ path }: Ref, next: (value: { docs: object[] }) => void) {
    assert.equal(path, `users/${live.uid}/worlds/${live.worldId}/media`);
    observers++;
    const docs = [...records].map(([key, value]) => ({
      id: key.split("/").at(-1),
      data: () => ({ ...value as object, createdAt: { toMillis: () => 123 } }),
    }));
    next({ docs: [...docs, { id: "A".repeat(20), data: () => ({ kind: "bogus" }) }] });
    return () => { observers--; };
  },
}));
mock.module("firebase/storage", () => ({
  getStorage: () => storage,
  connectStorageEmulator: (...args: unknown[]) => assert.deepEqual(args, [storage, "127.0.0.1", 9199]),
  ref: (_storage: object, path: string) => ({ path }),
  uploadBytesResumable({ path }: Ref, item: File, metadata: object) {
    assert.ok(checkedWorld, "Check the saved campaign on the server before uploading");
    checkedWorld = false;
    assert.deepEqual(metadata, { contentType: "audio/wav", cacheControl: "private, no-store" });
    assert.match(path, /^users\/synthetic-dm\/worlds\/W{20}\/media\/[a-zA-Z0-9]{20}$/);
    // Model a cancellation that races with the last chunk reaching Storage.
    objects.set(path, item);
    const { promise, resolve, reject } = Promise.withResolvers<void>();
    return Object.assign(promise, {
      on: (_event: string, notify: (progress: object) => void) => {
        observers++;
        notify({ bytesTransferred: item.size / 2, totalBytes: item.size });
        resolve();
        return () => { observers--; };
      },
      cancel: () => reject(new DOMException("Cancelled", "AbortError")),
    });
  },
  getBlob({ path }: Ref, maxBytes: number) {
    downloads++;
    const blob = objects.get(path);
    assert.ok(blob);
    assert.equal(maxBytes, blob.size + 1);
    return Promise.resolve(blob.slice(0, maxBytes));
  },
  async deleteObject({ path }: Ref) {
    if (!objects.delete(path)) throw Object.assign(new Error("Already removed"), { code: "storage/object-not-found" });
  },
}));

const api = await import("../src/api/campaignMedia");
let items: CampaignMedia[] = [];
const stop = api.subscribeCampaignMedia(scope, next => { items = next; }, assert.fail);
const add = (target = scope) => api.uploadCampaignMedia(target, file, new AbortController().signal, () => {});
assert.deepEqual(items, []);
await add();
const first = items[0];
assert.equal(first.title, "Bell");
assert.equal((await api.loadCampaignMedia(scope, first)).type, file.type);
for (const other of [{ ...scope, uid: "other" }, { ...scope, worldId: "second" }]) {
  await assert.rejects(api.loadCampaignMedia(other, first));
  await assert.rejects(api.renameCampaignMedia(other, first.id, "Changed", "Forest"));
}
await assert.rejects(api.renameCampaignMedia(scope, first.id, "  "));
await assert.rejects(api.renameCampaignMedia(scope, first.id, "A".repeat(121)));
await assert.rejects(api.renameCampaignMedia(scope, first.id, "Bell", "A".repeat(61)));
await api.renameCampaignMedia(scope, first.id, "  New name  ", "  Forest  ");
assert.equal(items[0].folder, "Forest");
assert.equal(items[0].title, "New name");
await api.deleteCampaignMedia(scope, first.id);
await assert.rejects(api.loadCampaignMedia(scope, first));
assert.deepEqual(items, []);
await api.uploadCampaignMedia(scope, new File([documentFile], "Guide.PDF"), new AbortController().signal, () => {});
assert.equal(items[0].kind, "pdf");
assert.equal((await api.loadCampaignMedia(scope, items[0])).type, pdfType);
stop();
assert.equal(signedInCalls, 0);

await assert.rejects(add({ ...live, worldId: "legacy" }), /saved campaign/);
await assert.rejects(add(live), /Save this campaign/);
assert.equal(nextId, 0);
assert.equal(objects.size, 0);
savedWorld = true;
const abort = new AbortController();
await assert.rejects(api.uploadCampaignMedia(live, file, abort.signal, () => abort.abort()), { name: "AbortError" });
assert.equal(objects.size, 0);
rejectWrite = true;
await assert.rejects(add(live), /Rejected write/);
assert.equal(objects.size, 0);
assert.equal(records.size, 0);
rejectWrite = false;
await add(live);
const [path] = records.keys();
const fields = { title: "Bell", kind: "audio", contentType: file.type, size: file.size, createdAt: timestamp };
assert.deepEqual(records.get(path), fields);
const media = { ...first, id: path.split("/").at(-1)! };
const unsubscribe = api.subscribeCampaignMedia(live, next => { items = next; }, assert.fail);
assert.deepEqual(items, [{ ...media, createdAt: 123 }], "Ignore malformed entries, retain valid metadata");
assert.equal(downloads, 0, "Opening the library must not retrieve private files");
unsubscribe();
assert.equal((await api.loadCampaignMedia(live, media)).type, file.type);
await assert.rejects(api.loadCampaignMedia(live, { ...media, id: "../invalid" }));
uid = "another-dm";
await assert.rejects(api.loadCampaignMedia(live, media));
await assert.rejects(api.deleteCampaignMedia(live, media.id));
assert.equal(downloads, 1, "Reject invalid references and wrong accounts before requesting a blob");
uid = scope.uid;
await api.renameCampaignMedia(live, media.id, "Reprise");
assert.deepEqual(records.get(path), { ...fields, title: "Reprise" });
rejectDelete = true;
await assert.rejects(api.deleteCampaignMedia(live, media.id), /Rejected deletion/);
assert.equal(records.size, 1);
rejectDelete = false;
await api.deleteCampaignMedia(live, media.id);
assert.equal(records.size, 0);
assert.equal(objects.size, 0);
assert.equal(observers, 0);
const docId = "D".repeat(20);
const docPath = path.slice(0, -20) + docId;
const pdf = { id: docId, kind: "pdf" as const, title: "Guide", size: documentFile.size, contentType: pdfType, createdAt: 123 };
objects.set(docPath, documentFile);
records.set(docPath, pdf);
records.set(path, { ...pdf, kind: "image" });
const stopDocuments = api.subscribeCampaignMedia(live, next => { items = next; }, assert.fail);
assert.deepEqual(items, [pdf]);
stopDocuments();
await assert.rejects(api.uploadCampaignMedia(live, new File(["<html/>"], "not.pdf", { type: pdfType }),
  new AbortController().signal, () => {}));
assert.equal((await api.loadCampaignMedia(live, pdf)).type, pdfType);
await assert.rejects(api.loadCampaignMedia(live, { ...pdf, kind: "video" }));
uid = "another-dm";
await assert.rejects(api.loadCampaignMedia(live, pdf));
uid = scope.uid;
const { DisplaySession } = await import("../src/features/campaignDesk/display/lib/session");
const display = new DisplaySession(live);
display.blackout();
display.stop("screen");
assert.equal(display.snapshot().scene, "blackout", "cancelled cues cannot lift a blackout");
display.ready();
assert.equal(display.snapshot().scene, "ready");
const beforeCue = downloads;
for (const channel of ["screen", "ambience", "music", "effect"] as const) {
  display.cue(pdf, channel);
  assert.equal(display.snapshot().host, null);
  assert.equal(display.snapshot().scene, "ready");
  display.queue.add(pdf, channel);
  await display.players[channel].cue(live, pdf, {} as HTMLElement);
}
assert.deepEqual(display.queue.snapshot().items, []);
const queue = display.queue;
const image = { ...first, id: "map", title: "Map", kind: "image" as const, contentType: "image/png" };
queue.add(first, "screen");
queue.add(image, "effect");
assert.deepEqual(queue.snapshot().items, []);
queue.add(first, "music");
queue.add(first, "effect");
queue.add(image, "screen");
const [music, effect, map] = queue.snapshot().items;
assert.notEqual(music.id, effect.id);
queue.move(map.id, -1);
queue.move(map.id, -1);
assert.deepEqual(queue.snapshot().items, [map, music, effect]);
let finish: (ok: boolean) => void = () => assert.fail("No cue was sent");
queue.next((file, channel, done) => {
  assert.equal(channel, "screen");
  assert.deepEqual(file, image);
  finish = done;
});
queue.next(() => assert.fail("Submitting twice must not send two cues."));
queue.move(music.id, -1);
queue.remove(map.id);
assert.deepEqual(queue.snapshot().items, [map, music, effect]);
finish(false);
assert.equal(queue.snapshot().pending, null);
assert.equal(queue.snapshot().items[0], map, "Failed cues stay in place.");
queue.next((_file, _channel, done) => done(true));
assert.deepEqual(queue.snapshot().items, [music, effect]);
queue.remove(music.id);
queue.sync([{ ...first, title: "Renamed" }]);
assert.equal(queue.snapshot().items[0].media.title, "Renamed");
assert.equal(queue.snapshot().items[0].channel, "effect");
display.close();
assert.equal(queue.snapshot().items.length, 1);
assert.equal(new DisplaySession(scope).queue.snapshot().items.length, 0);
queue.add(image, "screen");
queue.next((_file, _channel, done) => { finish = done; });
queue.sync([image]);
assert.equal(queue.snapshot().pending, null);
assert.deepEqual(queue.snapshot().items[0].media, image);
queue.next((_file, _channel, done) => {
  finish(true);
  assert.equal(queue.snapshot().pending, queue.snapshot().items[0].id);
  done(true);
});
assert.equal(queue.snapshot().items.length, 0);
queue.add(image, "screen");
queue.sync([]);
assert.equal(queue.snapshot().items.length, 0);
assert.equal(downloads, beforeCue);
console.log("Campaign media validation, isolation, progress, rollback and deletion passed.");


// Fast-forwarding a late listener must respect pause, looping, and the end
// of a one-shot. A short sound still plays if the byte fetch took a moment.
const { playbackTarget, finalFrame } = await import("../src/features/game/lib/playbackTarget");
const stamp = 12_000;
const track = { stamp, playing: true, position: 2, loop: false };
assert.deepEqual(playbackTarget(track, "music", 10, 15_000, true), { position: 5, finished: false });
assert.deepEqual(playbackTarget({ ...track, playing: false }, "screen", 10, 20_000, true), { position: 2, finished: false });
assert.deepEqual(playbackTarget({ ...track, loop: true }, "ambience", 4, 19_000, true), { position: 1, finished: false });
assert.deepEqual(playbackTarget({ ...track, position: 0 }, "effect", 1, 15_000, true), { position: 0, finished: false });
assert.deepEqual(playbackTarget(track, "effect", 5, 20_000, true), { position: 5, finished: true });
assert.deepEqual(playbackTarget(track, "screen", 12, 7_000, false), { position: 2, finished: false });

assert.equal(finalFrame(.05), 0);
assert.deepEqual(playbackTarget(track, "screen", 10, 32_000, true), { position: 9.92, finished: true });
assert.deepEqual(playbackTarget({ ...track, position: 10, playing: false }, "screen", 10, 32_000, true),
  { position: 9.92, finished: true });

// The bytes can arrive on either side of the TV's final cue update.
assert.deepEqual(playbackTarget(track, "screen", 10, 19_960, true), { position: 9.92, finished: true });
assert.deepEqual(playbackTarget({ ...track, position: 9.96, playing: false }, "screen", 10, 19_960, true),
  { position: 9.92, finished: false });
assert.deepEqual(playbackTarget({ ...track, position: 0 }, "screen", .05, stamp, true),
  { position: 0, finished: false });
assert.equal(playbackTarget(track, "music", 10, 19_960, true).finished, false);

const sent: { id: string; channel: string; cue: Record<string, unknown> | null }[] = [];
mock.module("../src/api/tablePresentation", () => ({
  channels: ["screen", "music", "ambience", "effect"],
  sendToTable: async (id: string, channel: string, cue: Record<string, unknown> | null) => {
    sent.push({ id, channel, cue });
  },
}));
const { LiveTable } = await import("../src/features/campaignDesk/display/lib/liveTable");
const liveTable = new LiveTable("opening", () => assert.fail("Unexpected publish error"));
const unshare = display.share(liveTable);
display.queue.add(first, "music");
display.editDraft("Secret draft");
display.cue(pdf, "screen");
assert.equal(sent.length, 0, "Joining, drafts, queued items and DM documents stay private");
liveTable.handout("The bell rang");
assert.deepEqual(Object.keys(sent[0].cue!).sort(), ["kind", "nonce", "text"]);
const musicTrack = display.players.music;
liveTable.present("music", first, musicTrack);
assert.equal(sent[1].channel, "music");
const original = sent[1].cue!;
assert.equal(original.fileId, first.id);
for (const key of ["title", "folder", "createdAt", "url", "path"]) assert.equal(key in original, false);
musicTrack.volume(25);
musicTrack.volume(65);
musicTrack.mute();
await new Promise(resolve => setTimeout(resolve, 120));
assert.equal(sent.length, 3);
assert.equal(sent[2].cue?.nonce, original.nonce);
assert.equal(sent[2].cue?.volume, 65);
assert.equal(sent[2].cue?.muted, true);
display.blackout();
assert.deepEqual(sent.at(-1), { id: "opening", channel: "screen", cue: null });
musicTrack.volume(40);
unshare();
musicTrack.volume(45);
await new Promise(resolve => setTimeout(resolve, 120));
assert.equal(sent.length, 4, "A delayed adjustment cannot cross into another game");
console.log("Remote playback, queue privacy, channel controls and session isolation passed.");

// Player handouts share the same private, manual queue, but unlike library
// records each copy is frozen at the time the DM adds it.
const { audienceFor } = await import("../src/features/campaignDesk/display/lib/audience");
assert.equal(audienceFor(false, false), "Opens TV");
assert.equal(audienceFor(true, false), "TV only");
assert.equal(audienceFor(false, true), "Live hunters");
assert.equal(audienceFor(true, true), "TV + live hunters");
const handouts = new DisplaySession(scope);
const story = handouts.queue;
story.addHandout("   ");
story.addHandout("x".repeat(50_001));
assert.equal(story.snapshot().items.length, 0);
handouts.editDraft("The tower falls at dawn.");
story.addHandout(handouts.getDraft());
handouts.editDraft("Private revision");
story.add(image, "screen");
story.addHandout("Last call");
story.sync([image]);
assert.deepEqual(story.snapshot().items.map(item => item.media.kind), ["handout", "image", "handout"]);
story.sync([]);
assert.deepEqual(story.snapshot().items.map(item => item.media.title), ["The tower falls at dawn.", "Last call"]);
assert.doesNotMatch(JSON.stringify(story.snapshot()), /Private revision/);
const prior = sent.length;
Object.defineProperty(globalThis, "document", { configurable: true, value: { hidden: false } });
try {
  story.next(handouts.cue);
  assert.equal(story.snapshot().items.length, 2, "A missing popup must leave the handout in place");
  assert.equal(story.snapshot().pending, null);
  handouts.remote({ isConnected: true } as HTMLElement);
  const detach = handouts.share(new LiveTable("remote", () => assert.fail("Unexpected remote failure")));
  assert.equal(sent.length, prior, "A new audience must not automatically receive a queued handout");
  story.next(handouts.cue);
  assert.equal(story.snapshot().items.length, 1);
  assert.equal(sent.length, prior + 1);
  assert.deepEqual(Object.keys(sent.at(-1)!.cue!).sort(), ["kind", "nonce", "text"]);
  assert.equal(sent.at(-1)!.cue!.text, "The tower falls at dawn.");
  assert.equal(handouts.snapshot().text, "The tower falls at dawn.");
  handouts.ready();
  assert.equal(handouts.snapshot().scene, "ready");
  assert.deepEqual(sent.at(-1), { id: "remote", channel: "screen", cue: null });
  assert.equal(story.snapshot().items.length, 1, "Clearing the picture must preserve queued items");
  detach();
} finally {
  Reflect.deleteProperty(globalThis, "document");
}
console.log("Handout copies, audience labels, remote-only sharing and failed popup recovery passed.");
