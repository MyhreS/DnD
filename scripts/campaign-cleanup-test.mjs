// Guided campaign clean-up: fill a campaign, clear each blocker, then delete it.
// Synthetic only. Refuse to initialize either SDK without the local suite.
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { initializeApp as adminApp } from "firebase-admin/app";
import { getAuth as adminAuth } from "firebase-admin/auth";
import { getFirestore as adminDb } from "firebase-admin/firestore";
import { initializeApp } from "firebase/app";
import { connectAuthEmulator, getAuth, signInWithEmailAndPassword } from "firebase/auth";
import {
  addDoc, collection, connectFirestoreEmulator, doc, getDocFromServer, getDocsFromServer,
  getFirestore, serverTimestamp, setDoc,
} from "firebase/firestore";
import { connectFunctionsEmulator, getFunctions, httpsCallable } from "firebase/functions";
import { connectStorageEmulator, getStorage, ref } from "firebase/storage";

const projectId = "demo-campaign-desk";
assert.equal(process.env.GCLOUD_PROJECT, projectId);
for (const [env, port] of [["FIREBASE_AUTH_EMULATOR_HOST", 9099], ["FIRESTORE_EMULATOR_HOST", 8080], ["FIREBASE_STORAGE_EMULATOR_HOST", 9199]]) {
  assert.equal(process.env[env], "127.0.0.1:" + port, "Run with the demo campaign emulator suite.");
}
const admin = adminApp({ projectId });
const fixtures = adminDb(admin);
const config = { projectId, apiKey: "demo", storageBucket: projectId + ".appspot.com" };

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
  const [dm, player, other] = await Promise.all([client("dm"), client("player"), client("other")]);
  const reject = (code) => e => e.code === "functions/" + code;
  const world = await addDoc(collection(dm.db, "users/dm/worlds"), { name: "Doomed keep", createdAt: serverTimestamp() });
  const worldId = world.id;
  const { tableId } = await dm.call("prepareCampaign", { worldId });
  const code = (await dm.get(world.path)).get("joinCode");
  await fixtures.doc("characters/keeper").set({
    id: "keeper", ownerUid: player.uid, ownerName: "Player", name: "Keeper", level: 1, classId: "scout",
    abilities: { str: 10, dex: 14, con: 10, int: 10, wis: 12, cha: 10 },
    skillProficiencies: [], mainArmorId: null, addonArmorIds: [], studdedAddonIds: [], extraArmorIds: [],
  });
  await player.call("joinCampaign", { code, characterId: "keeper" });
  const status = () => dm.call("campaignCleanupStatus", { worldId });
  const clear = kind => dm.call("clearCampaignData", { worldId, kind });
  const remove = () => dm.call("deleteEmptyCampaign", { worldId, name: "Doomed keep" });

  // A live session: it can't be cleared until it ends.
  const session = (await dm.call("createStandaloneGameSession", { dmName: "Host", title: "One", worldId, worldName: "x", hunterIds: [] })).gameId;
  await player.call("enterCampaign", { tableId, gameId: session });
  await dm.call("startCampaignSession", { gameId: session });
  assert.equal((await status()).live, true);
  await assert.rejects(clear("sessions"), reject("failed-precondition"));
  await dm.call("finishStandaloneGameSession", { gameId: session, endedPhase: "exploration", endedLocation: "wild" });
  // A second game, waiting in the lobby, and some private content.
  const lobby = (await dm.call("createStandaloneGameSession", { dmName: "Host", title: "Two", worldId, worldName: "x", hunterIds: [] })).gameId;
  await setDoc(dm.at(world.path + "/entries/" + randomUUID()), { title: "Gate", kind: "scene", handout: "", notes: "",
    pinned: false, createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
  await assert.rejects(remove(), reject("failed-precondition"));
  await assert.rejects(other.call("campaignCleanupStatus", { worldId }), reject("not-found"));
  await assert.rejects(other.call("clearCampaignData", { worldId, kind: "sessions" }), reject("not-found"));
  let now = await status();
  assert.equal(now.members, 1);
  assert.equal(now.sessions, 2);
  assert.equal(now.live, false);
  assert.equal(now.content.entries, 1);
  console.log("Blockers counted:", JSON.stringify(now));

  await dm.call("removeFromCampaign", { tableId, playerUid: player.uid, remove: true });
  assert.equal((await status()).members, 0);
  assert.equal((await fixtures.doc("campaignMembers/" + tableId + "." + player.uid).get()).exists, false);
  assert.equal((await fixtures.doc("characters/keeper").get()).exists, true, "a removed member keeps their Hunter");

  await clear("sessions");
  for (const id of [session, lobby]) assert.equal((await fixtures.doc("games/" + id).get()).exists, false);
  assert.equal((await fixtures.doc("activeGameSeats/dm").get()).exists, false);
  now = await status();
  assert.equal(now.sessions, 0);
  assert.equal(now.table, false);
  for (const group of Object.keys(now.content)) await clear(group);
  assert.deepEqual(await status(), { members: 0, sessions: 0, live: false, table: false, content: {} });

  await remove();
  assert.equal((await fixtures.doc(world.path).get()).exists, false);
  assert.equal((await fixtures.doc("campaignCodes/" + code).get()).exists, false);
  assert.equal((await fixtures.doc("characters/keeper").get()).exists, true);
  console.log("Members, sessions and content cleared one by one; the empty campaign was deleted and the Hunter kept.");
}

run().then(() => process.exit(0)).catch((error) => {
  console.error("Campaign clean-up test failed", error.code ?? error.name, error.message, error.stack?.split("\n").find((line) => line.includes("campaign-cleanup-test.mjs")));
  process.exit(1);
});
