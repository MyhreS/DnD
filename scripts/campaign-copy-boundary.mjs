import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { runInNewContext } from "node:vm";
import { campaignCopyBrowser } from "./campaign-copy-browser.mjs";
import { campaignLinkBrowser } from "./campaign-link-browser.mjs";

const hash = value => createHash("sha256").update(value).digest("hex");
const marker = "SYNTHETIC_PRIVATE_CANARY_7f19";
const contains = value => JSON.stringify(value).includes(marker);
const ownerEmail = "myhrefjeld@gmail.com";
const state = { version: 3, npcEdits: {}, creatureArt: {}, customItems: [] };

export async function testCopy({ db, auth, call, google, prefix, gm, admin, player, password, origin, firestoreBase }) {
  assert.equal(process.env.GCLOUD_PROJECT, "demo-protected");
  assert.equal(process.env.FIREBASE_AUTH_EMULATOR_HOST, "127.0.0.1:9099");
  assert.equal(process.env.FIRESTORE_EMULATOR_HOST, "127.0.0.1:8080");
  const book = db.doc("privateCampaignBooks/current");
  const setup = db.doc("privateCampaignSetup/current");
  const sourceState = db.doc("privateWorkspaceData/reference");
  const settings = db.doc("privateWorkspaceSettings/current");
  const oldSettings = (await settings.get()).data();
  const oldState = (await sourceState.get()).data();
  const grant = actor => db.doc("privateWorkspaceGrants/" + actor.uid);
  const access = async (user, data = null) => {
    const response = await fetch(prefix + "/getCampaignCompanion", {
      method: "POST",
      headers: { "Content-Type": "application/json", ...(user ? { Authorization: "Bearer " + user.idToken } : {}) },
      body: JSON.stringify({ data }),
    });
    const result = (await response.json()).result;
    assert.ok(!contains(result));
    return result;
  };
  const unavailable = async response => {
    assert.equal(response.status, 404);
    assert.equal((await response.text()) === "Not available.", true);
    assert.match(response.headers.get("cache-control"), /private, no-store/);
  };
  const copy = cookie => call("/api/book/prepare", { cookie, method: "POST", body: {}, headers: { "X-Workspace-Action": "prepare" } });
  const absent = { available: false };
  const owner = await google(ownerEmail);
  const superadmin = await google("simonmyhre1@gmail.com");
  const typo = await google("myhrefjell@gmail.com");
  const actors = [undefined, superadmin, typo, gm, admin, player];
  const paths = ["/continue", "/api/book/session", "/api/book/runtime", "/api/book/art", "/api/book/page", "/api/book/state",
    "/book/", "/book/index.html", "/book/unknown", "/book/assets/unknown.png"];
  const title = "Fictional tide <made-up> & ink";
  await setup.set({ enabled: true, title });
  for (const actor of [...actors, owner]) assert.deepEqual(await access(actor), absent);
  const ownerGrant = { uid: owner.uid, email: ownerEmail, role: "gm", enabled: true, sessionVersion: "fixture-first" };
  for (const override of [{ uid: gm.uid }, { enabled: false }, { email: "myhrefjell@gmail.com" }]) {
    await grant(owner).set({ ...ownerGrant, ...override });
    assert.deepEqual(await access(owner), absent);
  }
  await grant(owner).set(ownerGrant);
  const unlocked = await call("/api/unlock", { user: owner, method: "POST", body: { password, create: true } });
  assert.equal(unlocked.status, 200);
  const cookie = unlocked.headers.get("set-cookie").split(";")[0];
  const open = path => call(path, { cookie });
  await setup.update({ enabled: false });
  assert.deepEqual(await access(owner), absent);
  assert.ok(!(await (await open("/runtime.js")).text()).includes("/api/book/prepare"));
  await unavailable(await copy(cookie));
  await setup.update({ enabled: true });
  assert.deepEqual(await access(owner, { worldId: "forged" }), absent);
  assert.equal((await book.get()).exists, false);
  // An existing private login can initialize the campaign before the first
  // DM menu visit. No role, URL or operation is selected in the browser.
  for (const actor of [gm, admin]) {
    const script = await (await call("/runtime.js", { cookie: actor.cookie })).text();
    assert.ok(!script.includes("/api/book/prepare"));
  }
  await campaignCopyBrowser({ call, origin, cookie, title, marker, original: true });
  const installed = await book.get();
  assert.equal(installed.get("ready"), true);
  assert.equal(installed.get("uid"), owner.uid);
  assert.ok(!(await (await open("/runtime.js")).text()).includes("/api/book/prepare"));
  assert.deepEqual((await sourceState.get()).data(), oldState);
  // Reset just the demo collection to rehearse a second first login through
  // the new desk. Keep the existing world and verify that it gets reused.
  await db.recursiveDelete(book);
  const [first, again] = await Promise.all([access(owner), access(owner)]);
  assert.equal(first.available, true);
  assert.equal(first.worldId, installed.get("worldId"));
  assert.deepEqual(Object.keys(first).sort(), ["available", "url", "worldId"]);
  assert.equal(first.url, origin + "/#campaign");
  assert.equal(first.worldId, again.worldId);
  const worlds = db.doc("users/" + owner.uid).collection("worlds");
  assert.equal((await worlds.get()).size, 1);
  const world = worlds.doc(first.worldId);
  assert.equal((await world.get()).get("name"), title);
  assert.deepEqual(await world.listCollections(), []);
  assert.ok(!contains((await world.get()).data()));
  const customToken = await auth.createCustomToken(owner.uid);
  const response = await fetch("http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:signInWithCustomToken?key=fake", {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ token: customToken, returnSecureToken: true }),
  });
  const custom = await response.json();
  assert.deepEqual(await access({ idToken: custom.idToken }), absent);
  for (const path of paths) await unavailable(await call(path, { user: owner }));
  const collection = await open("/continue");
  assert.equal(collection.status, 200);
  const html = await collection.text();
  assert.ok(!contains(html) && html.includes("&lt;made-up&gt; &amp; ink") && html.includes("<progress"));
  assert.doesNotMatch(html, /Copy and verify|Bring over|id="copy"/);
  assert.match(collection.headers.get("content-security-policy"), /frame-ancestors 'none'/);
  for (const path of ["/book/", "/api/book/state"]) await unavailable(await open(path));
  for (const options of [{ headers: {} }, { headers: { Origin: "https://other.example", "X-Workspace-Action": "prepare" } },
    { headers: { "X-Workspace-Action": "prepare" }, body: { release: "spoofed" } },
    { headers: { "X-Workspace-Action": "prepare" }, body: { confirm: true } }]) {
    await unavailable(await call("/api/book/prepare", { cookie, method: "POST", body: {}, ...options }));
  }
  await unavailable(await call("/api/book/copy", { cookie, method: "POST", body: { confirm: true }, headers: { "X-Workspace-Action": "copy" } }));
  // Build a synthetic release with previous-release reuse, multiple blocks,
  // relative and absolute URLs, reference edits and more than one page.
  const releaseRoot = id => db.collection("privateWorkspaceReleases").doc(id);
  const imagePath = "assets/" + hash("fixture") + ".png";
  const image = Buffer.from([137,80,78,71,13,10,26,10]);
  const resources = {
    "index.html": ["text/html", '<html><head><script src="/app/entry.js"></script></head><body>' + marker + '</body></html>'],
    "entry.js": ["text/javascript", 'window.fixture=["/app/view/","/api/state"];'],
    "view/index.html": ["text/html", "<html><head></head><body></body></html>"],
    [imagePath]: ["image/png", image],
  };
  // Three batches. Resume the first checkpoint in the real browser and
  // verify that it advances through every remaining batch without a click.
  for (let i = 0; i < 26; i++) resources["data" + i + ".json"] = ["application/json", JSON.stringify({ id: i })];
  const manifest = {};
  const blobs = [];
  const reused = hash("independent-older-source");
  for (const [path, [type, value]] of Object.entries(resources)) {
    const buffer = Buffer.from(value);
    const parts = path === "index.html" ? [buffer.subarray(0, 4), buffer.subarray(4)] : [buffer];
    manifest[path] = { bytes: buffer.length, chunks: parts.length, type, sha256: hash(buffer),
      ...(path === imagePath ? { sourceRelease: reused } : {}) };
    parts.forEach((bytes, i) => blobs.push({ path, bytes, i }));
  }
  const text = JSON.stringify(manifest), release = hash(text);
  const chunk = (root, path, i) => root.collection("files").doc(hash(path)).collection("chunks").doc(String(i).padStart(3, "0"));
  await releaseRoot(release).set({ manifest: text });
  await Promise.all(blobs.map(({ path, bytes, i }) => chunk(releaseRoot(manifest[path].sourceRelease ?? release), path, i).set({ bytes })));
  await settings.update({ release });
  const edited = { ...state, npcEdits: { Aster: { secret: marker, story: "Keep /app/ intact", image: "/app/" + imagePath,
    motivation: "/app/assets/" + hash("Only a quotation") + ".png" } },
    customItems: [{ id: "1", name: "Shell", category: "Unique Items", rules: ["Listen"] }] };
  await sourceState.set({ state: edited, revision: 5 });
  const payload = chunk(releaseRoot(reused), imagePath, 0);
  await payload.set({ bytes: Buffer.from("damaged") });
  await unavailable(await copy(cookie));
  assert.equal((await book.get()).get("ready"), false);
  assert.equal((await book.collection("editions").get()).size, 1);
  await unavailable(await open("/book/"));
  await payload.set({ bytes: image });
  const continued = await copy(cookie);
  assert.equal(continued.status, 200);
  const partial = await continued.json();
  assert.ok(partial.ready === false && partial.percent > 0 && partial.percent < 100);
  await unavailable(await open("/book/"));
  await unavailable(await open("/api/book/state"));
  const counters = (await book.collection("limits").get()).docs;
  assert.equal(counters.length, 2);
  for (const counter of counters) {
    await counter.ref.update({ count: 1200 });
    await unavailable(await copy(cookie));
    assert.equal((await book.get()).get("ready"), false);
    await counter.ref.update({ until: 0 });
  }
  await grant(owner).update({ enabled: false });
  await unavailable(await copy(cookie));
  await grant(owner).update({ enabled: true });
  await campaignCopyBrowser({ call, origin, cookie, title, marker, finish: async () => {
    const result = await copy(cookie);
    assert.equal(result.status, 200);
    assert.deepEqual(await result.json(), { ready: true, percent: 100 });
  } });
  assert.equal((await book.get()).get("ready"), true);
  const entry = await open("/book/");
  assert.equal(entry.status, 200);
  assert.match(entry.headers.get("cache-control"), /private, no-store/);
  const content = await entry.text();
  assert.ok(contains(content) && content.includes('/api/book/runtime') && content.includes('/book/entry.js'));
  const script = await (await open("/book/entry.js")).text();
  assert.ok(script.includes("/book/view/") && script.includes("/api/book/state"));
  // The destination must keep working even when the previous source disappears.
  await payload.delete();
  const mirrored = await open("/book/" + imagePath);
  assert.equal(mirrored.status, 200);
  assert.ok(Buffer.from(await mirrored.arrayBuffer()).equals(image));
  await payload.set({ bytes: image });
  const read = await (await open("/api/book/state")).json();
  assert.equal(read.revision, 5);
  assert.ok(contains(read));
  assert.equal(read.state.npcEdits.Aster.image, "/book/" + imagePath);
  assert.equal(read.state.npcEdits.Aster.story, "Keep /app/ intact");
  const write = (cookie, revision, body, originOverride = origin) => call("/api/book/state", { cookie, method: "PUT", body,
    headers: { "X-Workspace-Action": "save", "If-Match": String(revision), Origin: originOverride } });
  const next = { ...read.state, customItems: [] };
  await unavailable(await write(cookie, 5, next, "https://other.example"));
  await unavailable(await write(cookie, 5, { ...next, extra: 1 }));
  assert.equal((await write(cookie, 5, next)).status, 200);
  assert.equal((await write(cookie, 5, next)).status, 409);
  assert.equal((await copy(cookie)).status, 200);
  assert.equal((await (await open("/api/book/state")).json()).revision, 6);
  assert.equal((await (await open("/api/state")).json()).revision, 5);
  assert.ok((await sourceState.get()).get("state").customItems.length === 1);
  assert.ok(!contains((await world.get()).data()));
  assert.deepEqual(await world.listCollections(), []);
  for (const path of ["/book/assets/bad", "/book/?source=forged", "/api/book/state?name=anything"]) await unavailable(await open(path));
  for (const actor of actors) {
    assert.deepEqual(await access(actor), absent);
    for (const path of paths) await unavailable(await call(path, { cookie: actor?.cookie, user: actor }));
    await unavailable(await copy(actor?.cookie));
    await unavailable(await write(actor?.cookie, 6, next));
  }
  const version = (await book.collection("editions").get()).docs[0].id;
  for (const actor of [...actors, owner]) {
    const headers = actor ? { Authorization: "Bearer " + actor.idToken } : {};
    for (const path of ["privateCampaignSetup", setup.path, "privateCampaignBooks", book.path, book.path + "/data/live",
      book.path + "/editions", book.path + "/editions/" + version, book.path + "/editions/" + version + "/files/" + hash(imagePath) + "/chunks/000"]) {
      const response = await fetch(firestoreBase + "/" + path, { headers });
      assert.equal(response.status, 403);
      assert.ok(!contains(await response.text()));
    }
  }
  const runtime = await (await open("/api/book/runtime")).text();
  assert.ok(runtime.includes("/api/book/session") && runtime.includes("/api/book/state") && runtime.includes("/book/view/"));
  const page = await (await open("/api/book/page")).text();
  runInNewContext(page, { location: { pathname: "/continue" }, document: { querySelector: () => null } });
  await setup.update({ enabled: false });
  await unavailable(await open("/book/"));
  await setup.update({ enabled: true });
  await auth.updateUser(owner.uid, { emailVerified: false });
  await unavailable(await open("/book/"));
  await auth.updateUser(owner.uid, { emailVerified: true, disabled: true });
  await unavailable(await open("/api/book/state"));
  await auth.updateUser(owner.uid, { disabled: false });
  assert.equal((await open("/book/")).status, 200);
  await campaignLinkBrowser({ db, owner, player, title, origin, marker, signedOut: async isOwner => {
    const changed = (await grant(owner).get()).get("sessionVersion") !== ownerGrant.sessionVersion;
    assert.equal(changed, isOwner, "Logout should revoke only the caller's private session");
    if (!isOwner) { assert.equal((await open("/book/")).status, 200); return; }
    await unavailable(await open("/book/"));
    await unavailable(await open("/api/book/state"));
    await unavailable(await open("/app/"));
  } });
  await grant(owner).update({ sessionVersion: "fixture-revoked" });
  await unavailable(await open("/book/"));
  await unavailable(await write(cookie, 6, next));
  await unavailable(await copy(cookie));
  await settings.set(oldSettings);
  await sourceState.set(oldState);
  console.log("Verified authenticated copy, interruption, isolation, denial matrix, edit conflicts and independent resources.");
}
