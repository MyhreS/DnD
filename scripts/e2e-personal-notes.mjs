// Personal notes save on their own as the player types: no "Review changes"
// bar, nothing to press, and a staged edit elsewhere on the sheet can never
// write an older copy of the notes back. Runs against the emulators.
import assert from "node:assert/strict";
import { previewFixture, requireEmulators } from "./preview-fixture.mjs";
import { setTimeout as sleep } from "node:timers/promises";
import { initializeApp as initializeAdmin } from "firebase-admin/app";
import { getAuth as getAdminAuth } from "firebase-admin/auth";
import { getFirestore as getAdminFirestore } from "firebase-admin/firestore";
import { chromium } from "playwright";

const PORT = 5202;
const projectId = requireEmulators();
const admin = initializeAdmin({ projectId }, "personal-notes-e2e");
const auth = getAdminAuth(admin);
const db = getAdminFirestore(admin);
const playerUid = "notes-e2e-player";
const characterId = "notes-e2e-hunter";
const legacyRef = db.doc("characters/appearance-e2e-legacy");
const sessionRef = db.doc("games/notes-e2e-session");

function unsignedCustomToken(uid) {
  const now = Math.floor(Date.now() / 1000);
  const encode = (value) => Buffer.from(JSON.stringify(value)).toString("base64url");
  return `${encode({ alg: "RS256", typ: "JWT" })}.${encode({
    iss: "emulator-test@demo-campaign-desk.iam.gserviceaccount.com",
    sub: "emulator-test@demo-campaign-desk.iam.gserviceaccount.com",
    aud: "https://identitytoolkit.googleapis.com/google.identity.identitytoolkit.v1.IdentityToolkit",
    iat: now, exp: now + 3600, uid,
  })}.emulator-signature`;
}

try { await auth.deleteUser(playerUid); } catch { /* absent */ }
await auth.createUser({ uid: playerUid, email: "notes-player@example.test", emailVerified: true, displayName: "Notes Player" });
await db.doc(`users/${playerUid}`).set({ uid: playerUid, email: "notes-player@example.test", firstName: "Notes", lastName: "Player" });
await db.doc(`characters/${characterId}`).set({
  id: characterId, ownerUid: playerUid, ownerEmail: "notes-player@example.test", ownerName: "Notes Player", campaignId: null,
  name: "Journal Keeper", classId: "warden", subclassId: null, background: "Old Hunter", level: 2, lastSeenLevel: 2,
  abilities: { str: 12, dex: 16, con: 14, int: 10, wis: 14, cha: 10 }, baseAbilities: { str: 12, dex: 16, con: 14, int: 10, wis: 14, cha: 10 },
  skillProficiencies: [], mainArmorId: null, addonArmorIds: [], studdedAddonIds: [], extraArmorIds: [], currentHp: 10, notes: "",
  // Existing notes matter: the bug only showed when the sheet already held some.
  sheet: { name: "Journal Keeper", class: "Hunter Warden", level: "2", hpCur: "10", pageNotes: "Old note." }, createdAt: Date.now(), updatedAt: Date.now(),
});

await sessionRef.set({
  title: "The Drowned Bell", dmUid: "notes-e2e-dm", dmName: "DM", campaignId: null, status: "active", sandbox: false,
  participantUids: [playerUid], participantRoster: [{ uid: playerUid, characterId, name: "Journal Keeper" }],
  createdAt: Date.now() - 60_000, startedAt: Date.now() - 60_000,
});

const savedNotes = async () => (await db.doc(`characters/${characterId}`).get()).data();
async function waitFor(check, label) {
  for (let attempt = 0; attempt < 40; attempt += 1) { if (await check()) return; await sleep(250); }
  throw new Error(label);
}

