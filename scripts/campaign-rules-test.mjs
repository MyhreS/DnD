// Synthetic only. Refuse to initialize either SDK without the local suite.
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { initializeApp as adminApp } from "firebase-admin/app";
import { getAuth as adminAuth } from "firebase-admin/auth";
import { getFirestore as adminDb } from "firebase-admin/firestore";
import { initializeApp } from "firebase/app";
import { connectAuthEmulator, getAuth, signInWithEmailAndPassword } from "firebase/auth";
import {
  addDoc, collection, connectFirestoreEmulator, deleteDoc, doc, getDocFromServer, getDocsFromServer,
  getFirestore, serverTimestamp, setDoc, updateDoc, writeBatch,
} from "firebase/firestore";
import { connectFunctionsEmulator, getFunctions, httpsCallable } from "firebase/functions";
import { connectStorageEmulator, deleteObject, getBytes, getStorage, listAll, ref, uploadBytes } from "firebase/storage";

const projectId = "demo-campaign-desk";
assert.equal(process.env.GCLOUD_PROJECT, projectId);
for (const [env, port] of [["FIREBASE_AUTH_EMULATOR_HOST", 9099], ["FIRESTORE_EMULATOR_HOST", 8080], ["FIREBASE_STORAGE_EMULATOR_HOST", 9199]]) {
  assert.equal(process.env[env], "127.0.0.1:" + port, "Run with the demo campaign emulator suite.");
}
const admin = adminApp({ projectId });
const fixtures = adminDb(admin);
const config = { projectId, apiKey: "demo", storageBucket: projectId + ".appspot.com" };
const denied = (operation) => assert.rejects(operation, (e) => ["permission-denied", "storage/unauthorized", "storage/unauthenticated"].includes(e.code));

async function client(uid, verified = true) {
  const app = initializeApp(config, uid);
  const auth = getAuth(app);
  const db = getFirestore(app);
  const storage = getStorage(app);
  const functions = getFunctions(app, "europe-west1");
  connectAuthEmulator(auth, "http://127.0.0.1:9099", { disableWarnings: true });
  connectFirestoreEmulator(db, "127.0.0.1", 8080);
  connectFunctionsEmulator(functions, "127.0.0.1", 5001);
  connectStorageEmulator(storage, "127.0.0.1", 9199);
  storage.maxUploadRetryTime = 3000;
  if (uid !== "guest") {
    const email = uid + "@example.invalid";
    const password = randomUUID();
    await adminAuth(admin).createUser({ uid, email, emailVerified: verified, password });
    await signInWithEmailAndPassword(auth, email, password);
  }
  return {
    uid, db,
    file: (path) => ref(storage, path),
    at: (path) => doc(db, path),
    list: (path) => getDocsFromServer(collection(db, path)),
    get: (path) => getDocFromServer(doc(db, path)),
    call: (name, data) => httpsCallable(functions, name)(data).then((result) => result.data),
  };
}

