/** The Hunter a player selects is the one they bring into a campaign; players
 * can take their Hunter out and the DM's Remove removes the player with it.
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
  // Leaving and rejoining (also mid-session) must never surface a refused call.
  page.on("response", r => { if (r.status() === 400 && r.url().includes(":5001/")) errors.push(uid + ": 400 " + new URL(r.url()).pathname); });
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
  await dm.getByRole("link", { name: /as GM/i }).click();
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

  // The player leaves from the lobby: the membership ends and the seat frees.
  await click(hunter, "Leave campaign");
  const leave = hunter.getByRole("alertdialog", { name: "Leave The Sunken City?" });
  await leave.waitFor();
  await shot(hunter, "leave-confirm-mobile");
  await click(leave, "Leave campaign");
  await until(() => member.get().then(snap => snap.size), size => size === 0, "Leaving ends the membership");
  await until(roster, value => value === "", "Leaving frees the lobby seat");

  // Rejoining with the code brings the selected Hunter back in.
  await hunter.getByLabel("Campaign code").fill(code);
  await click(hunter, "Join campaign");
  await until(bound, value => value === "brann", "Rejoining binds the selected Hunter");
  await sheet.getByText("Brann", { exact: false }).first().waitFor();

  // Only the DM may remove someone else's Hunter or a player.
  const other = await caller("outsider");
  const tableId = (await member.get()).docs[0].data().worldId + ".keeper";
  await assert.rejects(other("removeFromCampaign", { tableId, playerUid: "drifter" }), e => e.code === "functions/permission-denied");
  const self = await caller("selfish");
  await assert.rejects(self("removeFromCampaign", { tableId, playerUid: "drifter", remove: true }), e => e.code === "functions/permission-denied");
  assert.equal(await bound(), "brann");

  // The DM removes Brann while the player has the campaign open. A player
  // brings one Hunter per campaign, so the player goes with it.
  await choose("Players");
  await dm.getByRole("button", { name: /^Remove Brann and .+ from the campaign$/ }).click();
  const removal = dm.getByRole("alertdialog", { name: /^Remove Brann and .+ from the campaign\?$/ });
  await removal.waitFor();
  await shot(dm, "remove-confirm-desktop");
  await click(removal, "Remove");
  await until(() => member.get().then(snap => snap.size), size => size === 0, "The DM removes the player");
  await until(roster, value => value === "", "Removal frees the seat");
  await hunter.getByText("You’re no longer in The Sunken City.").waitFor();
  await shot(hunter, "removed-mobile");
  await new Promise(resolve => setTimeout(resolve, 1500));
  assert.equal(await member.get().then(snap => snap.size), 0, "The removed player is not pulled back in");
  assert.equal((await db.doc("characters/brann").get()).exists, true, "The Hunter is kept");
  assert.equal(await hunter.getByRole("button", { name: /The Sunken City/ }).count(), 0, "The campaign leaves the player's list");
  await dm.getByText("No players yet.", { exact: false }).waitFor();
  await shot(dm, "dm-players-desktop");

  // The player rejoins with the code, then the DM starts the session.
  const members = () => member.get().then(snap => snap.size);
  const rejoin = async () => {
    await hunter.getByLabel("Campaign code").fill(code);
    await click(hunter, "Join campaign");
    await until(bound, value => value === "brann", "The player rejoins with the code");
  };
  await rejoin();
  await dm.getByRole("button", { name: /^Remove Brann and .+ from the campaign$/ }).waitFor();
  await choose("Start session");
  await until(() => db.doc("games/" + gameId).get().then(snap => snap.get("status")), value => value === "active", "The session goes live");
  await until(roster, value => value === "brann", "The player sits at the live session");
  await hunter.getByText(/Live session/).first().waitFor();

  // Mid-session the player leaves the campaign outright, then rejoins.
  await click(hunter, "Leave campaign");
  const leaveLive = hunter.getByRole("alertdialog", { name: "Leave The Sunken City?" });
  await leaveLive.waitFor();
  await shot(hunter, "leave-live-confirm-mobile");
  await click(leaveLive, "Leave campaign");
  await until(members, size => size === 0, "Leaving mid-session ends the membership");
  await until(roster, value => value === "", "Leaving mid-session frees the seat");
  await hunter.getByLabel("Campaign code").waitFor();
  assert.equal(await hunter.getByRole("button", { name: /The Sunken City/ }).count(), 0, "The campaign leaves the player's list");
  assert.equal(await hunter.getByText(/stays at the table|no longer in/).count(), 0, "A chosen leave is neither blocked nor a removal");
  await dm.getByText("No players yet.", { exact: false }).waitFor();
  await shot(hunter, "left-live-mobile");
  await shot(dm, "dm-after-leave-desktop");
  await rejoin();
  await until(roster, value => value === "brann", "Rejoining mid-session takes a seat");
  await hunter.getByText(/Live session/).first().waitFor();
  await dm.getByRole("button", { name: /^Remove Brann and .+ from the campaign$/ }).waitFor();
  await shot(hunter, "rejoined-live-mobile");

  // Even mid-battle a player may walk away; the battle keeps its order.
  await db.doc("games/" + gameId).update({ "combat.active": true });
  await click(hunter, "Leave campaign");
  await click(hunter.getByRole("alertdialog", { name: "Leave The Sunken City?" }), "Leave campaign");
  await until(members, size => size === 0, "Leaving mid-battle ends the membership");
  await until(roster, value => value === "", "Leaving mid-battle frees the seat");
  await db.doc("games/" + gameId).update({ "combat.active": false });

  // A member left without a Hunter (from before Leave removed players):
  // the DM's Remove removes that player too.
  await rejoin();
  await (await member.get()).docs[0].ref.update({ characterId: "", hunterName: "" });
  await dm.getByText("Waiting to bring a Hunter").waitFor();
  await shot(dm, "dm-no-hunter-desktop");
  await dm.getByRole("button", { name: /^Remove .+ from the campaign$/ }).click();
  const leftover = dm.getByRole("alertdialog", { name: /^Remove (?!Brann).+ from the campaign\?$/ });
  await leftover.waitFor();
  await click(leftover, "Remove");
  await until(members, size => size === 0, "The DM removes a member without a Hunter");
  await dm.getByText("No players yet.", { exact: false }).waitFor();
  assert.deepEqual(errors, []);
  console.log("Selected Hunter is brought in and shown; Leave (also mid-session and mid-battle), rejoin, DM Remove (with and without a Hunter) passed, and outsiders were refused.");
} catch (error) {
  for (const page of [dm, hunter]) if (page) console.error((await page.locator("body").innerText().catch(() => "")).slice(0, 900));
  console.error(errors);
  throw error;
} finally {
  await close();
}
