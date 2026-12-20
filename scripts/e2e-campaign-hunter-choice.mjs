/** The Hunter a player selects is the one they bring into a campaign; players
 * can take their Hunter out and DMs can remove a Hunter or a player.
 * Runs against the local demo emulators: `bun run e2e:hunter-choice`. */
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { initializeApp as adminApp } from "firebase-admin/app";
import { getAuth as adminAuth } from "firebase-admin/auth";
import { getFirestore } from "firebase-admin/firestore";
import { initializeApp } from "firebase/app";
import { connectAuthEmulator, getAuth, signInWithEmailAndPassword } from "firebase/auth";
import { connectFunctionsEmulator, getFunctions, httpsCallable } from "firebase/functions";
import { chromium } from "playwright";
import { previewFixture, requireEmulators } from "./preview-fixture.mjs";

const projectId = requireEmulators();
const admin = adminApp({ projectId }, "hunter-choice-test");
const db = getFirestore(admin);
const { BASE, newContext, close } = await previewFixture(5456, chromium, true);
const errors = [];
const button = (page, name) => page.getByRole("button", { name, exact: true });
const click = (page, name) => button(page, name).click();
const shot = (page, name) => page.screenshot({ path: `screenshots/hunter-choice-${name}.png` });

function token(uid) {
  const signer = "emulator-test@demo-campaign-desk.iam.gserviceaccount.com";
  const iat = Math.floor(Date.now() / 1000);
  return [{ alg: "RS256", typ: "JWT" }, {
    iss: signer, sub: signer, iat, exp: iat + 3600, uid,
    aud: "https://identitytoolkit.googleapis.com/google.identity.identitytoolkit.v1.IdentityToolkit",
  }].map(part => Buffer.from(JSON.stringify(part)).toString("base64url")).concat("emulator-signature").join(".");
}

async function actor(uid, viewport) {
  await adminAuth(admin).createUser({ uid, email: uid + "@example.test", emailVerified: true });
  await db.doc("users/" + uid).set({ uid, email: uid + "@example.test", firstName: uid, lastName: "Tester" });
  const context = await newContext({ viewport });
  const page = await context.newPage();
  page.on("pageerror", error => errors.push(error.message));
  await page.goto(BASE + "/?testToken=" + token(uid), { waitUntil: "domcontentloaded" });
  await page.getByRole("navigation", { name: "Main menu" }).getByRole("link", { name: /as hunter/i }).waitFor();
  return page;
}

/** A plain client signed in as `uid`, to call functions directly. */
async function caller(uid) {
  const email = uid + "@example.invalid";
  const password = randomUUID();
  await adminAuth(admin).createUser({ uid, email, emailVerified: true, password });
  const app = initializeApp({ projectId, apiKey: "demo" }, uid);
  const auth = getAuth(app);
  connectAuthEmulator(auth, "http://127.0.0.1:9099", { disableWarnings: true });
  const functions = getFunctions(app, "europe-west1");
  connectFunctionsEmulator(functions, "127.0.0.1", 5001);
  await signInWithEmailAndPassword(auth, email, password);
  return (name, data) => httpsCallable(functions, name)(data);
}

function hunterCard(id, name, cls, createdAt) {
  const abilities = { str: 12, dex: 16, con: 14, int: 10, wis: 14, cha: 10 };
  return {
    id, ownerUid: "drifter", ownerName: "Drifter Tester", name, level: 2, classId: "warden", campaignId: null,
    subclassId: null, background: "Old Hunter", abilities, baseAbilities: abilities, skillProficiencies: [],
    mainArmorId: null, addonArmorIds: [], studdedAddonIds: [], extraArmorIds: [], currentHp: 20,
    sheet: { name, class: cls, level: "2", hpCur: "20", hpMax: "22", ac: "14" }, createdAt, updatedAt: createdAt,
  };
}

async function until(read, check, label) {
  const end = Date.now() + 30_000;
  let last;
  while (Date.now() < end) {
    last = await read();
    if (check(last)) return last;
    await new Promise(resolve => setTimeout(resolve, 250));
  }
  assert.fail(label + ": " + JSON.stringify(last));
}

