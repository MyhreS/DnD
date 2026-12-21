/** Two independent browser sessions against a disposable local Firebase project. */
import assert from "node:assert/strict";
import { initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore } from "firebase-admin/firestore";
import { gzipSync } from "node:zlib";
import { chromium } from "playwright";
import { previewFixture, requireEmulators } from "./preview-fixture.mjs";

const projectId = requireEmulators();
assert.equal(process.env.FIREBASE_STORAGE_EMULATOR_HOST, "127.0.0.1:9199");
const admin = initializeApp({ projectId }, "live-campaign-test");
const db = getFirestore(admin);
const { BASE, newContext, close } = await previewFixture(5454, chromium, true);
const errors = [];
const button = (page, name) => page.getByRole("button", { name, exact: true });
const click = (page, name) => button(page, name).click();

async function actor(uid, width) {
  const email = uid + "@example.test";
  await getAuth(admin).createUser({ uid, email, emailVerified: true });
  await db.doc("users/" + uid).set({ uid, email, firstName: uid, lastName: "Tester" });
  const context = await newContext({ viewport: { width, height: 844 } });
  const page = await context.newPage();
  page.on("pageerror", error => errors.push(error.message));
  const signer = "emulator-test@demo-campaign-desk.iam.gserviceaccount.com";
  const iat = Math.floor(Date.now() / 1000);
  const parts = [{ alg: "RS256", typ: "JWT" }, {
    iss: signer, sub: signer, iat, exp: iat + 3600, uid,
    aud: "https://identitytoolkit.googleapis.com/google.identity.identitytoolkit.v1.IdentityToolkit",
  }].map(part => Buffer.from(JSON.stringify(part)).toString("base64url"));
  await page.goto(BASE + "/?testToken=" + [...parts, "emulator-signature"].join("."), { waitUntil: "domcontentloaded" });
  await page.getByRole("navigation", { name: "Main menu" }).getByRole("link", { name: /as hunter/i }).waitFor();
  return page;
}