const { BASE, newContext, close } = await previewFixture(PORT, chromium, true);
const errors = [];
try {
  const page = await (await newContext({ viewport: { width: 1280, height: 900 } })).newPage();
  page.on("pageerror", (error) => errors.push(String(error)));
  // The test navigates mid-stream on purpose (full reloads). Firestore logs the
  // interrupted channel once and reconnects; the saves are checked directly below.
  const transient = ["Failed to load resource", "Could not reach Cloud Firestore backend"];
  page.on("console", (message) => { if (message.type() === "error" && !transient.some(text => message.text().includes(text))) errors.push(message.text()); });
  const token = unsignedCustomToken(playerUid);
  await page.goto(`${BASE}/?testToken=${encodeURIComponent(token)}`, { waitUntil: "domcontentloaded" });
  // The title screen also appears before sign-in, with disabled play buttons.
  await page.getByRole("navigation", { name: "Main menu" }).getByRole("link", { name: /as hunter/i }).waitFor();
  const chapter = name => page.getByRole("navigation", { name: "Hunter sheet" })
    .getByRole("button", { name, exact: true }).click();
  const notes = page.getByRole("textbox", { name: "Personal journal", exact: true });
  const openNotes = async () => {
    await page.goto(`${BASE}/character`); await page.getByText("Journal Keeper").first().waitFor();
    await page.getByRole("button", { name: /Edit Journal Keeper/ }).first().click();
    await chapter("Journal");
    await notes.waitFor();
  };
  const tray = page.getByText("Review changes");

  // Direct edits to a saved portrait must never recalculate a legacy sheet.
  await openNotes();
  const before = await savedNotes();
  await page.getByRole("button", { name: "Change figure", exact: true }).click();
  const appearance = page.getByRole("dialog", { name: "Hunter appearance" });
  await appearance.getByRole("button", { name: "Greyfang Bloodbound" }).click();
  await appearance.getByRole("button", { name: "Use appearance" }).click();
  await waitFor(async () => (await savedNotes())?.appearanceId === "greyfang", "The new appearance was not saved.");
  const changed = await savedNotes();
  assert.deepEqual(changed, { ...before, updatedAt: changed.updatedAt, appearanceId: "greyfang" });

  // 1. Typing saves on its own. No review bar appears.
  if (await notes.inputValue() !== "Old note.") throw new Error(`Existing notes did not load: ${await notes.inputValue()}`);
  await notes.fill("");
  await notes.click();
  await page.keyboard.type("The bell tolls at midnight.", { delay: 15 });
  if (await notes.inputValue() !== "The bell tolls at midnight.") throw new Error(`Typing did not show in the notes: ${await notes.inputValue()}`);
  await page.getByRole("region", { name: "Personal journal" }).getByText(/^(…|Saved|Saves automatically)$/).waitFor();
  if (await tray.count()) throw new Error("Typing personal notes opened the Review changes bar.");
  await waitFor(async () => (await savedNotes())?.sheet?.pageNotes === "The bell tolls at midnight.", "Personal notes were not saved automatically.");
  if (await tray.count()) throw new Error("The Review changes bar appeared after notes saved.");

  // 2. A staged edit elsewhere never writes older notes back when applied.
  await chapter("Hunter");
  await page.getByRole("button", { name: /^Resources/i }).first().click();
  await page.getByRole("button", { name: "Increase Favors" }).click();
  await waitFor(async () => (await savedNotes())?.favors === 1, "A Favor change did not save on its own.");
  if (await tray.count()) throw new Error("A sheet edit opened the Review changes bar.");
  await page.locator(".character-sheet-page-stack").last().getByRole("button", { name: /back/i }).first().click();
  await chapter("Journal");
  await notes.click(); await page.keyboard.press("End");
  await page.keyboard.type(" Bring silver.", { delay: 15 });
  await waitFor(async () => (await savedNotes())?.sheet?.pageNotes === "The bell tolls at midnight. Bring silver.", "Notes typed during a review were not saved.");
  await sleep(1500);
  const after = await savedNotes();
  if (after?.sheet?.pageNotes !== "The bell tolls at midnight. Bring silver.") throw new Error(`Applying another change overwrote the notes: ${after?.sheet?.pageNotes}`);
  if ((after?.favors ?? 0) !== 1) throw new Error("The staged Favor was not applied.");

  // 3. The notes are there after reopening.
  await openNotes();
  if (await notes.inputValue() !== "The bell tolls at midnight. Bring silver.") throw new Error("Notes did not survive reopening the sheet.");

  // 4. Session notes sit inline on the Journal leaf: add one, reload, it is still there.
  const sessionNotes = page.getByRole("textbox", { name: "Session notes", exact: true });
  // On a wide screen both leaves are open side by side.
  await sessionNotes.fill("The bell rang thirteen times.");
  await page.getByRole("button", { name: "Add to session", exact: true }).click();
  await waitFor(async () => (await sessionRef.collection("notes").get()).docs.some(d => d.data().body === "The bell rang thirteen times."), "Session note was not saved.");
  assert.equal(await sessionNotes.inputValue(), "", "The session note box did not clear after adding");
  await openNotes(); // a full page load
  await page.getByText("The bell rang thirteen times.").waitFor();
  assert.equal(await page.locator(".character-sheet-page-stack").count(), 0, "Session notes opened a separate page");

  await page.locator('.artwork-panel[data-active] canvas[data-hunter="greyfang"]').waitFor({ state: "attached" });
  assert.equal((await savedNotes()).appearanceId, "greyfang", "A later edit lost the hunter appearance");
  // The original builder stored structured choices without a paper sheet.
  // Choosing and resetting a look must leave those exact records intact.
  const legacy = { ...before, id: legacyRef.id, name: "Pilgrim of Dawn", classId: "bloodbound" };
  delete legacy.sheet;
  await legacyRef.set(legacy);
  // The roster has no figure shortcut; looks are changed inside the editor.
  await page.goto(BASE + "/character");
  assert.equal(await page.getByRole("button", { name: /Change figure/ }).count(), 0);
  const openLegacy = async () => {
    await page.goto(BASE + "/character");
    await page.getByRole("button", { name: /Edit Pilgrim of Dawn/ }).click();
    await page.getByRole("button", { name: "Change figure", exact: true }).click();
  };
  let checked = "Class default";
  for (const [label, id] of [
    ["Red Tusk Bloodbound", "redtusk"],
    ["Gravehand Bloodbound", "gravehand"],
    ["Pale Saint Bloodbound", "palesaint"],
    ["Class default", null],
  ]) {
    await openLegacy();
    await appearance.getByRole("button", { name: checked, pressed: true }).waitFor();
    await appearance.getByRole("button", { name: label }).click();
    await appearance.getByRole("button", { name: "Use appearance" }).click();
    await waitFor(async () => (await legacyRef.get()).data()?.appearanceId === id, "Legacy appearance did not save");
    const saved = (await legacyRef.get()).data();
    assert.deepEqual(saved, { ...legacy, appearanceId: id, updatedAt: saved.updatedAt });
    checked = label;
  }
  console.log("Appearance edits preserved both handwritten and sheet-less hunters.");
  if (errors.length) throw new Error(`Browser errors:\n${errors.join("\n")}`);
  console.log("Personal notes E2E passed: autosave while typing, no review bar, never overwritten by another sheet edit, persists.");
} finally {
  await close();
  await Promise.allSettled([db.recursiveDelete(sessionRef), legacyRef.delete(), db.doc(`characters/${characterId}`).delete(), db.recursiveDelete(db.doc(`users/${playerUid}`)), auth.deleteUser(playerUid)]);
}
