// Synthetic data only. Exercise both the in-memory library and the Firebase
// client contract without initializing an app or making network requests.
import assert from "node:assert/strict";
import { mock } from "bun:test";
import type { CampaignMedia } from "../src/features/campaignDesk/types";
import { checkMediaHeader, mediaAccept, mediaKind, startAction } from "../src/features/campaignDesk/media/lib/mediaFiles";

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
  writeBatch: () => assert.fail("Unexpected batch while managing the library"),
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
const { SessionScreenController } = await import("../src/features/campaignDesk/display/lib/session");
const sessionScreen = new SessionScreenController(live);
sessionScreen.ready();
assert.equal(sessionScreen.snapshot().scene, "ready");
const beforeCue = downloads;
for (const channel of ["screen", "music"] as const) {
  sessionScreen.cue(pdf, channel);
  assert.equal(sessionScreen.snapshot().host, null);
  assert.equal(sessionScreen.snapshot().scene, "ready");
  await sessionScreen.players[channel].cue(live, pdf, {} as HTMLElement);
}
const image = { ...first, id: "map", title: "Map", kind: "image" as const, contentType: "image/png" };
sessionScreen.cue(first, "screen");
sessionScreen.cue(image, "music");
assert.equal(sessionScreen.snapshot().host, null);
assert.equal(downloads, beforeCue);
console.log("Campaign media validation, isolation, progress, rollback and deletion passed.");


// Fast-forwarding a late listener must respect pause, looping, and the end
// of a one-shot. A short sound still plays if the byte fetch took a moment.
const { playbackTarget, finalFrame } = await import("../src/features/game/lib/playbackTarget");
const stamp = 12_000;
const track = { stamp, playing: true, position: 2, loop: false };
assert.deepEqual(playbackTarget(track, "music", 10, 15_000, true), { position: 5, finished: false });
assert.deepEqual(playbackTarget({ ...track, playing: false }, "screen", 10, 20_000, true), { position: 2, finished: false });
assert.deepEqual(playbackTarget({ ...track, loop: true }, "music", 4, 19_000, true), { position: 1, finished: false });
assert.deepEqual(playbackTarget({ ...track, position: 0 }, "music", 1, 15_000, true), { position: 0, finished: false });
assert.deepEqual(playbackTarget(track, "music", 5, 20_000, true), { position: 5, finished: true });
assert.deepEqual(playbackTarget(track, "screen", 12, 7_000, false), { position: 2, finished: false });

assert.equal(finalFrame(.05), 0);
assert.deepEqual(playbackTarget(track, "screen", 10, 32_000, true), { position: 9.92, finished: true });
assert.deepEqual(playbackTarget({ ...track, position: 10, playing: false }, "screen", 10, 32_000, true),
  { position: 9.92, finished: true });

// The bytes can arrive on either side of the session screen's final cue update.
assert.deepEqual(playbackTarget(track, "screen", 10, 19_960, true), { position: 9.92, finished: true });
assert.deepEqual(playbackTarget({ ...track, position: 9.96, playing: false }, "screen", 10, 19_960, true),
  { position: 9.92, finished: false });
assert.deepEqual(playbackTarget({ ...track, position: 0 }, "screen", .05, stamp, true),
  { position: 0, finished: false });
assert.equal(playbackTarget(track, "music", 10, 19_960, true).finished, false);