let dm, hunter;
async function hunterKeepsSheet() {
  await hunter.getByRole("region", { name: "Selected hunter" }).waitFor();
  await hunter.waitForTimeout(500);
  assert.equal(await hunter.getByTestId("session-battle-screen").count(), 0, "A battle must not replace the hunter's sheet");
  assert.equal(await hunter.getByRole("button", { name: "Return to battle" }).count(), 0);
}
// The Players Card opens from its bar entry with every page, block and row
// filled in, filters, and its sheet closes again.
async function checkPlayersCard(page) {
  const entry = page.getByRole("navigation", { name: "Session panel" }).getByRole("button", { name: "Players Card", exact: true });
  await entry.click();
  const card = page.locator('[data-section="card"]');
  await card.getByLabel("Filter the Players Card").waitFor();
  const pages = card.locator(".players-card-page");
  assert.ok(await pages.count() >= 4, "The Players Card shows all its pages");
  for (const summary of await pages.locator("summary").all()) await summary.click();
  const stats = await card.evaluate(root => ({
    groups: root.querySelectorAll(".players-card-group").length,
    rows: root.querySelectorAll(".players-card-row").length,
    empty: [...root.querySelectorAll(".players-card-group h4, .players-card-row dt, .players-card-row dd")].filter(node => !node.textContent.trim()).length,
    bare: [...root.querySelectorAll(".players-card-group")].filter(group => !group.querySelector(".players-card-row")).length,
  }));
  assert.ok(stats.groups >= 50 && stats.rows >= 300, `The Players Card is incomplete: ${JSON.stringify(stats)}`);
  assert.equal(stats.empty + stats.bare, 0, `The Players Card has empty content: ${JSON.stringify(stats)}`);
  await card.getByLabel("Filter the Players Card").fill("grapple");
  await card.locator(".players-card-row").filter({ hasText: "Grapple" }).first().waitFor();
  assert.ok(await card.locator(".players-card-row").count() < 20, "The filter narrows the card");
  await card.getByLabel("Filter the Players Card").fill("");
  // The Players Card appears once: one PDF link in its heading, none inside Rules.
  const panel = page.locator("#session-panel");
  assert.equal(await panel.getByRole("button", { name: /Players Card PDF|Players Card · PDF/ }).count(), 1);
  assert.equal(await panel.locator(".rule-cover").count(), 0, "Rules must not repeat the Players Card");
  await panel.getByRole("button", { name: "Close", exact: true }).click();
  await card.waitFor({ state: "hidden" });
  // Rules is its own section with its own bar entry.
  await page.getByRole("navigation", { name: "Session panel" }).getByRole("button", { name: "Rules", exact: true }).click();
  const rules = page.locator('[data-section="rules"]');
  await rules.getByRole("searchbox", { name: "Search shared rules" }).waitFor();
  assert.equal(await rules.getByRole("button", { name: /Core Rulebook/ }).count(), 1, "Rules lists the books");
  await panel.getByRole("button", { name: "Close", exact: true }).click();
  await rules.waitFor({ state: "hidden" });
}
// Before a session starts the screen, shop and notes keep their bar entries
// and sections, disabled under a "Session has not started" veil.
async function checkIdleSections(page) {
  const rail = page.getByRole("navigation", { name: "Session panel" });
  const panel = page.locator("#session-panel");
  for (const [section, name] of [["screen", "Session screen"], ["shop", "Shop"], ["notes", "Session notes"]]) {
    await rail.getByRole("button", { name: `${name} (session has not started)`, exact: true }).click();
    const box = page.locator(`[data-section="${section}"][data-idle]`);
    await box.getByText("Session has not started", { exact: true }).waitFor();
    assert.equal(await box.locator(".session-idle-body[inert]").count(), 1, `${name} must be inert before the session`);
    await panel.getByRole("button", { name: "Close", exact: true }).click();
    await box.waitFor({ state: "hidden" });
  }
  assert.equal(await panel.locator(".session-panel-head h2").textContent(), "Session", "The panel keeps its Session title");
}
async function checkLiveSections(page) {
  assert.equal(await page.locator("#session-panel [data-idle]").count(), 0, "A live session enables every section");
  assert.equal(await page.getByRole("navigation", { name: "Session panel" }).getByRole("button", { name: "Shop", exact: true }).count(), 1);
}
// The DM's reference catalogue, as the workshop's Shop picker reads it.
const ware = (id, name, price) => ({ id, name, category: "Gear", type: "Adventuring gear", aliases: "", price,
  weight: "1 lb", carry: "Significant", facts: [], rules: [], notes: [], source: "Test", images: [] });
