// Synthetic only. Refuse to initialize either SDK without the local suite.
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { initializeApp as adminApp } from "firebase-admin/app";
import { getAuth as adminAuth } from "firebase-admin/auth";
import { getFirestore as adminDb } from "firebase-admin/firestore";
import { initializeApp } from "firebase/app";
import { connectAuthEmulator, getAuth, signInWithEmailAndPassword } from "firebase/auth";
import {
  addDoc, collection, connectFirestoreEmulator, deleteDoc, deleteField, doc, getDocFromServer, getDocsFromServer,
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
    uid, db, auth,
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
  // Visibility: hide flags opt an enemy out; legacy reveal flags may be dropped.
  await updateDoc(monster, { hideHp: true, hideStats: false, revealHp: deleteField(), revealStats: deleteField(), updatedAt: serverTimestamp() });
  await denied(updateDoc(monster, { hideHp: "yes", updatedAt: serverTimestamp() }));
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
  await denied(upload(dm, doc(collection(dm.db, path + "/media")).path, {
    customMetadata: { firebaseStorageDownloadTokens: randomUUID(), extra: "no" },
  }));
  await denied(deleteObject(other.file(media.path)));
  await denied(upload(other, media.path));
  assert.deepEqual(new Uint8Array(await getBytes(file)), bytes);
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
  // Only a video records whether it has a soundtrack, and only as a boolean.
  await denied(updateDoc(guide, { sound: false }));
  await denied(updateDoc(media, { sound: true }));
  const film = doc(collection(dm.db, path + "/media"));
  const video = { title: "Rain", kind: "video", contentType: "video/mp4", size: 4096 };
  await denied(setDoc(film, { ...video, sound: "no", createdAt: serverTimestamp() }));
  await setDoc(film, { ...video, sound: false, createdAt: serverTimestamp() });
  await updateDoc(film, { sound: true });
  await denied(updateDoc(film, { sound: 1 }));
  await deleteDoc(film);
  const older = doc(collection(dm.db, path + "/media"));
  await setDoc(older, { ...video, createdAt: serverTimestamp() });
  await updateDoc(older, { sound: false });
  await deleteDoc(older);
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
    const shelf = "publishedRules/beta4";
    await denied(listAll(actor.file(shelf)));
    await denied(upload(actor, shelf + "/card.pdf"));
    await denied(getBytes(actor.file(shelf + "/unknown.pdf")));
    if (actor === guest || actor === pending) await denied(getBytes(actor.file(shelf + "/card.pdf")));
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
    dmName: "Host", title: "Session one", worldId: campaign, worldName: "Spoofed", hunterIds: [],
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
  const reject = (code) => e => e.code === "functions/" + code;
  const prepare = actor => actor.call("prepareCampaign", { worldId });
  await assert.rejects(prepare(other), reject("not-found"));
  await assert.rejects(prepare(pending), reject("permission-denied"));
  const [{ tableId }, retry] = await Promise.all([prepare(dm), prepare(dm)]);
  assert.equal(retry.tableId, tableId);
  const code = (await dm.get(path)).get("joinCode");
  assert.match(code, /^[A-Z2-9]{6}$/);
  assert.equal((await fixtures.collection("campaignCodes").get()).size, 1);
  const table = "campaignTables/" + tableId;
  const member = "campaignMembers/" + tableId + "." + player.uid;
  for (const actor of [dm, player, guest, pending]) {
    await denied(actor.list("campaignCodes"));
    await denied(actor.get("campaignCodes/" + code));
    await denied(actor.get(table));
    await denied(setDoc(actor.at(member), { uid: actor.uid, dmUid: dm.uid, worldId }));
    await denied(setDoc(actor.at(table), { gameId: "bad" }));
  }
  const join = (actor, key = code, characterId = "sample") =>
    actor.call("joinCampaign", { code: key, characterId });
  await assert.rejects(join(other), reject("permission-denied"));
  await assert.rejects(join(guest), reject("unauthenticated"));
  await assert.rejects(join(pending), reject("permission-denied"));
  await assert.rejects(join(player, "XXX"), reject("invalid-argument"));
  await assert.rejects(join(player, "000000"), reject("not-found"));
  await fixtures.doc("characters/host").set({ ownerUid: dm.uid });
  await assert.rejects(join(dm, code, "host"), reject("failed-precondition"));
  assert.equal((await join(player, (code.slice(0, 3) + "--" + code.slice(3)).toLowerCase())).tableId, tableId);
  assert.equal((await join(player)).tableId, tableId);
  assert.equal((await dm.get(member)).get("characterId"), "sample");
  assert.equal((await player.get(member)).get("name"), "Test campaign");
  await denied(other.get(member));
  await denied(other.get(table));
  await denied(updateDoc(dm.at(member), { characterId: "host" }));
  await denied(player.list("campaignMembers"));
  await denied(player.get(path));
  assert.equal((await player.get(table)).get("gameId"), null);
  await assert.rejects(dm.call("createStandaloneGameSession", { title: "Seat", worldId, hunterIds: ["sample"] }), reject("failed-precondition"));
  const { gameId } = await create(dm);
  const enter = (actor, gameId, extra) => actor.call("enterCampaign", { tableId, gameId, ...extra });
  assert.equal((await player.get(table)).get("status"), "lobby");
  await denied(player.get("games/" + gameId));
  await assert.rejects(enter(other, gameId), reject("permission-denied"));
  await assert.rejects(enter(player, gameId, { characterId: "host" }), reject("permission-denied"));
  await Promise.all([enter(player, gameId), enter(player, gameId)]);
  assert.deepEqual((await fixtures.doc("games/" + gameId).get()).get("participantUids"), [player.uid]);
  const game = "games/" + gameId;
  const data = (await player.get(game)).data();
  assert.equal(data.worldName, "Test campaign");
  assert.equal(data.worldId, worldId);
  const prep = dm.at(path + "/sessionPrep/" + gameId);
  const materials = [
    { kind: "media", id: media.id }, { kind: "entry", id: page.id }, { kind: "encounter", id: matchup.id },
    { kind: "artifact", id: randomUUID(), title: "Old seal", notes: "Breaks the curse", handout: "A wax seal" },
  ];
  const storedPrep = { items: materials, revision: 1, updatedAt: serverTimestamp() };
  assert.equal((await dm.get(prep.path)).exists(), false);
  await denied(setDoc(prep, { ...storedPrep, revision: 2 }));
  await denied(setDoc(prep, { ...storedPrep, items: "invalid" }));
  await denied(setDoc(prep, { ...storedPrep, items: Array(101).fill(materials[0]) }));
  await denied(setDoc(prep, { ...storedPrep, visible: true }));
  await denied(setDoc(prep, { ...storedPrep, updatedAt: new Date(0) }));
  await denied(setDoc(dm.at(path + "/sessionPrep/missing"), storedPrep));
  const wrongWorld = await addDoc(collection(dm.db, worlds), { name: "Other campaign", createdAt: serverTimestamp() });
  await denied(setDoc(dm.at(wrongWorld.path + "/sessionPrep/" + gameId), storedPrep));
  // A different DM can have an identically named document in their own library.
  const sameId = other.at("users/other/worlds/" + worldId);
  await setDoc(sameId, { name: "Different owner", createdAt: serverTimestamp() });
  await denied(setDoc(other.at(sameId.path + "/sessionPrep/" + gameId), storedPrep));
  await setDoc(prep, storedPrep);
  assert.deepEqual((await dm.get(prep.path)).get("items"), materials);
  for (const actor of [player, other, pending, guest]) {
    await denied(actor.get(prep.path));
    await denied(actor.list(path + "/sessionPrep"));
    await denied(setDoc(actor.at(prep.path), { ...storedPrep, revision: 2 }));
    await denied(deleteDoc(actor.at(prep.path)));
  }
  await denied(deleteDoc(prep));
  await denied(setDoc(prep, storedPrep));
  await denied(setDoc(prep, { ...storedPrep, revision: 3 }));
  const reordered = materials.slice().reverse();
  await setDoc(prep, { ...storedPrep, revision: 2, items: reordered });
  await denied(setDoc(prep, { ...storedPrep, revision: 2 }));
  console.log("Session materials belong to the DM of this world and reject stale edits.");
  await denied(player.get(page.path));
  await denied(player.get(monster.path));
  await denied(getBytes(player.file(media.path)));
  await denied(getBytes(player.file(guide.path)));
  await denied(updateDoc(dm.at(game), { worldId: "different" }));
  await assert.rejects(create(dm), (e) => e.code === "functions/failed-precondition");
  assert.deepEqual(data.participantUids, [player.uid]);
  assert.equal(data.attendeeRoster.length, 1);
  const guestHunter = "guest-hunter";
  await fixtures.doc("characters/" + guestHunter).set({ ownerUid: other.uid, ownerName: "Visitor", name: "Flint", level: 2 });
  for (const invite of [true, false]) {
    await assert.rejects(dm.call("addStandaloneGameParticipant", { gameId, characterId: guestHunter, invite }), reject("failed-precondition"));
  }
  await denied(updateDoc(dm.at(game), { participantUids: [player.uid, other.uid] }));
  await denied(setDoc(dm.at(game + "/participants/other"), { uid: other.uid }));
  await denied(updateDoc(dm.at(game), { status: "active" }));
  await denied(player.list(game + "/chat"));
  await assert.rejects(player.call("startCampaignSession", { gameId }), reject("permission-denied"));
  await assert.rejects(dm.call("setSessionShop", { gameId, shop: { open: true, name: "Shop", lines: [] } }), reject("failed-precondition"));
  await dm.call("startCampaignSession", { gameId });
  assert.equal((await player.get(table)).get("status"), "active");
  console.log("Code uniqueness, idempotent joining, character ownership, lobby and manual seating protections passed.");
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
  await denied(other.get(game));
  await denied(other.list(chat));
  await denied(addDoc(collection(other.db, chat), { ...message, authorUid: other.uid }));

  const offer = { id: "line-1", name: "Blood Vial", itemId: "blood-vial", priceGp: 3.5, note: "From the quay" };
  const stock = (who, lines = [offer], open = true) => who.call("setSessionShop", {
    gameId, shop: { open, name: "The chandler", lines },
  });
  const cue = { kind: "image", fileId: media.id, nonce: "exhibit", size: bytes.length, contentType: options.contentType,
    position: 0, loop: false, playing: false, muted: false, volume: 80, stamp: serverTimestamp() };
  const screen = game + "/presentation/screen";
  await denied(setDoc(player.at(screen), cue));
  await denied(setDoc(dm.at(screen), { ...cue, title: "No private titles" }));
  await denied(setDoc(dm.at(screen), { ...cue, fileId: guide.id }));
  await denied(setDoc(dm.at(game + "/presentation/music"), cue));
  await setDoc(dm.at(screen), cue);
  assert.equal((await player.get(screen)).get("nonce"), "exhibit");
  // Music may carry its "duck under film and voice" flag; no other layer may.
  const bell = doc(collection(dm.db, path + "/media"));
  await setDoc(bell, { title: "Bell", contentType: "audio/wav", kind: "audio", size: 44, createdAt: serverTimestamp() });
  const sound = { ...cue, kind: "audio", fileId: bell.id, contentType: "audio/wav", size: 44, nonce: "bell" };
  await denied(setDoc(dm.at(screen), { ...cue, duck: true }));
  await denied(setDoc(dm.at(game + "/presentation/music"), { ...sound, duck: "yes" }));
  await denied(setDoc(dm.at(game + "/presentation/effect"), { ...sound, duck: true }));
  await setDoc(dm.at(game + "/presentation/music"), { ...sound, loop: true, duck: true });
  await setDoc(dm.at(game + "/presentation/effect"), sound);
  assert.equal((await player.get(game + "/presentation/music")).get("duck"), true);
  await deleteDoc(dm.at(game + "/presentation/music"));
  await deleteDoc(dm.at(game + "/presentation/effect"));
  await denied(other.get(screen));
  const fetchCue = async (actor, nonce = cue.nonce, channel = "screen", offset = 0) => {
    const token = await actor.auth.currentUser?.getIdToken();
    return fetch("http://127.0.0.1:5001/" + projectId + "/europe-west1/tableMedia", {
      method: "POST", headers: { "Content-Type": "application/json", ...(token && { Authorization: "Bearer " + token }) },
      body: JSON.stringify({ gameId, channel, nonce, offset }),
    });
  };
  const response = await fetchCue(player);
  assert.equal(response.status, 200);
  assert.deepEqual(new Uint8Array(await response.arrayBuffer()), bytes);
  assert.equal((await fetchCue(other)).status, 403);
  assert.equal((await fetchCue(guest)).status, 401);
  assert.equal((await fetchCue(player, "stale")).status, 403);
  await denied(getBytes(player.file(media.path)));
  await setDoc(dm.at(screen), { nonce: "new", kind: "handout", text: "A message", stamp: serverTimestamp() });
  assert.equal((await fetchCue(player)).status, 403);
  assert.equal((await fetchCue(player, "new")).status, 403);
  console.log("Remote presentation is private to this live table, limited to deliberately shared media and revocable.");
  const combat = { ...data.combat, active: false, encounterId: 0, round: 3 };
  await updateDoc(dm.at(game), { combat });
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
  // Baskets, offers, counters, sales and cancelling. The hunter has 21.5 GP.
  const hunterCard = () => fixtures.doc("characters/sample").get().then(snap => snap.data());
  const requestDoc = id => fixtures.doc(`${game}/shopRequests/${id}`).get().then(snap => snap.data());
  const lantern = { id: "line-2", name: "Lantern", priceGp: 10 };
  const basket = (who, lines, offerGp = null) => who.call("requestShopPurchase", { gameId, characterId: "sample", kind: "buy", offerGp,
    lines: lines.map(([ware, qty]) => ({ lineId: ware.id, qty, offer: ware })) });
  const sell = (who, lines, offerGp = null) => who.call("requestShopPurchase", { gameId, characterId: "sample", kind: "sell", lines, offerGp });
  const dmAnswer = (requestId, answer) => dm.call("resolveShopPurchase", { gameId, requestId, ...answer });
  const playerAnswer = (who, requestId, action) => who.call("answerShopRequest", { gameId, requestId, action });
  await assert.rejects(basket(player, [[offer, 2]]), reject("failed-precondition"), "one open purchase per hunter");
  await assert.rejects(playerAnswer(other, pendingPurchase.requestId, "withdraw"), reject("permission-denied"));
  await playerAnswer(player, pendingPurchase.requestId, "withdraw");
  assert.equal((await requestDoc(pendingPurchase.requestId)).status, "withdrawn");
  await assert.rejects(dmAnswer(pendingPurchase.requestId, { action: "approve" }), reject("failed-precondition"), "a cancelled request cannot be approved");
  assert.equal((await hunterCard()).coins, 21.5, "cancelling moves no gold");
  await stock(dm, [offer, lantern]);
  await assert.rejects(basket(player, [[lantern, 3]]), reject("failed-precondition"), "30 GP is more than the purse");
  await assert.rejects(basket(player, [[offer, 1], [offer, 2]]), reject("invalid-argument"), "a line is listed once");
  await assert.rejects(basket(player, [[offer, 21]]), reject("failed-precondition"), "quantities are capped");
  // A two-line basket at an offer; the DM counters and the player accepts.
  const haggle = await basket(player, [[offer, 2], [lantern, 1]], 12);
  assert.deepEqual(await basket(player, [[offer, 2], [lantern, 1]], 12), haggle, "a repeat tap reuses the basket");
  const asked = await requestDoc(haggle.requestId);
  assert.equal(asked.listGp, 17);
  assert.equal(asked.offerGp, 12);
  await assert.rejects(player.call("resolveShopPurchase", { gameId, requestId: haggle.requestId, action: "counter", counterGp: 1 }), reject("permission-denied"));
  await assert.rejects(dmAnswer(haggle.requestId, { action: "counter", counterGp: -1 }), reject("invalid-argument"));
  await dmAnswer(haggle.requestId, { action: "counter", counterGp: 15 });
  assert.equal((await requestDoc(haggle.requestId)).status, "countered");
  await assert.rejects(dmAnswer(haggle.requestId, { action: "approve" }), reject("failed-precondition"), "the DM waits for the hunter after countering");
  await assert.rejects(playerAnswer(other, haggle.requestId, "accept"), reject("permission-denied"));
  await playerAnswer(player, haggle.requestId, "accept");
  let after = await hunterCard();
  assert.equal(after.coins, 6.5, "the countered price is paid");
  assert.equal(after.inventory.find(entry => entry.itemId === "blood-vial" && !entry.purity).qty, 3, "both vials land on the tainted stack");
  assert.ok(after.customItems.some(item => item.name === "Lantern"));
  assert.equal((await requestDoc(haggle.requestId)).paidGp, 15);
  // A sale: two pure vials, asked at 14, countered at 12, accepted.
  await assert.rejects(sell(player, [{ itemId: "blood-vial", purity: "pure", qty: 3, name: "Pure vial", priceGp: 5 }]), reject("failed-precondition"), "cannot sell more than carried");
  const sale2 = await sell(player, [{ itemId: "blood-vial", purity: "pure", qty: 2, name: "Pure vial", priceGp: 5 }], 14);
  assert.equal((await requestDoc(sale2.requestId)).kind, "sell");
  await dmAnswer(sale2.requestId, { action: "counter", counterGp: 12 });
  await playerAnswer(player, sale2.requestId, "accept");
  after = await hunterCard();
  assert.equal(after.coins, 18.5, "the sale pays the hunter");
  assert.ok(!after.inventory.some(entry => entry.purity === "pure"), "the sold vials are gone");
  // The DM approves only part of a basket; the offer is shared out by list value.
  const part = await basket(player, [[offer, 1], [lantern, 1]], 9);
  await assert.rejects(dmAnswer(part.requestId, { action: "approve", lineIds: [] }), reject("invalid-argument"));
  await dmAnswer(part.requestId, { action: "approve", lineIds: ["line-2"] });
  assert.deepEqual((await requestDoc(part.requestId)).soldLineIds, ["line-2"]);
  assert.equal((await hunterCard()).coins, 11.83);
  // Cancel and approve at once: exactly one wins, atomically.
  const race = await basket(player, [[offer, 1]]);
  const outcomes = await Promise.allSettled([dmAnswer(race.requestId, { action: "approve" }), playerAnswer(player, race.requestId, "withdraw")]);
  assert.equal(outcomes.filter(outcome => outcome.status === "fulfilled").length, 1, "exactly one of cancel and approve wins");
  const settled = await requestDoc(race.requestId);
  assert.equal((await hunterCard()).coins, settled.status === "approved" ? 8.33 : 11.83, "gold matches whichever won");
  // The DM can end a negotiation; nothing changes hands.
  const ended = await basket(player, [[offer, 1]], 1);
  await dmAnswer(ended.requestId, { action: "counter", counterGp: 3 });
  await dmAnswer(ended.requestId, { action: "decline" });
  await assert.rejects(playerAnswer(player, ended.requestId, "accept"), reject("failed-precondition"));
  await fixtures.doc("characters/sample").update({ coins: card.coins, inventory: card.inventory });
  await stock(dm);
  const archive = dm.at(game + "/battles/0");
  const projection = dm.at(game + "/battleView/foe");
  const row = { kind: "monster", name: "Foe", encounterId: 1, note: null, hideHp: true, hideStats: true };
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
  await updateDoc(projection, { currentHp: 12, hideHp: false });
  assert.equal((await player.get(projection.path)).get("currentHp"), 12);
  // Stats are public by default: an enemy without hide flags may publish AC.
  await updateDoc(projection, { ac: 15, hideStats: deleteField() });
  assert.equal((await player.get(projection.path)).get("ac"), 15);
  await denied(updateDoc(projection, { hideStats: true }));
  await denied(updateDoc(projection, { hideHp: true }));
  assert.equal((await dm.get(archive.path)).data().combat.round, 3);
  await denied(player.get(archive.path));
  await denied(updateDoc(archive, { combatants: [] }));
  await denied(deleteDoc(archive));
  const activeTurn = { ...combat, active: true, encounterId: 1, round: 1, revision: 4, turnId: "pc", turnOrder: ["pc", "foe"] };
  const hunterRow = { kind: "pc", characterId: "sample", encounterId: 1, name: "Hunter", initiative: 11 };
  const hunterRef = fixtures.doc("characters/sample");
  const turnRef = dm.at(game + "/combatants/pc");
  const publicTurn = dm.at(game + "/battleView/pc");
  const change = (user, patch = {}) => user.call("setGameHunterHp", {
    gameId, combatantId: "pc", characterId: "sample", encounterId: 1, revision: 4,
    action: "damage", points: 3, ...patch,
  });
  await updateDoc(dm.at(game), { combat: activeTurn });
  await setDoc(turnRef, hunterRow);
  await setDoc(publicTurn, hunterRow);
  await hunterRef.update({ currentHp: 10, madness: 4, sheet: { hpTemp: "2", pageNotes: "Untouched" } });
  await assert.rejects(change(guest), reject("unauthenticated"));
  for (const actor of [player, other]) await assert.rejects(change(actor), reject("permission-denied"));
  for (const patch of [{ revision: 3 }, { combatantId: "foe" }, { encounterId: 0 }]) {
    await assert.rejects(change(dm, patch), reject("failed-precondition"));
  }
  for (const patch of [{ action: "replace" }, { points: -5 }, { points: 0.2 }, { points: 10_000 }]) {
    await assert.rejects(change(dm, patch), reject("invalid-argument"));
  }
  await updateDoc(turnRef, { characterId: guestHunter });
  await assert.rejects(change(dm, { characterId: guestHunter }), reject("permission-denied"));
  await assert.rejects(change(dm), reject("permission-denied"));
  await updateDoc(turnRef, { characterId: "sample" });
  await change(dm);
  const hit = (await hunterRef.get()).data();
  assert.equal(hit.currentHp, 9);
  assert.equal(hit.smellingBlood, true);
  assert.notEqual(hit.bloodTinge, true);
  assert.equal(hit.sheet.hpTemp, "0");
  assert.equal(hit.sheet.pageNotes, "Untouched");
  assert.deepEqual(hit.inventory, card.inventory);
  await Promise.all([change(dm, { action: "addMadness" }), change(dm, { action: "addMadness" })]);
  assert.equal((await hunterRef.get()).get("madness"), 10, "Overlapping edits must not lose a point");
  await change(dm, { points: 12 });
  assert.equal((await player.get(publicTurn.path)).get("currentHp"), -3);
  assert.equal((await hunterRef.get()).get("currentHp"), 0);
  await change(dm, { action: "heal", points: 99, maxHp: 999 });
  assert.equal((await hunterRef.get()).get("currentHp"), 10);
  assert.equal((await player.get(publicTurn.path)).get("currentHp"), null);
  await updateDoc(dm.at(game), { combat: { ...activeTurn, active: false } });
  await assert.rejects(change(dm), reject("failed-precondition"));
  console.log("Battle adjustments require the active DM, turn, seat and matching Hunter. Concurrent edits and overflow passed.");
  await dm.call("finishStandaloneGameSession", { gameId, endedPhase: "exploration", endedLocation: "wild" });
  await assert.rejects(change(dm), reject("failed-precondition"));
  assert.deepEqual((await dm.get(prep.path)).get("items"), reordered);
  await denied(setDoc(prep, { ...storedPrep, revision: 3 }));
  await denied(other.get(game));
  await assert.rejects(stock(dm), reject("failed-precondition"));
  await assert.rejects(approve(dm, pendingPurchase.requestId), reject("failed-precondition"));
  assert.equal((await player.get(table)).get("gameId"), null);
  await denied(player.get(screen));
  assert.equal((await fixtures.doc(screen).get()).exists, false);
  const resume = (actor) => actor.call("resumeStandaloneGameSession", { gameId });
  await assert.rejects(resume(player), (e) => e.code === "functions/permission-denied");
  await denied(updateDoc(dm.at(game), { status: "active" }));
  // A campaign table holds one open session; resuming waits for it to close.
  const blocker = await create(dm);
  await assert.rejects(resume(dm), reject("failed-precondition"));
  await dm.call("discardStandaloneGameSession", blocker);
  // A player sitting at another table never blocks resuming this one.
  const elsewhere = await other.call("createStandaloneGameSession", { title: "Busy", dmName: "Host", hunterIds: ["sample"] });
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
  assert.deepEqual((await fixtures.doc("games/" + elsewhere.gameId).get()).get("participantUids"), [player.uid]);
  await other.call("discardStandaloneGameSession", elsewhere);
  assert.equal((await dm.get(archive.path)).data().combat.round, 3);
  await setDoc(prep, { ...storedPrep, revision: 3 });
  await dm.call("finishStandaloneGameSession", { gameId, endedPhase: "exploration", endedLocation: "wild" });
  await denied(addDoc(collection(player.db, chat), message));
  assert.equal((await player.list(chat)).size, 1);
  const second = await create(dm);
  assert.notEqual(second.gameId, gameId);
  assert.equal((await dm.get(game)).data().status, "ended");
  assert.equal((await dm.get("games/" + second.gameId)).data().worldId, worldId);
  const secondPrep = dm.at(path + "/sessionPrep/" + second.gameId);
  assert.equal((await dm.get(secondPrep.path)).exists(), false);
  await setDoc(secondPrep, storedPrep);
  await enter(player, second.gameId);
  assert.ok((await player.get("games/" + second.gameId)).get("participantUids").includes(player.uid));
  assert.equal((await dm.get(path)).get("joinCode"), code);
  await dm.call("discardStandaloneGameSession", second);
  assert.equal((await fixtures.doc(secondPrep.path).get()).exists, false);
  await denied(setDoc(secondPrep, storedPrep));
  assert.deepEqual((await dm.get(prep.path)).get("items"), materials);
  assert.equal((await player.get(table)).get("gameId"), null);
  assert.equal((await player.get(member)).get("characterId"), "sample");
  await assert.rejects(enter(player, second.gameId), reject("aborted"));
  // Only an actual previous seat grants a returning player access on upgrade.
  const oldWorld = await addDoc(collection(dm.db, worlds), { name: "Past table", createdAt: serverTimestamp() });
  const prior = fixtures.collection("games").doc();
  await prior.set({ dmUid: dm.uid, campaignId: null, worldId: oldWorld.id, status: "ended",
    participantRoster: data.participantRoster, participantUids: [player.uid], invitedUids: [other.uid] });
  await assert.rejects(other.call("prepareCampaign", { previousGameId: prior.id }), reject("permission-denied"));
  const restored = await player.call("prepareCampaign", { previousGameId: prior.id });
  const restoredMember = "campaignMembers/" + restored.tableId + "." + player.uid;
  const savedMember = (await player.get(restoredMember)).data();
  assert.equal(savedMember.characterId, "sample");
  assert.equal(savedMember.name, "Past table");
  await dm.call("prepareCampaign", { worldId: oldWorld.id });
  assert.deepEqual((await player.get(restoredMember)).data(), savedMember);
  await denied(other.get("campaignTables/" + restored.tableId));
  const freshId = doc(collection(other.db, "users/other/worlds")).id;
  const fresh = await other.call("prepareCampaign", { worldId: freshId, name: "Another table" });
  const otherCode = (await other.get("users/other/worlds/" + freshId)).get("joinCode");
  assert.notEqual(otherCode, code);
  await join(player, otherCode);
  const here = await create(dm);
  const there = await create(other, freshId);
  await enter(player, here.gameId);
  // Seats are per session: the player sits at both live tables at once, with
  // the same Hunter, even while one of them is mid-battle.
  await updateDoc(dm.at("games/" + here.gameId), { combat: { active: true } });
  assert.equal((await player.call("enterCampaign", { tableId: fresh.tableId, gameId: there.gameId })).ok, true);
  await updateDoc(dm.at("games/" + here.gameId), { combat: { active: false } });
  for (const id of [here.gameId, there.gameId]) {
    const seated = (await player.get("games/" + id)).data();
    assert.ok(seated.participantUids.includes(player.uid), "Entering one table must not unseat the other");
    assert.equal(seated.participantRoster.find(row => row.uid === player.uid).characterId, "sample");
  }
  assert.equal((await player.get(member)).get("characterId"), "sample");
  // A DM running a live session enters another campaign's live session as a
  // player with a Hunter; neither table is disturbed.
  await other.call("startCampaignSession", { gameId: there.gameId });
  await dm.call("startCampaignSession", { gameId: here.gameId });
  assert.equal((await join(other, code, guestHunter)).tableId, tableId);
  assert.equal((await other.call("enterCampaign", { tableId, gameId: here.gameId })).ok, true);
  const joinedLive = (await other.get("games/" + here.gameId)).data();
  assert.deepEqual([...joinedLive.participantUids].sort(), [other.uid, player.uid].sort());
  assert.ok(joinedLive.seatUids.includes(other.uid));
  const running = (await other.get("games/" + there.gameId)).data();
  assert.equal(running.status, "active");
  assert.equal(running.dmUid, other.uid);
  assert.deepEqual(running.participantUids, [player.uid]);
  // One open session per campaign table is the only limit left.
  await assert.rejects(create(other, freshId), reject("failed-precondition"));
  await other.call("finishStandaloneGameSession", { gameId: there.gameId, endedPhase: "exploration", endedLocation: "wild" });
  await dm.call("finishStandaloneGameSession", { gameId: here.gameId, endedPhase: "exploration", endedLocation: "wild" });

  await fixtures.doc("campaignAttempts/other").delete();
  for (let i = 0; i < 10; i++) await assert.rejects(join(other, "000000", guestHunter), reject("not-found"));
  await assert.rejects(join(other, "000000", guestHunter), reject("resource-exhausted"));
  console.log("Previously seated accounts, pending invitation exclusion, concurrent seats (player at two tables, DM playing elsewhere) and code limits passed.");
  await deleteObject(dm.file(guide.path));
  await deleteDoc(guide);
  await deleteObject(file);
  await deleteDoc(media);
  await deleteDoc(matchup);
  await deleteDoc(page);
  console.log("Returning members, two sessions, one open session per table, resume, shop permissions and prices, chat isolation and immutable battle archive passed.");
}

run().then(() => process.exit(0)).catch((error) => {
  console.error("Campaign emulator test failed", error.code ?? error.name, error.stack?.split("\n").find((line) => line.includes("campaign-rules-test.mjs")));
  process.exit(1);
});