async function run() {
  const [dm, player, other, pending, guest] = await Promise.all([
    client("dm"), client("player"), client("other"), client("pending", false), client("guest"),
  ]);
  const worlds = "users/dm/worlds";
  const world = await addDoc(collection(dm.db, worlds), { name: "Test campaign", createdAt: serverTimestamp() });
  const { id: worldId, path } = world;
  assert.equal((await dm.list(worlds)).size, 1);
  await denied(setDoc(dm.at(worlds + "/wrong-id"), { name: "Test", createdAt: serverTimestamp() }));
  await denied(addDoc(collection(dm.db, worlds), { name: " ", createdAt: serverTimestamp() }));
  await denied(updateDoc(world, { name: "Changed" }));
  await denied(deleteDoc(world));
  await denied(addDoc(collection(pending.db, "users/pending/worlds"), { name: "Test", createdAt: serverTimestamp() }));
  const entry = { title: "The sealed gate", kind: "scene", handout: "Approach the tower", notes: "Private preparation",
    pinned: false, createdAt: serverTimestamp(), updatedAt: serverTimestamp() };
  const page = dm.at(path + "/entries/" + randomUUID());
  await setDoc(page, entry);
  await updateDoc(page, { notes: "a".repeat(160000), updatedAt: serverTimestamp() });
  await denied(updateDoc(page, { handout: "x".repeat(2001), updatedAt: serverTimestamp() }));
  await denied(setDoc(dm.at("users/dm/worlds/MissingWorld12345678/entries/entry"), entry));
  const monster = await addDoc(collection(dm.db, path + "/enemies"), {
    name: "Unknown", maxHp: null, ac: 12, note: "Hidden", tactics: "Ambush", revealHp: false,
    revealStats: false, initiative: 2, archived: false, createdAt: serverTimestamp(), updatedAt: serverTimestamp(),
  });
  await updateDoc(monster, { tactics: "x".repeat(12000), updatedAt: serverTimestamp() });
  await denied(updateDoc(monster, { tactics: "x".repeat(12001), updatedAt: serverTimestamp() }));
  await denied(updateDoc(monster, { note: "x".repeat(241), updatedAt: serverTimestamp() }));
  await updateDoc(monster, { archived: true, updatedAt: serverTimestamp() });
  await denied(updateDoc(monster, { maxHp: 0, updatedAt: serverTimestamp() }));
  await denied(deleteDoc(monster));
  const encounters = collection(dm.db, path + "/encounters");
  const plan = { title: "Ambush", notes: "Behind the arch", slots: [{ enemyId: monster.id, targetId: null }],
    revision: 1, updatedAt: serverTimestamp() };
  const matchup = await addDoc(encounters, plan);
  await denied(addDoc(encounters, { ...plan, slots: [] }));
  await denied(addDoc(encounters, { ...plan, slots: Array(41).fill(plan.slots[0]) }));
  await denied(updateDoc(matchup, { notes: "Stale", updatedAt: serverTimestamp() }));
  await updateDoc(matchup, { notes: "New plan", revision: 2, updatedAt: serverTimestamp() });
  await denied(updateDoc(matchup, { revision: 2, updatedAt: serverTimestamp() }));

  const media = doc(collection(dm.db, path + "/media"));
  const bytes = Uint8Array.from([137, 80, 78, 71]);
  const options = { contentType: "image/png", cacheControl: "private, no-store" };
  const upload = (actor, file, extra) => uploadBytes(actor.file(file), bytes, { ...options, ...extra });
  const file = dm.file(media.path);
  await upload(dm, media.path);
  assert.deepEqual(new Uint8Array(await getBytes(file, bytes.length)), bytes);
  await denied(upload(dm, media.path));
  await denied(upload(dm, path + "/media/name.png"));
  await denied(upload(dm, doc(collection(dm.db, path + "/media")).path, { contentType: "image/svg+xml" }));
  await denied(upload(dm, doc(collection(dm.db, path + "/media")).path, { customMetadata: { extra: "no" } }));
  await denied(listAll(dm.file(path + "/media")));
  await setDoc(media, { title: "The tower", contentType: options.contentType, kind: "image",
    size: bytes.length, createdAt: serverTimestamp() });
  await updateDoc(media, { title: "The gate", folder: "Towers" });
  await denied(updateDoc(media, { folder: "x".repeat(61) }));
  await denied(updateDoc(media, { size: 100 }));
  const guide = doc(collection(dm.db, path + "/media"));
  const pdf = { title: "Rules", kind: "pdf", contentType: "application/pdf", size: bytes.length };
  const pdfBytes = new TextEncoder().encode("%PDF-1.7\nfixture\n%%EOF\n");
  await uploadBytes(dm.file(guide.path), pdfBytes, { contentType: pdf.contentType });
  await denied(setDoc(guide, { ...pdf, kind: "image", createdAt: serverTimestamp() }));
  await denied(setDoc(guide, { ...pdf, contentType: "text/html", createdAt: serverTimestamp() }));
  await setDoc(guide, { ...pdf, size: pdfBytes.length, createdAt: serverTimestamp() });
  assert.ok((await dm.get(guide.path)).exists());
  assert.deepEqual(new Uint8Array(await getBytes(dm.file(guide.path))), pdfBytes);
  await updateDoc(guide, { title: "Changed", folder: "Rules" });
  await denied(updateDoc(guide, { kind: "image", contentType: "image/png" }));
  await denied(upload(other, doc(collection(dm.db, path + "/media")).path, { contentType: pdf.contentType }));
  console.log("Campaign, journal, bestiary and media validation passed.");

  for (const actor of [other, player, pending, guest]) {
    await denied(actor.list(worlds));
    await denied(actor.get(path));
    for (const item of [page, monster, matchup, media, guide]) {
      await denied(actor.get(item.path));
      await denied(setDoc(actor.at(item.path), entry));
    }
    await denied(getBytes(actor.file(media.path)));
    await denied(getBytes(actor.file(guide.path)));
    await denied(deleteObject(actor.file(media.path)));
    await denied(upload(actor, doc(collection(dm.db, path + "/media")).path));
  }
  for (const actor of [dm, other, player, pending, guest]) {
    const key = "privateCampaignBooks/current";
    await denied(actor.get(key));
    await denied(actor.list("privateCampaignBooks"));
    await denied(setDoc(actor.at(key), { ready: true }));
    await denied(getBytes(actor.file(key + "/resource")));
    await denied(upload(actor, key + "/resource"));
    await denied(listAll(actor.file(key)));
  }
  console.log("Unrelated, player, unverified and signed-out access denied.");

  const create = (actor, campaign = worldId) => actor.call("createStandaloneGameSession", {
    dmName: "Host", title: "Session one", worldId: campaign, worldName: "Spoofed", hunterIds: ["sample"],
  });
  await fixtures.doc("characters/sample").set({
    coins: 25, inventory: [
      { itemId: "blood-vial", qty: 3, purity: "stirred" }, { itemId: "blood-vial", qty: 2, purity: "pure" },
    ],
    id: "sample", ownerUid: player.uid, ownerName: "Guest", name: "Hunter", level: 1, classId: "scout",
    abilities: { str: 10, dex: 14, con: 10, int: 10, wis: 12, cha: 10 },
    skillProficiencies: [], mainArmorId: null, addonArmorIds: [], studdedAddonIds: [], extraArmorIds: [],
  });
  await assert.rejects(create(other), (e) => e.code === "functions/not-found");
  await assert.rejects(create(dm, "invalid"), (e) => e.code === "functions/invalid-argument");
  const { gameId } = await create(dm);
  const game = "games/" + gameId;
  const data = (await player.get(game)).data();
  assert.equal(data.worldName, "Test campaign");
  assert.equal(data.worldId, worldId);
  await denied(player.get(page.path));
  await denied(player.get(monster.path));
  await denied(getBytes(player.file(media.path)));
  await denied(getBytes(player.file(guide.path)));
  await denied(updateDoc(dm.at(game), { worldId: "different" }));
  await assert.rejects(create(dm), (e) => e.code === "functions/failed-precondition");
  const guestHunter = "invited-hunter";
  await fixtures.doc("characters/" + guestHunter).set({ ownerUid: other.uid, ownerName: "Visitor", name: "Flint", level: 2 });
  const invite = () => dm.call("addStandaloneGameParticipant", { gameId, characterId: guestHunter, invite: true });
  assert.equal((await invite()).pending, true);
  assert.equal((await other.get("activeGameSeats/other")).exists(), false);
  assert.deepEqual((await other.get(game)).data().invitedUids, [other.uid]);
  await denied(other.list(game + "/chat"));
  await other.call("respondToStandaloneGameInvite", { gameId, action: "decline" });
  await denied(other.get(game));
  await invite();
  await other.call("respondToStandaloneGameInvite", { gameId, action: "accept" });
  assert.equal((await other.get("activeGameSeats/other")).get("gameId"), gameId);
  await dm.call("removeStandaloneGameParticipant", { gameId, uid: other.uid });
  await denied(other.get(game));
  await invite();
  const chat = game + "/chat";
  const message = { authorUid: player.uid, text: "Light the lantern.\nFollow me.", createdAt: serverTimestamp() };
  const sent = await addDoc(collection(player.db, chat), message);
  assert.equal((await dm.list(chat)).size, 1);
  await denied(addDoc(collection(dm.db, chat), message));
  await denied(addDoc(collection(player.db, chat), { ...message, text: " " }));
  await denied(addDoc(collection(player.db, chat), { ...message, author: "DM" }));
  await denied(addDoc(collection(player.db, chat), { ...message, text: "X".repeat(1001) }));
  await denied(updateDoc(sent, { text: "Changed" }));
  await denied(deleteDoc(sent));
  await denied(other.list(chat));
  await denied(guest.get(sent.path));
  await other.get(game);
  await denied(other.list(chat));
  await denied(addDoc(collection(other.db, chat), { ...message, authorUid: other.uid }));

  const offer = { id: "line-1", name: "Blood Vial", itemId: "blood-vial", priceGp: 3.5, note: "From the quay" };
  const stock = (who, lines = [offer], open = true) => who.call("setSessionShop", {
    gameId, shop: { open, name: "The chandler", lines },
  });
  const reject = (code) => e => e.code === "functions/" + code;
  await assert.rejects(stock(dm), reject("failed-precondition"));
  const combat = { ...data.combat, active: false, encounterId: 0, round: 3 };
  await updateDoc(dm.at(game), { status: "active", combat });
  await denied(updateDoc(dm.at(game), { shop: { open: true, lines: [offer] } }));
  for (const who of [player, other]) await assert.rejects(stock(who), reject("permission-denied"));
  await assert.rejects(stock(dm, [offer, offer]), reject("invalid-argument"));
  await assert.rejects(stock(dm, [{ ...offer, priceGp: -1 }]), reject("invalid-argument"));
  await assert.rejects(stock(dm, Array.from({ length: 41 }, (_, i) => ({ ...offer, id: "i" + i }))), reject("invalid-argument"));
  await stock(dm);
  assert.deepEqual((await player.get(game)).get("shop.lines"), [offer]);
  const buy = (who, expected = offer) => who.call("requestShopPurchase", {
    gameId, lineId: offer.id, characterId: "sample", offer: expected,
  });
  const approve = (who, requestId) => who.call("resolveShopPurchase", { gameId, requestId, approve: true });
  await assert.rejects(buy(other), reject("permission-denied"));
  await assert.rejects(buy(player, { ...offer, priceGp: 3 }), reject("failed-precondition"));
  const sale = await buy(player);
  assert.deepEqual(await buy(player), sale, "a repeat tap while waiting reuses the same request");
  assert.equal((await fixtures.collection(game + "/shopRequests").get()).size, 1);
  await assert.rejects(approve(player, sale.requestId), reject("permission-denied"));
  await stock(dm, [{ ...offer, priceGp: 5 }]);
  await assert.rejects(approve(dm, sale.requestId), reject("failed-precondition"));
  await stock(dm, [offer], false);
  await assert.rejects(approve(dm, sale.requestId), reject("failed-precondition"));
  assert.equal((await fixtures.doc("characters/sample").get()).get("coins"), 25);
  await stock(dm);
  await approve(dm, sale.requestId);
  await assert.rejects(approve(dm, sale.requestId), reject("failed-precondition"));
  const card = (await fixtures.doc("characters/sample").get()).data();
  assert.equal(card.coins, 21.5);
  assert.deepEqual(card.inventory, [
    { itemId: "blood-vial", qty: 3, purity: "stirred" }, { itemId: "blood-vial", qty: 2, purity: "pure" },
    { itemId: "blood-vial", qty: 1 },
  ]);
  const pendingPurchase = await buy(player);
  assert.notEqual(pendingPurchase.requestId, sale.requestId, "a new purchase is allowed after approval");
  const archive = dm.at(game + "/battles/0");
  const projection = dm.at(game + "/battleView/foe");
  const row = { kind: "monster", name: "Foe", encounterId: 1, note: null, revealHp: false, revealStats: false };
  await denied(setDoc(projection, { ...row, encounterId: 0 }));
  const saved = { combat, combatants: [{ name: "Foe", note: "DM note" }], archivedAt: serverTimestamp() };
  await denied(setDoc(archive, saved));
  await denied(setDoc(player.at(archive.path), saved));
  const batch = writeBatch(dm.db);
  batch.set(archive, saved);
  batch.set(projection, row);
  batch.update(dm.at(game), { combat: { ...combat, active: true, encounterId: 1, round: 1 } });
  await batch.commit();
  assert.equal((await player.get(projection.path)).get("name"), "Foe");
  await denied(other.get(projection.path));
  for (const update of [{ note: "DM only" }, { targetId: "hunter" }, { ac: 15 }, { currentHp: 12 },
    { baseStats: {} }, { encounterId: 2 }, { tactics: "Private" }]) {
    await denied(updateDoc(projection, update));
  }
  await updateDoc(projection, { currentHp: 12, revealHp: true });
  assert.equal((await player.get(projection.path)).get("currentHp"), 12);
  assert.equal((await dm.get(archive.path)).data().combat.round, 3);
  await denied(player.get(archive.path));
  await denied(updateDoc(archive, { combatants: [] }));
  await denied(deleteDoc(archive));
  await dm.call("finishStandaloneGameSession", { gameId, endedPhase: "exploration", endedLocation: "wild" });
  await denied(other.get(game));
  await assert.rejects(stock(dm), reject("failed-precondition"));
  await assert.rejects(approve(dm, pendingPurchase.requestId), reject("failed-precondition"));
  const resume = (actor) => actor.call("resumeStandaloneGameSession", { gameId });
  await assert.rejects(resume(player), (e) => e.code === "functions/permission-denied");
  await denied(updateDoc(dm.at(game), { status: "active" }));
  const conflict = await other.call("createStandaloneGameSession", { title: "Busy", dmName: "Host", hunterIds: ["sample"] });
  await assert.rejects(resume(dm), (e) => e.code === "functions/failed-precondition");
  assert.equal((await dm.get("activeGameSeats/dm")).exists(), false, "No partial reservations on conflict");
  await other.call("discardStandaloneGameSession", conflict);
  const attempts = await Promise.allSettled([resume(dm), resume(dm)]);
  assert.equal(attempts.filter(row => row.status === "fulfilled").length, 1);
  const resumed = (await dm.get(game)).data();
  assert.equal(resumed.status, "active");
  assert.equal(resumed.combat.active, false);
  assert.equal(resumed.combat.encounterId, 1);
  assert.equal(resumed.endedAt, null);
  assert.equal(resumed.clockRunning, true);
  assert.deepEqual(resumed.seatUids, [dm.uid, player.uid]);
  assert.deepEqual(resumed.invitedUids, []);
  assert.equal((await dm.get(archive.path)).data().combat.round, 3);
  await dm.call("finishStandaloneGameSession", { gameId, endedPhase: "exploration", endedLocation: "wild" });
  await denied(addDoc(collection(player.db, chat), message));
  assert.equal((await player.list(chat)).size, 1);
  const second = await create(dm);
  assert.notEqual(second.gameId, gameId);
  assert.equal((await dm.get(game)).data().status, "ended");
  assert.equal((await dm.get("games/" + second.gameId)).data().worldId, worldId);
  await deleteObject(dm.file(guide.path));
  await deleteDoc(guide);
  await deleteObject(file);
  await deleteDoc(media);
  await deleteDoc(matchup);
  await deleteDoc(page);
  console.log("Invitations, two sessions, exclusive seats, resume, shop permissions and prices, chat isolation and immutable battle archive passed.");
}

run().then(() => process.exit(0)).catch((error) => {
  console.error("Campaign emulator test failed", error.code ?? error.name, error.stack?.split("\n").find((line) => line.includes("campaign-rules-test.mjs")));
  process.exit(1);
});