async function seedCatalogue(uid) {
  const worlds = await db.collection(`users/${uid}/worlds`).get();
  assert.equal(worlds.size, 1);
  const items = [ware("ref-rope", "Rope", "Buy 1 GP"), ware("ref-lantern", "Gilded Lantern", "Buy 12 GP")];
  await worlds.docs[0].ref.update({
    referenceCatalogue: gzipSync(JSON.stringify({ items, albums: [], links: {}, imports: [] })),
  });
}
// One shop: the DM opens it in Controls → Shop, the session screen and the
// player's Shop both show it, a purchase is asked for and approved, and
// closing it (in Controls or from the session heading) closes it everywhere.
async function checkOneShop(dm, hunter) {
  const controls = dm.getByRole("complementary", { name: "Presentation controls" });
  const sections = controls.getByRole("group", { name: "Control sections" });
  const playerShop = hunter.locator('#session-panel [data-section="shop"]');
  const ware = name => playerShop.locator(".player-shop-item").filter({ hasText: name });
  // The session heading's shop entry only jumps to Controls → Shop.
  await click(dm, "Shop & loot");
  assert.equal(await dm.getByRole("dialog").count(), 0, "There is no second shop dialog");
  await controls.getByRole("heading", { name: /Select items for the store/ }).waitFor();
  assert.equal(await sections.getByRole("button", { name: "Shop", exact: true }).getAttribute("aria-pressed"), "true");
  await click(controls, "Add items");
  await controls.getByLabel("Search shop items").fill("gilded");
  await controls.getByRole("button", { name: /Gilded Lantern/ }).click();
  await controls.getByLabel("Search shop items").fill("rope");
  await controls.getByRole("button", { name: /^\+\s*Rope/ }).click();
  await click(controls, "Done selecting");
  await controls.getByLabel("Shop name").fill("The Grey Market");
  const [screen] = await Promise.all([dm.context().waitForEvent("page"), click(controls, "Open shop")]);
  await button(controls, "Close shop").waitFor();
  // The session screen shows the wares.
  await screen.locator(".shop-cell").filter({ hasText: "Gilded Lantern" }).getByText("12 GP").waitFor();
  await screen.locator(".shop-cell").filter({ hasText: "Rope" }).waitFor();
  await screen.screenshot({ path: "screenshots/campaign-live-one-shop-screen.png" });
  // The hunter sees the same shop and asks to buy the lantern.
  await click(hunter.getByRole("navigation", { name: "Session panel" }), "Shop");
  await playerShop.getByRole("heading", { name: "The Grey Market" }).waitFor();
  await ware("Gilded Lantern").getByText("12 GP").waitFor();
  await ware("Rope").waitFor();
  await hunter.screenshot({ path: "screenshots/campaign-live-one-shop-player.png" });
  const basket = playerShop.getByRole("region", { name: "Your basket" });
  const mine = name => playerShop.getByRole("status", { name });
  const shot = (page, name) => page.screenshot({ path: `screenshots/campaign-live-shop-${name}.png` });
  await click(ware("Gilded Lantern"), "Add Gilded Lantern");
  await click(basket, "Ask to buy · 12 GP");
  await mine("Your purchase").getByText(/waiting/).waitFor();
  // The DM approves it in the same Shop tab: gold and the item change hands.
  const requests = controls.getByRole("region", { name: "Purchase requests" });
  const request = name => requests.getByRole("article", { name });
  await request("Aster buys").getByText("Gilded Lantern").waitFor();
  await dm.screenshot({ path: "screenshots/campaign-live-one-shop-dm.png" });
  await dm.setViewportSize({ width: 393, height: 852 });
  await requests.scrollIntoViewIfNeeded();
  await dm.screenshot({ path: "screenshots/campaign-live-one-shop-dm-phone.png" });
  await dm.setViewportSize({ width: 1280, height: 844 });
  await click(request("Aster buys"), "Approve · 12 GP");
  await mine("Your purchase").getByText(/Bought ✓/).waitFor();
  let aster = (await db.doc("characters/live-test").get()).data();
  assert.equal(aster.coins, 38);
  assert.ok(aster.customItems.some(item => item.name === "Gilded Lantern"), "The custom ware lands with the hunter");
  await click(mine("Your purchase"), "Got it");
  // A basket of two wares (Rope ×2 + a lantern) at the hunter's own price:
  // the DM counters, the hunter accepts, gold and items move once.
  await click(ware("Rope"), "Add Rope");
  await click(ware("Rope"), "One more Rope");
  await click(ware("Gilded Lantern"), "Add Gilded Lantern");
  await basket.getByText("Total 14 GP").waitFor();
  await basket.getByLabel("Offered price in GP").fill("10");
  await shot(hunter, "basket-player");
  await click(basket, "Ask to buy · 10 GP");
  await mine("Your purchase").getByText(/you offer 10 GP/).waitFor();
  await request("Aster buys").getByText("Rope ×2").waitFor();
  await request("Aster buys").getByText(/Offers/).waitFor();
  await requests.screenshot({ path: "screenshots/campaign-live-shop-basket-dm.png" });
  await click(request("Aster buys"), "Counter");
  await request("Aster buys").getByLabel("Counter price in GP").fill("12");
  await click(request("Aster buys"), "Send counter");
  await request("Aster buys").getByText(/You countered/).waitFor();
  await requests.screenshot({ path: "screenshots/campaign-live-shop-counter-dm.png" });
  await mine("Your purchase").getByText(/counters: 12 GP/).waitFor();
  await shot(hunter, "counter-player");
  await click(mine("Your purchase"), "Accept 12 GP");
  await mine("Your purchase").getByText(/Bought ✓/).waitFor();
  await request("Aster buys").waitFor({ state: "detached" });
  aster = (await db.doc("characters/live-test").get()).data();
  assert.equal(aster.coins, 26, "the countered price is paid");
  assert.equal(aster.inventory.find(entry => entry.itemId === "rope").qty, 2, "both ropes land");
  assert.equal(aster.customItems.filter(item => item.name === "Gilded Lantern").length, 2);
  await click(mine("Your purchase"), "Got it");
  // Selling: the hunter offers their spare coat at 60, the DM counters 45.
  await playerShop.getByRole("tab", { name: "Sell" }).click();
  const selling = playerShop.getByRole("region", { name: "Items to sell" });
  await click(ware("Hunter Leather Coat"), "Add Hunter Leather Coat");
  await selling.getByText("Value 50 GP").waitFor();
  await selling.getByLabel("Asking price in GP").fill("60");
  await shot(hunter, "sell-player");
  await click(selling, "Ask to sell · 60 GP");
  await request("Aster sells").getByText("Sell", { exact: true }).waitFor();
  await dm.setViewportSize({ width: 393, height: 852 });
  await requests.scrollIntoViewIfNeeded();
  await shot(dm, "sell-dm-phone");
  await dm.setViewportSize({ width: 1280, height: 844 });
  await requests.screenshot({ path: "screenshots/campaign-live-shop-sell-dm.png" });
  await click(request("Aster sells"), "Counter");
  await request("Aster sells").getByLabel("Counter price in GP").fill("45");
  await click(request("Aster sells"), "Send counter");
  await click(mine("Your sale"), "Accept 45 GP");
  await mine("Your sale").getByText(/Sold ✓/).waitFor();
  aster = (await db.doc("characters/live-test").get()).data();
  assert.equal(aster.coins, 71, "the sale pays the hunter");
  assert.ok(!aster.inventory.some(entry => entry.itemId === "hunter-leather-coat"), "the sold coat is gone");
  await click(mine("Your sale"), "Got it");
  // Cancelling a request takes it off the DM's queue and moves nothing.
  await playerShop.getByRole("tab", { name: "Buy" }).click();
  await click(ware("Rope"), "Add Rope");
  await click(basket, "Ask to buy · 1 GP");
  await request("Aster buys").waitFor();
  await click(mine("Your purchase"), "Cancel request");
  await mine("Your purchase").getByText(/cancelled/).waitFor();
  await requests.waitFor({ state: "detached" });
  assert.equal((await db.doc("characters/live-test").get()).get("coins"), 71, "cancelling moves no gold");
  await click(mine("Your purchase"), "Got it");
  // Closing in Controls closes it for the player and clears the screen.
  await click(controls, "Close shop");
  await playerShop.getByText("The shop is closed").waitFor();
  await screen.locator(".shop-grid").waitFor({ state: "detached" });
  // Reopen; a change from anywhere else (here: the stored shop) closes it everywhere too.
  await click(controls, "Open shop");
  await ware("Rope").waitFor();
  await screen.locator(".shop-grid").waitFor();
  const gameId = new URL(dm.url()).searchParams.get("session");
  await db.doc("games/" + gameId).update({ "shop.open": false });
  await playerShop.getByText("The shop is closed").waitFor();
  await screen.locator(".shop-grid").waitFor({ state: "detached" });
  await button(controls, "Close shop").waitFor({ state: "detached" });
  await screen.close();
  await click(sections, "Session screen");
  await click(hunter.locator("#session-panel"), "Close");
  await playerShop.waitFor({ state: "hidden" });
}
try {
  // A sparse pre-sheet character without a mirrored id or ability map used
  // to abort the subscription, making every other hunter disappear as well.
  const older = db.doc("characters/legacy-invite");
  const original = { ownerUid: "old-player", ownerName: "Visitor", name: "Marlowe", level: 2 };
  await older.set(original);
  await db.doc("characters/live-test").set({
    id: "live-test", ownerUid: "wanderer", ownerName: "Test Player", name: "Aster", level: 3,
    classId: "warden", campaignId: null, subclassId: null, background: "Old Hunter",
    abilities: { str: 12, dex: 16, con: 14, int: 10, wis: 14, cha: 10 },
    baseAbilities: { str: 12, dex: 16, con: 14, int: 10, wis: 14, cha: 10 },
    skillProficiencies: [], mainArmorId: null, addonArmorIds: [], studdedAddonIds: [], extraArmorIds: [],
    currentHp: 24, coins: 50, inventory: [{ itemId: "hunter-leather-coat", qty: 1 }], sheet: { name: "Aster", class: "Hunter Warden", level: "3", hpCur: "24", hpMax: "28", ac: "15" },
    createdAt: Date.now(), updatedAt: Date.now(),
  });
  [dm, hunter] = await Promise.all([actor("storyteller", 1280), actor("wanderer", 390)]);
  const choose = name => click(dm, name);
  const chapter = name => click(dm.getByRole("navigation", { name: "Campaign chapters" }), name);
  const wait = name => button(dm, name).waitFor();
  await dm.getByRole("link", { name: /as DM/i }).click();
  await hunter.getByRole("link", { name: /as hunter/i }).click();
  await click(hunter, "Open Aster");
  await hunter.getByRole("region", { name: "Live campaigns" }).waitFor();
  await dm.getByLabel("New campaign").fill("The Sunken City");
  await choose("Create campaign");
  await wait("New session");
  await seedCatalogue("storyteller");
  await chapter("Media");
  await dm.getByLabel("Choose media files").setInputFiles({
    name: "DM reference.pdf", mimeType: "application/pdf", buffer: await dm.pdf(),
  });
  await choose("PDFs");
  await dm.getByRole("button", { name: /DM reference/ }).click();
  await dm.locator(".pdf-scroll canvas").waitFor();
  const link = dm.getByRole("link", { name: "Download PDF" });
  const url = await link.getAttribute("href");
  assert.match(url, /^blob:/);
  assert.equal(await button(dm, "Show on session screen").count(), 0);
  await choose("Organize");
  await dm.getByLabel("Folder", { exact: true }).fill("Rules");
  await choose("Save changes");
  await choose("Back to files");
  await dm.waitForFunction(href => !document.querySelector(".pdf-reader") &&
    !Array.from(document.links).some(a => a.href === href), url);
  await dm.reload();
  await wait("New session");
  await chapter("Media");
  await dm.getByLabel("Media folder").selectOption({ label: "Rules" });
  await dm.getByRole("button", { name: /DM reference/ }).click();
  await dm.locator(".pdf-scroll canvas").waitFor();
  await choose("Delete");
  await choose("Delete file");
  await dm.getByText("Drop files here", { exact: false }).waitFor();
  await chapter("Journal");
  await button(dm, "New entry").first().click();
  await dm.getByLabel("Entry title").fill("Never publish");
  await dm.getByLabel("Private notes", { exact: true }).fill("Sealed campaign canary");
  await choose("Save");
  await dm.getByText("Saved", { exact: true }).first().waitFor();
  await chapter("Bestiary");
  await choose("New enemy");
  await choose("Ash Hound");
  const tactics = dm.getByLabel("DM tactics", { exact: true });
  const longNote = "An unusually long description. ".repeat(320) + "Private canary";
  await tactics.fill(longNote);
  assert.equal(await tactics.inputValue(), longNote);
  await choose("Save enemy");
  await dm.getByRole("heading", { name: "Ash Hound" }).waitFor();
  await chapter("Battles");
  await choose("New encounter");
  await dm.getByLabel("Encounter name").fill("Private shoreline");
  const enemy = dm.getByRole("button", { name: /Ash Hound/ });
  await enemy.click();
  await enemy.click();
  await choose("Save encounter");
  await wait("Edit");
  await dm.reload();
  await wait("New session");
  await chapter("Battles");
  await dm.getByRole("heading", { name: "Private shoreline", exact: true }).waitFor();
  await chapter("Bestiary");
  await choose("Edit enemy");
  assert.equal(await tactics.inputValue(), longNote);
  await choose("Cancel");
  await chapter("Sessions");
  await choose("New session");
  // Two DM windows follow the same live campaign independently. No open
  // confirmation or unsent item can be redirected when another window acts.
  await dm.getByLabel("Session name").fill("Abandoned draft");
  await choose("Create session");
  await wait("Discard session");
  const peer = await dm.context().newPage();
  peer.on("pageerror", error => errors.push(error.message));
  await peer.goto(dm.url());
  await choose("Discard session");
  const stale = dm.getByRole("alertdialog", { name: "Discard session?" });
  await stale.waitFor();
  await click(peer, "Discard session");
  await click(peer.getByRole("alertdialog"), "Discard session");
  await click(peer, "New session");
  await peer.getByLabel("Session name").fill("Shallows");
  await click(peer, "Create session");
  await peer.getByRole("heading", { name: "Shallows" }).waitFor();
  await dm.getByRole("button", { name: /Shallows/ }).waitFor();
  assert.equal(await stale.count(), 0, "A discard must never target the replacement lobby");
  await dm.getByRole("button", { name: /Shallows/ }).click();
  await wait("Start session");
  assert.equal(await button(dm, "Manage players").count(), 0);
  const code = await dm.locator(".desk-code strong").innerText();
  assert.match(code, /^[A-Z0-9]{3}-[A-Z0-9]{3}$/);
  await hunter.getByLabel("Campaign code").fill(code.toLowerCase());
  await click(hunter, "Join campaign");
  await hunter.getByText("The session hasn’t started yet.").waitFor();
  // Outside a session the live sections show as not started; the Players Card works.
  await checkIdleSections(hunter);
  await checkPlayersCard(hunter);
  await dm.getByText("1 at the table").waitFor();
  await choose("Players");
  await wait("View Aster character sheet");
  assert.equal(await dm.getByText("Marlowe").count(), 0);
  await choose("Session screen");
  assert.deepEqual((await older.get()).data(), original);
  assert.equal(await hunter.getByRole("searchbox", { name: "Search campaigns" }).count(), 0);
  assert.equal(await hunter.getByRole("button", { name: "Show previous campaigns" }).count(), 0);
  assert.equal(await hunter.getByRole("link", { name: /Play as DM/ }).count(), 0);
  assert.equal(await hunter.getByLabel("Table message").count(), 0);
  await choose("Start session");
  // A live session puts the session panel (notes, shop, screen) beside the sheet.
  // Desktop shows the panel itself; phones show its entries in the bar.
  await hunter.getByRole("navigation", { name: "Session panel" })
    .or(hunter.getByRole("complementary", { name: "Session", exact: true })).waitFor();
  assert.equal(await hunter.getByLabel("Table message").count(), 0);
  await hunter.locator("#session-panel [data-idle]").first().waitFor({ state: "detached" });
  await checkLiveSections(hunter);
  await checkPlayersCard(hunter);
  // Nothing is shared yet: the hunter's session screen shows the hall, not a dark box.
  await click(hunter.getByRole("navigation", { name: "Session panel" }), "Session screen");
  const tile = hunter.getByRole("region", { name: "Session screen" });
  await tile.getByRole("img", { name: "One Hunter in the hall" }).waitFor();
  await tile.locator(".desk-session-screen-hall i").waitFor();
  assert.equal(await tile.getByText("The session screen is dark").count(), 0);
  await hunter.waitForTimeout(400);
  await hunter.screenshot({ path: "screenshots/campaign-live-screen-hall.png" });
  await checkOneShop(dm, hunter);
  await choose("Players");
  await dm.getByRole("list", { name: "Joined players" }).getByText("In session", { exact: true }).waitFor();
  await choose("Session screen");
  // The hunter's panel always has a Battle section: "No battle" until one starts.
  const battleSection = hunter.locator('#session-panel [data-section="battle"]');
  await battleSection.getByText("No battle", { exact: true }).waitFor({ state: "attached" });
  await chapter("Battles");
  await wait("Start battle");
  await choose("Edit");
  await dm.getByLabel("Opponent for enemy 1").selectOption({ label: "Aster" });
  await choose("Save encounter");
  await choose("Start battle with Private shoreline");
  const dialog = dm.getByRole("dialog");
  await click(dialog, "Start battle");
  await dm.locator(".battle-target").waitFor();
  // The hunter keeps their sheet; the battle is theirs to follow on the session screen.
  await hunterKeepsSheet();
  assert.doesNotMatch(await hunter.locator("body").innerText(), /Never publish|canary|Private shoreline|vs\. Aster/);
  // …and its round and turn show live in the panel's Battle section.
  await battleSection.getByText("Round 1", { exact: true }).waitFor({ state: "attached" });
  assert.match(await battleSection.textContent(), /Now acting|You’re up/);
  // The battle replaces the hall on the hunter's screen.
  await tile.locator(".table-battle").waitFor();
  assert.equal(await tile.locator(".session-screen-lobby").count(), 0);
  await click(tile, "Turn session screen off");
  await click(peer.getByRole("navigation", { name: "Campaign chapters" }), "Battles");
  await peer.getByLabel("Battle options").click();
  await click(peer.locator(".battle-popover:popover-open"), "End battle");
  const oldFight = peer.getByRole("alertdialog", { name: "End battle?" });
  await oldFight.waitFor();
  await dm.getByLabel("Battle options").click();
  await click(dm.locator(".battle-popover:popover-open"), "End battle");
  await click(dm.getByRole("alertdialog"), "End battle");
  await oldFight.waitFor({ state: "detached" });
  await battleSection.getByText("No battle", { exact: true }).waitFor({ state: "attached" });
  await choose("New battle");
  await dialog.locator("select").selectOption({ index: 1 });
  await click(dialog, "Start new battle");
  await dm.getByTestId("session-battle-screen").waitFor();
  await dm.locator(".battle-views button").click();
  assert.equal(await oldFight.count(), 0);
  await click(peer.getByRole("navigation", { name: "Campaign chapters" }), "Sessions");
  await peer.getByLabel("Session options").click();
  await click(peer, "Create item");
  const unsent = peer.getByRole("dialog", { name: "Create an item" });
  await unsent.getByLabel("Name", { exact: true }).fill("Unpublished loot");
  await choose("End session");
  await click(dm.getByRole("alertdialog"), "End session");
  await wait("Resume session");
  // Ending the session disables the hunter's live sections again, without a reload.
  await hunter.locator('#session-panel [data-section="shop"][data-idle]').waitFor({ state: "attached" });
  await unsent.waitFor({ state: "detached" });
  await dm.reload();
  await choose("Resume session");
  await chapter("Battles");
  await choose("Resume battle");
  await dm.getByTestId("session-battle-screen").waitFor();
  await hunterKeepsSheet();
  await chapter("Battles");
  await choose("Battle history");
  await dm.getByText("Battle 1", { exact: true }).first().waitFor();
  await peer.getByLabel("Session options").waitFor();
  assert.equal(await unsent.count(), 0, "The old loot form must stay closed after resuming");
  assert.doesNotMatch(await hunter.locator("body").innerText(), /Unpublished loot/);
  await peer.close();
  const gameId = new URL(dm.url()).searchParams.get("session");
  const live = db.doc("games/" + gameId);
  assert.equal((await live.collection("battles").get()).size, 1);
  assert.equal((await live.collection("combatants").get()).size, 3);
  assert.equal((await live.collection("battleView").get()).size, 3);
  for (const row of (await live.collection("battleView").get()).docs) {
    assert.doesNotMatch(JSON.stringify(row.data()), /targetId|baseStats|enemyTemplateId|canary|Private shoreline/);
  }
  assert.deepEqual(errors, []);
  console.log("Campaign persisted after reload. Two DM windows and a Hunter passed stale-dialog dismissal, hunter selection, joining by code, the live roster, private matchups, two battles and resume.");
} catch (error) {
  for (const page of [dm, hunter]) if (page) console.error((await page.locator("body").innerText().catch(() => "")).slice(0, 750));
  console.error(errors);
  throw error;
} finally {
  await close();
}