// Use the real presentation writer and listener over a synthetic store. A
// legacy desk may have left two extra audio cues when this player connects.
type Output = { id: string; channel: string };
type Outbound = Record<string, unknown>;
const sent: (Output & { cue: Outbound | null })[] = [];
const commits: string[][] = [];
const removed: string[] = [];
function record({ id, channel }: Output, cue: Outbound | null) {
  if (channel === "ambience" || channel === "effect") {
    assert.equal(cue, null);
    removed.push(channel);
    return;
  }
  const clean = cue && { ...cue };
  if (clean) {
    assert.equal(clean.stamp, timestamp);
    delete clean.stamp;
  }
  sent.push({ id, channel, cue: clean });
}
mock.module("../src/lib/firebase", () => ({ db: {}, app: {}, auth: {} }));
mock.module("firebase/firestore", () => ({
  serverTimestamp: () => timestamp,
  doc(parent: { id?: string }, ...parts: string[]) {
    const id = parent.id ?? parts[1];
    return { parent: { id }, id, channel: parts.at(-1) };
  },
  setDoc: async (ref: Output, cue: Outbound) => record(ref, cue),
  deleteDoc: async (ref: Output) => record(ref, null),
  writeBatch() {
    const actions: [Output, Outbound | null][] = [];
    return {
      delete: (ref: Output) => actions.push([ref, null]),
      set: (ref: Output, cue: Outbound) => actions.push([ref, cue]),
      async commit() {
        commits.push(actions.map(([ref]) => ref.channel));
        actions.forEach(([ref, cue]) => record(ref, cue));
      },
    };
  },
  collection: () => ({}),
  onSnapshot(_ref: object, _options: object, receive: (value: object) => void) {
    const docs = ["screen", "music", "ambience", "effect"].map(id => ({
      id, data: () => ({ kind: id === "screen" ? "image" : "audio", stamp: { toMillis: () => 10 } }),
    }));
    receive({ docs, metadata: {} });
    return () => {};
  },
}));
const { watchSessionScreen } = await import("../src/api/sessionScreen");
let heard: string[] = [];
const detachFeed = watchSessionScreen("opening", feed => { heard = Object.keys(feed); }, assert.fail);
assert.deepEqual(heard, ["screen", "music"], "A returning Hunter hears video and audio and ignores old ambience and voice");
detachFeed();
const { LiveSessionScreen } = await import("../src/features/campaignDesk/display/lib/liveSessionScreen");
const liveSessionScreen = new LiveSessionScreen("opening", () => assert.fail("Unexpected publish error"));
const unshare = sessionScreen.share(liveSessionScreen);
sessionScreen.cue(pdf, "screen");
assert.equal(sent.length, 0, "Joining and DM documents stay private");
liveSessionScreen.handout("The bell rang");
assert.deepEqual(Object.keys(sent[0].cue!).sort(), ["kind", "nonce", "text"]);
const musicTrack = sessionScreen.players.music;
liveSessionScreen.present("music", first, musicTrack);
assert.equal(sent[1].channel, "music");
assert.deepEqual(commits, [["ambience", "effect", "music"]], "Starting audio retires old ambience and voice docs");
assert.deepEqual(removed, ["ambience", "effect"]);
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
assert.equal(commits.length, 1, "A volume change only updates the current track");
musicTrack.volume(15);
liveSessionScreen.present("music", { ...first, id: "replacement" }, musicTrack);
await new Promise(resolve => setTimeout(resolve, 120));
assert.equal(sent.length, 4, "A replaced sound cannot send its delayed volume change");
assert.equal(sent.at(-1)?.cue?.fileId, "replacement");
assert.notEqual(sent.at(-1)?.cue?.nonce, original.nonce);
sessionScreen.stopAudio();
assert.deepEqual(sent.at(-1), { id: "opening", channel: "music", cue: null });
assert.deepEqual(commits.at(-1), ["ambience", "effect", "music"]);
liveSessionScreen.present("music", first, musicTrack);
sessionScreen.ready();
assert.deepEqual(sent.at(-1), { id: "opening", channel: "screen", cue: null });
const countBeforeDetach = sent.length;
musicTrack.volume(40);
unshare();
musicTrack.volume(45);
await new Promise(resolve => setTimeout(resolve, 120));
assert.equal(sent.length, countBeforeDetach, "A delayed adjustment cannot cross into another game");
console.log("Remote playback, channel controls and session isolation passed.");

const { audienceFor } = await import("../src/features/campaignDesk/display/lib/audience");
assert.equal(audienceFor(false, false), "Opens session screen");
assert.equal(audienceFor(true, false), "Session screen only");
assert.equal(audienceFor(false, true), "Live hunters");
assert.equal(audienceFor(true, true), "Session screen + live hunters");
const handouts = new SessionScreenController(scope);
assert.equal(handouts.show("handout", "  "), false);
assert.equal(handouts.show("handout", "x".repeat(50_001)), false);
const prior = sent.length;
Object.defineProperty(globalThis, "document", { configurable: true, value: { hidden: false } });
try {
  assert.equal(handouts.show("handout", "No popup"), false);
  handouts.remote({ isConnected: true } as HTMLElement);
  const detach = handouts.share(new LiveSessionScreen("remote", () => assert.fail("Unexpected remote failure")));
  assert.equal(sent.length, prior, "Connecting must never publish a handout");
  assert.equal(handouts.show("handout", "The tower falls at dawn."), true);
  assert.equal(sent.length, prior + 1);
  assert.deepEqual(Object.keys(sent.at(-1)!.cue!).sort(), ["kind", "nonce", "text"]);
  assert.equal(sent.at(-1)!.cue!.text, "The tower falls at dawn.");
  assert.equal(handouts.snapshot().text, "The tower falls at dawn.");
  handouts.ready();
  assert.equal(handouts.snapshot().scene, "ready");
  assert.deepEqual(sent.at(-1), { id: "remote", channel: "screen", cue: null });
  detach();
} finally {
  Reflect.deleteProperty(globalThis, "document");
}
console.log("Handout limits, audience labels, remote-only sharing and failed popup recovery passed.");