let dm, hunter;
try {
  await db.doc("characters/ashen").set(hunterCard("ashen", "Ashen", "Hunter Warden", Date.now() - 60_000));
  await db.doc("characters/brann").set(hunterCard("brann", "Brann", "Hunter Warden", Date.now()));
  [dm, hunter] = await Promise.all([
    actor("keeper", { width: 1440, height: 900 }), actor("drifter", { width: 393, height: 852 }),
  ]);
  const choose = name => click(dm, name);
  await dm.getByRole("link", { name: /as DM/i }).click();
  await dm.getByLabel("New campaign").fill("The Sunken City");
  await choose("Create campaign");
  await button(dm, "New session").waitFor();
  await choose("New session");
  await choose("Create session");
  await button(dm, "Start session").waitFor();
  const code = await dm.locator(".desk-code strong").innerText();
  const gameId = new URL(dm.url()).searchParams.get("session");
  const member = db.collection("campaignMembers").where("uid", "==", "drifter");
  const bound = () => member.get().then(snap => snap.docs[0]?.data()?.characterId);
  const roster = () => db.doc("games/" + gameId).get().then(snap => (snap.get("participantRoster") ?? [])
    .filter(p => p.uid === "drifter").map(p => p.characterId).join(","));

  // Join with Ashen.
  await hunter.getByRole("link", { name: /as hunter/i }).click();
  await click(hunter, "Open Ashen");
  await hunter.getByLabel("Campaign code").fill(code);
  await click(hunter, "Join campaign");
  await hunter.getByText("The session hasn’t started yet.").waitFor();
  await until(roster, value => value === "ashen", "Ashen takes the seat");
  const sheet = hunter.getByRole("region", { name: "Selected hunter" });

  // Regression: select Brann in the main menu, then open the campaign.
  await hunter.goto(BASE + "/play/hunter", { waitUntil: "domcontentloaded" });
  await click(hunter, "Open Brann");
  await hunter.getByRole("button", { name: /The Sunken City/ }).click();
  await until(bound, value => value === "brann", "Membership follows the selected Hunter");
  await until(roster, value => value === "brann", "The lobby seat follows the selected Hunter");
  await hunter.getByText("The session hasn’t started yet.").waitFor();
  await sheet.getByText("Brann", { exact: false }).first().waitFor();
  assert.equal(await sheet.getByText("Ashen", { exact: false }).count(), 0, "Never show the other Hunter");
  await shot(hunter, "brann-mobile");

  // The player takes Brann out; the membership stays.
  await click(hunter, "Leave campaign");
  const leave = hunter.getByRole("alertdialog", { name: "Take Brann out of The Sunken City?" });
  await leave.waitFor();
  await shot(hunter, "leave-confirm-mobile");
  await click(leave, "Leave campaign");
  await hunter.getByRole("button", { name: /The Sunken City/ }).getByText("No Hunter").waitFor();
  assert.equal(await bound(), "");
  await until(roster, value => value === "", "Leaving frees the lobby seat");

  // Reopening brings the selected Hunter back in.
  await hunter.getByRole("button", { name: /The Sunken City/ }).click();
  await until(bound, value => value === "brann", "Reopening binds the selected Hunter");
  await sheet.getByText("Brann", { exact: false }).first().waitFor();

  // Only the DM may remove someone else's Hunter or a player.
  const other = await caller("outsider");
  const tableId = (await member.get()).docs[0].data().worldId + ".keeper";
  await assert.rejects(other("removeFromCampaign", { tableId, playerUid: "drifter" }), e => e.code === "functions/permission-denied");
  const self = await caller("selfish");
  await assert.rejects(self("removeFromCampaign", { tableId, playerUid: "drifter", remove: true }), e => e.code === "functions/permission-denied");
  assert.equal(await bound(), "brann");

  // The DM removes the Hunter while the player has the campaign open.
  await choose("Players");
  await dm.getByRole("button", { name: "Remove Brann from the campaign" }).click();
  await click(dm.getByRole("alertdialog"), "Remove hunter");
  await until(bound, value => value === "", "The DM unbinds the Hunter");
  await hunter.getByText("Choose a Hunter to bring into this campaign.").waitFor();
  await new Promise(resolve => setTimeout(resolve, 1500));
  assert.equal(await bound(), "", "An open campaign must not pull the Hunter straight back");
  await dm.getByText("Waiting to bring a Hunter").waitFor();
  await shot(dm, "dm-players-desktop");

  // The player brings Brann back, then the DM removes the player.
  await click(hunter, "Play as Brann");
  await until(bound, value => value === "brann", "The player brings the Hunter back");
  await dm.getByRole("button", { name: "Remove Drifter Tester from the campaign" }).click();
  const removal = dm.getByRole("alertdialog");
  await removal.waitFor();
  await shot(dm, "remove-player-confirm-desktop");
  await click(removal, "Remove Drifter Tester");
  await until(() => member.get().then(snap => snap.size), size => size === 0, "The membership is gone");
  await until(roster, value => value === "", "Removal frees the seat");
  await hunter.getByText("You’re no longer in The Sunken City.").waitFor();
  assert.equal(await hunter.getByRole("button", { name: /The Sunken City/ }).count(), 0);
  await shot(hunter, "removed-mobile");
  assert.equal((await db.doc("activeGameSeats/drifter").get()).exists, false);
  assert.deepEqual(errors, []);
  console.log("Selected Hunter is brought in and shown; Leave, DM Remove hunter and Remove player passed, and outsiders were refused.");
} catch (error) {
  for (const page of [dm, hunter]) if (page) console.error((await page.locator("body").innerText().catch(() => "")).slice(0, 900));
  console.error(errors);
  throw error;
} finally {
  await close();
}