assert.equal(startAction({ kind: "pdf" }), null);
assert.equal(startAction({ kind: "video" })?.channel, "screen");
assert.equal(startAction({ kind: "image" })?.channel, "screen");
for (const folder of ["Ambience", " Effects ", "SFX", "Music", "A storm", undefined]) {
  const audio = { ...first, folder };
  assert.deepEqual(startAction(audio), { label: "Play", channel: "music" });
}

const { hasSoundtrack } = await import("../src/lib/audio/videoSound");
const box = (text: string) => new Blob(["....ftypisom", text, "...."]);
assert.equal(await hasSoundtrack(box("hdlr\0\0\0\0\0\0\0\0vide")), false, "A picture-only MP4 is silent");
assert.equal(await hasSoundtrack(box("hdlr\0\0\0\0\0\0\0\0videhdlr\0\0\0\0\0\0\0\0soun")), true, "An MP4 sound handler");
assert.equal(await hasSoundtrack(new Blob(["\x1aE\xdf\xa3 V_VP8 A_OPUS"])), true, "A WebM audio codec");
const tail = new Uint8Array(9 * 1024 * 1024);
tail.set(new TextEncoder().encode("hdlr\0\0\0\0\0\0\0\0soun"), tail.length - 100);
assert.equal(await hasSoundtrack(new Blob([tail])), true, "The MP4 index at the end of a long film");
// Real files, encoded by ffmpeg: a picture-only H.264 film and one with AAC.
{
  const { spawnSync } = await import("node:child_process");
  const { mkdtempSync, readFileSync, rmSync } = await import("node:fs");
  const { tmpdir } = await import("node:os");
  const { join } = await import("node:path");
  if (spawnSync("ffmpeg", ["-version"]).status !== 0) {
    console.warn("ffmpeg is not installed: skipped the encoded silent/sound video check.");
  } else {
    const dir = mkdtempSync(join(tmpdir(), "video-sound-"));
    const encode = (name: string, args: string[]) => {
      const out = join(dir, name);
      const run = spawnSync("ffmpeg", ["-loglevel", "error", "-y", "-f", "lavfi", "-i", "color=c=black:s=32x32:d=1",
        ...args, "-c:v", "libx264", "-pix_fmt", "yuv420p", out]);
      assert.equal(run.status, 0, String(run.stderr));
      return new Blob([readFileSync(out)], { type: "video/mp4" });
    };
    try {
      const silent = encode("silent.mp4", []);
      const sound = encode("sound.mp4", ["-f", "lavfi", "-i", "sine=d=1", "-shortest", "-c:a", "aac"]);
      const fast = encode("silent-faststart.mp4", ["-movflags", "+faststart"]);
      assert.equal(await hasSoundtrack(silent), false, "An encoded MP4 without audio is silent");
      assert.equal(await hasSoundtrack(fast), false, "A fast-start MP4 without audio is silent");
      assert.equal(await hasSoundtrack(sound), true, "An encoded MP4 with AAC has sound");
      // Uploads record it, so the library can mark a silent video up front.
      let films: CampaignMedia[] = [];
      const shelf = { ...scope, worldId: "films" };
      const unsubscribe = api.subscribeCampaignMedia(shelf, next => { films = next; }, assert.fail);
      const put = (blob: Blob, name: string) => api.uploadCampaignMedia(shelf, new File([blob], name, { type: "video/mp4" }),
        new AbortController().signal, () => {});
      await put(silent, "Rain.mp4");
      await put(sound, "Bells.mp4");
      assert.equal(films.find(film => film.title === "Rain")?.sound, false, "A silent upload is marked");
      assert.equal(films.find(film => film.title === "Bells")?.sound, true, "An upload with sound is marked");
      const rain = films.find(film => film.title === "Rain")!;
      await api.noteMediaSound(shelf, rain.id, true);
      assert.equal(films.find(film => film.id === rain.id)?.sound, true, "A later check updates the mark");
      for (const film of films) await api.deleteCampaignMedia(shelf, film.id);
      unsubscribe();
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  }
}
console.log("Video soundtrack detection passed.");
