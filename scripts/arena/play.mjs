// Exercise the real menus, readers, client writes, callables and role checks.
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { chromium, webkit } from "playwright";
import { localBrowser, requireEmulators } from "../preview-fixture.mjs";
import { title, journal } from "./adventure.mjs";
import { observePage, refresh } from "./reload.mjs";
import { remote } from "./remote.mjs";
import { checkEquipment, checkSharedEquipment } from "./equipment.mjs";
import { audible, sound, tracks } from "./sound.mjs";

const button = (root, name) => root.getByRole("button", { name, exact: true });
const click = (root, name) => button(root, name).click();
const chapter = (dm, name) => click(dm.getByRole("navigation", { name: "Campaign chapters" }), name);
const resize = (page, width, height) => page.setViewportSize({ width, height });
const secrets = /Senn locked|Six men breathing|Allow ten minutes|cloak of clay|strip of grey cloth|lantern hand next/i;

// The visible text of the session screen, without its one-time "drag me to
// the TV" hint for a browser that has never opened the screen before.
const screenText = page => page.evaluate(() => {
  const hint = document.getElementById("session-screen-hint");
  return document.body.innerText.replace(hint && !hint.hidden ? hint.innerText : "", "").trim();
});

async function shot(page, label) {
  await page.evaluate(() => document.fonts.ready);
  const png = await page.screenshot({ path: "screenshots/arena/" + label + ".png" });
  const fit = await page.evaluate(() => {
    const doc = document.documentElement;
    return doc.scrollWidth <= innerWidth + 1 && (innerWidth < 980 || doc.scrollHeight <= innerHeight + 2);
  });
  assert.ok(fit, "Overflow at " + label);
  return png;
}

// Check the rendered session screen window. Image dimensions alone can be available
// before a browser has painted anything at all.
async function checkMap(dm, sessionScreen) {
  await sessionScreen.waitForFunction(() => document.images[0]?.naturalWidth > 900);
  await sessionScreen.evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done))));
  const pixels = await shot(sessionScreen, "map");
  const visible = await dm.evaluate(async png => {
    const image = new Image();
    image.src = "data:image/png;base64," + png;
    await image.decode();
    const ctx = document.createElement("canvas").getContext("2d");
    ctx.drawImage(image, 0, 0, 32, 18);
    const values = ctx.getImageData(0, 0, 32, 18).data;
    return values.filter((value, i) => i % 4 === 0 && value > 50).length;
  }, pixels.toString("base64"));
  assert.ok(visible > 120, "The chart must actually appear on the session screen");
}

async function inView(locator) {
  const visible = await locator.evaluate(el => {
    const rect = el.getBoundingClientRect();
    return rect.top >= 0 && rect.bottom <= innerHeight && rect.left >= 0 && rect.right <= innerWidth &&
      el.contains(document.elementFromPoint(rect.x + rect.width / 2, rect.y + rect.height / 2));
  });
  assert.ok(visible, String(locator) + " must be reachable without scrolling");
}

async function presentation(dm, context) {
  const opened = context.waitForEvent("page");
  await click(dm, "Open session screen");
  const sessionScreen = await opened;
  await resize(sessionScreen, 1280, 720);
  const code = await dm.locator(".desk-code strong").innerText();
  assert.match(code, /^[A-Z0-9]{3}-[A-Z0-9]{3}$/);
  const ready = sessionScreen.locator(".table-ready");
  await ready.waitFor();
  await sessionScreen.locator(".table-code").filter({ hasText: code }).waitFor();
  await sessionScreen.waitForFunction(() => ["--table-title", "--table-painting"].every(key =>
    document.querySelector("main").style.getPropertyValue(key).includes("blob:")));
  assert.equal(await screenText(sessionScreen), code);
  assert.equal(await ready.locator(".hall-hunter").count(), 0);
  await dm.getByText("Hall · Empty hall", { exact: true }).waitFor();
  await shot(sessionScreen, "welcome");
  await chapter(dm, "Journal");
  const handout = dm.getByRole("button", { name: /^Player handout/ });
  await handout.waitFor();
  assert.match(await dm.getByLabel("Private notes", { exact: true }).inputValue(), /Night Crossing/);
  await handout.click();
  await click(dm, "Present handout");
  await sessionScreen.getByText(journal[0].handout, { exact: true }).waitFor();
  assert.doesNotMatch(await sessionScreen.content(), secrets);
  await shot(sessionScreen, "handout");
  await click(dm, "Clear session screen");
  await sessionScreen.locator(".table-handout").waitFor({ state: "detached" });
  assert.equal(await screenText(sessionScreen), code);
  await ready.waitFor();
  await chapter(dm, "Media");
  const select = title => dm.getByRole("group", { name: "Media files" })
    .getByRole("button").filter({ hasText: title }).click();
  await select("DM guide");
  const page = n => dm.getByRole("region", { name: `Page ${n} of 4` }).locator("canvas").waitFor();
  await page(1);
  await click(dm, "Expand PDF");
  const find = dm.getByRole("searchbox", { name: "Find in PDF" });
  await find.fill("Senn Harl");
  await find.press("Enter");
  await page(3);
  await shot(dm, "guide");
  await click(dm, "Next page");
  await page(4);
  await click(dm, "Close");
  await click(dm, "Back to files");
  await select("Water beneath");
  await select("Rain at Lantern");
  assert.ok(await ready.isVisible(), "Previews must not take over the session screen");
  assert.equal(await sessionScreen.locator("audio,video").count(), 0);
  await dm.locator(".media-stage video").waitFor();
  await dm.waitForFunction(() => document.querySelector(".media-stage video")?.readyState >= 1);
  await shot(dm, "before-show");
  const file = name => dm.getByRole("group", { name, exact: true });
  // Maps have their own chapter.
  await chapter(dm, "Maps");
  await click(file("Lowmere · Ferry chart"), "Show image now");
  await checkMap(dm, sessionScreen);
  await chapter(dm, "Media");
  await select("Water beneath");
  await click(dm.getByRole("region", { name: "Private preview" }), "Play");
  await audible(dm);
  assert.equal(await sessionScreen.locator("audio").count(), 0);
  assert.equal(await sessionScreen.locator("img").count(), 1);
  await click(file("Rain at Lantern Quay"), "Play video now");
  await sessionScreen.waitForFunction(() => (document.querySelector("video")?.currentTime ?? 0) > .05);
  assert.equal(await sessionScreen.locator("video").evaluate(el => el.videoWidth), 1280);
  await click(dm, "Clear session screen");
  await sessionScreen.locator("video").waitFor({ state: "detached" });
  assert.equal(await sound(dm, el => el.paused), false);
  await ready.waitFor();
  await sessionScreen.close();
  await button(dm, "Open session screen").waitFor();
  assert.equal(await sound(dm, el => el.paused || el.muted), false);
  await click(dm, "Stop audio");
  await chapter(dm, "Sessions");
  console.log("DM notes stayed private. PDF search, handout, private previews, audio, video, welcome and session screen toggle passed.");
}

async function join(dm, hunter) {
  const code = await dm.locator(".desk-code strong").innerText();
  const opened = dm.context().waitForEvent("page");
  await click(dm, "Open session screen");
  const sessionScreen = await opened;
  await resize(sessionScreen, 1280, 720);
  await sessionScreen.locator(".table-ready .table-title").waitFor();
  const field = hunter.getByLabel("Campaign code");
  await inView(field);
  await field.pressSequentially("3dE--393");
  assert.equal(await field.inputValue(), "3DE-393");
  await field.fill("000000");
  await click(hunter, "Join campaign");
  await hunter.getByText(/No campaign has that code/).waitFor();
  await field.fill("");
  await field.pressSequentially(code.toLowerCase().replace("-", ""));
  assert.equal(await field.inputValue(), code);
  await shot(hunter, "join-hunter");
  await click(hunter, "Join campaign");
  const waiting = hunter.getByText("The session hasn’t started yet.");
  await waiting.waitFor();
  await shot(hunter, "waiting-hunter");
  await sessionScreen.waitForFunction(() => {
    const figure = document.querySelector(".hall-hunter");
    return figure?.style.getPropertyValue("--portrait").includes("blob:") &&
      (!document.querySelector(".hall-party canvas") || figure.dataset.painted);
  });
  assert.equal(await screenText(sessionScreen), code);
  assert.doesNotMatch(await sessionScreen.content(), /Silas Reed|Hugo Ash|arena-hunter|arena-silas|example.test/);
  await dm.getByText("Hall · 1 Hunter", { exact: true }).waitFor();
  await shot(sessionScreen, "lobby");
  await sessionScreen.close();
  await button(dm, "Open session screen").waitFor();
  assert.equal(await hunter.getByLabel("Table message").count(), 0);
  await hunter.getByRole("region", { name: "Selected hunter" }).waitFor();
  await click(dm, "Players");
  const party = dm.getByRole("region", { name: "Players", exact: true });
  await button(party, "View Silas Reed character sheet").waitFor();
  await shot(dm, "roster-dm");
  await resize(dm, 320, 568);
  await inView(button(party, "View Silas Reed character sheet"));
  await shot(dm, "roster-small");
  await click(party, "View Silas Reed character sheet");
  await dm.getByRole("dialog", { name: "Character sheet" }).waitFor();
  await shot(dm, "sheet-dm");
  await dm.keyboard.press("Escape");
  await click(dm, "Session screen");
  await resize(dm, 1280, 720);
  const key = new URL(hunter.url()).searchParams.get("campaign");
  assert.ok(key && !key.includes(code.replace("-", "")));
  await refresh(hunter);
  await waiting.waitFor();
  await hunter.getByRole("link", { name: "Campaigns" }).click();
  const saved = hunter.getByRole("button", { name: /The Last Ferry/ });
  await saved.waitFor();
  await shot(hunter, "campaigns-hunter");
  await saved.click();
  await waiting.waitFor();
  await click(dm, "New session");
  assert.equal(await dm.getByLabel("Search for a player or Hunter").count(), 0);
  await dm.getByLabel("Session name").fill("Night Crossing");
  await click(dm, "Create session");
  await dm.getByText("1 at the table", { exact: true }).waitFor();
  const picker = dm.getByRole("dialog");
  await click(dm, "Add media");
  for (const name of ["Lowmere · Ferry chart", "Water beneath the quay", "The Last Ferry · DM guide"]) await click(picker, name);
  await click(picker, "Add to session (3)");
  await click(dm, "New artifact");
  await picker.getByLabel("Name", { exact: true }).fill("Ferryman’s token");
  await picker.getByLabel("DM notes").fill("Senn locked the passage. Only the DM should know this.");
  await picker.getByLabel(/Player handout/).fill("A brass token engraved with six small oars.");
  await click(picker, "Save artifact");
  await click(dm, "Add from journal");
  await click(picker, "Start here · The Last Ferry");
  await click(picker, "Add to session (1)");
  await click(dm, "Add encounter");
  await picker.getByRole("button", { name: /Something on the line/ }).click();
  await click(picker, "Add to session (1)");
  await button(dm, "Open Ferryman’s token").waitFor();
  await picker.waitFor({ state: "hidden" });
  await refresh(dm);
  await button(dm, "Open Ferryman’s token").waitFor();
  await button(dm, "Open The Last Ferry · DM guide").waitFor();
  assert.equal(await dm.getByRole("listitem").filter({ hasText: /Ferryman’s token/ }).count(), 1);
  assert.doesNotMatch(await hunter.locator("body").innerText(), /Senn locked|Ferryman’s token|brass token/);
  await shot(dm, "prepared");
  await resize(dm, 390, 844);
  await shot(dm, "prepared-phone");
  await resize(dm, 1280, 720);
  assert.equal(await button(dm, "Manage players").count(), 0);
  await waiting.waitFor();
  await shot(dm, "waiting-dm");
  const session = new URL(dm.url()).searchParams.get("session");
  assert.ok(session);
  const previousLink = new URL(hunter.url());
  previousLink.search = new URLSearchParams({ session }).toString();
  await refresh(hunter, previousLink.href);
  await waiting.waitFor();
  assert.equal(await hunter.getByLabel("Table message").count(), 0);
  await hunter.getByRole("link", { name: "Campaigns" }).click();
  await saved.click();
  await waiting.waitFor();
  await click(dm, "Start session");
  // A live session brings the Hunter's session panel: Shop, notes and the screen.
  await hunter.getByRole("navigation", { name: "Session panel" }).waitFor();
  assert.equal(await hunter.getByLabel("Table message").count(), 0);
  await shot(hunter, "live-hunter");
  await click(dm, "Players");
  await dm.getByRole("list", { name: "Joined players" }).getByText("In session", { exact: true }).waitFor();
  await chapter(dm, "Journal");
  await click(dm, "Collapse controls");
  await click(dm, "Presentation controls");
  await button(dm, "View Silas Reed character sheet").waitFor();
  assert.equal(await button(dm, "Chat").count(), 0);
  assert.equal(await dm.locator(".desk-overview").count(), 0);
  await shot(dm, "players");
  await click(dm, "Session screen");
  await chapter(dm, "Sessions");
  console.log("Code entry, waiting, roster, saved membership, Players and automatic start passed.");
}

async function shop(dm, hunter) {
  await resize(dm, 980, 540);
  // One shop: the session heading only jumps to Controls → Shop.
  await click(dm, "Shop & loot");
  assert.equal(await dm.getByRole("dialog").count(), 0, "There is no second shop dialog");
  const controls = dm.getByRole("complementary", { name: "Presentation controls" });
  await controls.getByRole("heading", { name: /Select items for the store/ }).waitFor();
  assert.equal(await button(controls.getByRole("group", { name: "Control sections" }), "Shop").getAttribute("aria-pressed"), "true");
  assert.ok(await button(controls, "Open shop").isDisabled(), "An empty shop cannot open");
  await click(controls, "Add items");
  await controls.getByLabel("Search shop items").fill("Rope");
  await controls.getByRole("button", { name: /^\+\s*Rope/ }).click();
  await click(controls, "Done selecting");
  await controls.getByLabel("Shop name").fill("Merrit's Chandlery");
  const price = controls.getByLabel("Price for Rope");
  await price.fill("");
  await price.pressSequentially("3,50");
  // Controls scroll on their own; Open shop must be reachable there, never covered or clipped.
  const openShop = button(controls, "Open shop");
  await openShop.scrollIntoViewIfNeeded();
  await inView(openShop);
  await shot(dm, "stock-small");
  await resize(dm, 320, 568);
  await openShop.scrollIntoViewIfNeeded();
  await inView(openShop);
  await shot(dm, "stock-mobile");
  await resize(dm, 980, 540);
  // Opening the shop puts its wares on the session screen, in a window of its own.
  const [screen] = await Promise.all([dm.context().waitForEvent("page"), click(controls, "Open shop")]);
  await button(controls, "Close shop").waitFor();
  await screen.locator(".shop-cell").filter({ hasText: "Rope" }).getByText("3.5 GP").waitFor();
  // The hunter's shop is a section of the session panel; on a phone its Shop entry slides it up.
  await click(hunter.getByRole("navigation", { name: "Session panel" }), "Shop");
  const playerShop = hunter.locator('#session-panel [data-section="shop"]');
  const rope = playerShop.locator(".player-shop-item").filter({ hasText: "Rope" });
  const basket = playerShop.getByRole("region", { name: "Your basket" });
  const mine = playerShop.getByRole("status", { name: "Your purchase" });
  await playerShop.getByRole("heading", { name: "Merrit's Chandlery" }).waitFor();
  await rope.getByText("3.5 GP", { exact: true }).waitFor();
  await shot(hunter, "shop");
  await click(rope, "Add Rope");
  await click(basket, "Ask to buy · 3.5 GP");
  await mine.getByText(/waiting/).waitFor();
  // The heading counts the waiting request and jumps back to Controls → Shop.
  const sections = controls.getByRole("group", { name: "Control sections" });
  await click(sections, "Session screen");
  await click(dm, "Shop · 1 request");
  assert.equal(await button(sections, "Shop").getAttribute("aria-pressed"), "true");
  const request = controls.getByRole("region", { name: "Purchase requests" }).getByRole("article", { name: "Silas Reed buys" });
  await button(request, "Approve · 3.5 GP").waitFor();
  // Repricing the ware while a request waits makes that request stale.
  await price.fill("4");
  await click(controls, "Update shop");
  await request.getByText(/Rope changed in the shop/).waitFor();
  assert.ok(await button(request, "Approve · 3.5 GP").isDisabled());
  await click(request, "Decline");
  await request.waitFor({ state: "detached" });
  await mine.getByText(/said no/).waitFor();
  await click(mine, "Got it");
  await rope.getByText("4 GP", { exact: true }).waitFor();
  await price.fill("3.5");
  await click(controls, "Update shop");
  await rope.getByText("3.5 GP", { exact: true }).waitFor();
  await click(rope, "Add Rope");
  await click(basket, "Ask to buy · 3.5 GP");
  await click(request, "Approve · 3.5 GP");
  await playerShop.getByText("21.5 GP", { exact: true }).waitFor();
  await mine.getByText(/Bought ✓/).waitFor();
  await click(mine, "Got it");
  await click(controls, "Close shop");
  await playerShop.getByRole("heading", { name: "Merrit's Chandlery" }).waitFor({ state: "detached" });
  await playerShop.getByText("The shop is closed").waitFor();
  await screen.locator(".shop-grid").waitFor({ state: "detached" });
  await screen.close();
  await click(sections, "Session screen");
  // The sheet's Close slides it back down.
  await hunter.locator('#session-panel button[aria-label="Close"][aria-expanded]').click();
  await hunter.locator("#session-panel:not([data-sheet])").waitFor({ state: "attached" });
  console.log("DM opened the shop, hunter paid exactly 3.5 GP after approval.");
}

// The Hunter keeps their own sheet during a battle. They follow it through
// the compact battle in their session-screen mirror instead.
const tileOf = hunter => hunter.locator(".session-screen-mirror .table-battle");
const actingOn = page => page.locator(".battle-live-status strong, .session-screen-mirror .table-now strong").first().innerText();
const hunterTurn = (hunter, n) => tileOf(hunter).locator(".table-order-heading").getByText(`Turn ${n} of 2`, { exact: true }).waitFor();
const dmTurn = (dm, n) => dm.getByRole("region", { name: "Current turn" }).getByText(new RegExp(`Turn ${n} of 2`, "i")).waitFor();
const fighterRow = (hunter, name) => tileOf(hunter).locator(".table-turn").filter({ hasText: name });
const vital = (hunter, name, text) => hunter.locator(`.ledger-vital[data-vital="${name}"] b`).filter({ hasText: text }).first().waitFor();

async function battle(dm, hunter) {
  await resize(dm, 1280, 720);
  await chapter(dm, "Media");
  await click(dm.getByRole("group", { name: "Night crossing", exact: true }), "Play now");
  await dm.getByRole("region", { name: "Audio", exact: true }).getByText("Night crossing", { exact: true }).waitFor();
  await audible(hunter);
  // Mark the track, so a restarted copy of the same music fails the check.
  await sound(hunter, track => { track.arenaMark = "night-crossing"; });
  const checkMusic = async () => assert.deepEqual(
    await sound(hunter, track => [track.arenaMark, track.paused, track.muted]),
    ["night-crossing", false, false], "The same music must keep playing across battle transitions",
  );
  const tile = tileOf(hunter);
  await chapter(dm, "Battles");
  await dm.getByRole("heading", { name: /Something on the line/ }).waitFor();
  await dm.getByRole("button", { name: /^Start battle, .*Something on the line/ }).click();
  const picker = dm.getByRole("dialog", { name: "Choose enemies" });
  await click(picker, "Start battle");
  await dm.getByTestId("session-battle-screen").waitFor();
  await tile.waitFor();
  await checkMusic();
  await hunterTurn(hunter, 1);
  await dmTurn(dm, 1);
  const first = await actingOn(hunter);
  assert.ok(["Silas Reed", "Cable Leech"].includes(first));
  assert.equal(await actingOn(dm), first);
  // The battle no longer takes over the Hunter's page.
  assert.equal(await hunter.getByTestId("session-battle-screen").count(), 0);
  await button(hunter, "Open equipment slots").waitFor();
  await shot(hunter, "battle-tile");
  await checkSharedEquipment(dm, hunter, shot);
  await resize(hunter, 320, 568);
  await shot(hunter, "battle-tile-small");
  await resize(hunter, 390, 844);
  const controls = dm.locator(".battle-health-actions button");
  await button(dm, "Damage Cable Leech").waitFor();
  assert.ok(await controls.evaluateAll(rows => rows.length === 3 && rows.every(el =>
    el.scrollWidth <= el.clientWidth + 1 && el.getBoundingClientRect().height >= 44)), "Combat controls must fit their cards");
  await click(dm, "Damage Cable Leech");
  await dm.getByTestId("session-battle-screen").getByLabel("Add condition to Cable Leech").selectOption({ label: "Blinded" });
  await click(dm, "Next turn");
  // The DM and the hunter hear about the same transaction independently.
  await dmTurn(dm, 2);
  await hunterTurn(hunter, 2);
  assert.equal(await actingOn(dm), await actingOn(hunter));
  assert.notEqual(await actingOn(hunter), first);
  await fighterRow(hunter, "Cable Leech").locator(".table-chips li").filter({ hasText: /^Blinded/ }).waitFor();
  await fighterRow(hunter, "Cable Leech").getByText("6 / 7 HP", { exact: true }).waitFor();
  assert.doesNotMatch(await hunter.locator("body").innerText(), secrets);
  await shot(dm, "battle-dm");
  await shot(hunter, "battle-hunter");
  await click(hunter, "Expand session screen");
  await shot(hunter, "battle-hunter-expanded");
  await click(hunter, "Minimize session screen");
  await dm.getByLabel("Battle options").click();
  await click(dm.locator(".battle-popover:popover-open"), "End battle");
  await click(dm.getByRole("alertdialog"), "End battle");
  await tile.waitFor({ state: "detached" });
  await dm.getByText("No ongoing battle", { exact: true }).waitFor();
  await checkMusic();
  assert.equal(await hunter.getByText("A threat appears").count(), 0);
  assert.equal(await hunter.evaluate(() => window.scrollY), 0);
  await chapter(dm, "Sessions");
  await click(dm, "End session");
  await click(dm.getByRole("alertdialog"), "End session");
  await hunter.getByText("The session hasn’t started yet.").waitFor();
  assert.equal(await hunter.getByLabel("Table message").count(), 0);
  assert.equal(await hunter.locator(".session-screen-mirror").count(), 0);
  const campaignLink = hunter.url();
  const ended = new URL(campaignLink);
  const session = new URL(dm.url()).searchParams.get("session");
  assert.ok(session);
  ended.search = new URLSearchParams({ session }).toString();
  await refresh(hunter, ended.href);
  await hunter.getByText("Session history", { exact: true }).waitFor();
  assert.equal(new URL(hunter.url()).searchParams.get("session"), session);
  await refresh(hunter, campaignLink);
  await hunter.getByText("The session hasn’t started yet.").waitFor();
  await refresh(dm);
  await button(dm, "Open Ferryman’s token").waitFor();
  await click(dm, "Resume session");
  await chapter(dm, "Battles");
  await click(dm, "Resume battle");
  await dm.getByTestId("session-battle-screen").waitFor();
  // The Hunter's choice to watch the screen is remembered; its sound is not.
  await tile.waitFor();
  await button(hunter, "Enable sound").waitFor();
  assert.equal(await tracks(hunter), 0, "Old tracks must not return on resume");
  await fighterRow(hunter, "Cable Leech").getByText("6 / 7 HP", { exact: true }).waitFor();
  await fighterRow(hunter, "Cable Leech").locator(".table-chips li").filter({ hasText: /^Blinded/ }).waitFor();
  await refresh(hunter);
  await fighterRow(hunter, "Cable Leech").getByText("6 / 7 HP", { exact: true }).waitFor();
  await checkEquipment(hunter, true, shot);
  assert.equal(await button(hunter, "Next turn").count(), 0);
  assert.equal(await dm.getByLabel("Battle options").count(), 1);
  const opened = dm.context().waitForEvent("page");
  await click(dm, "Open session screen");
  const sessionScreen = await opened;
  await sessionScreen.locator(".hall-hunter").waitFor();
  await click(dm, "Session screen");
  await click(dm, "Show battle on session screen");
  await sessionScreen.locator(".table-battle").waitFor();
  await chapter(dm, "Sessions");
  await shot(dm, "in-session");
  await sessionScreen.mouse.move(210, 240);
  assert.equal(await sessionScreen.locator("button, input, summary, [role=button]").count(), 0);
  await shot(sessionScreen, "battle-overview");
  assert.doesNotMatch(await sessionScreen.content(), secrets);
  const second = await actingOn(hunter);
  await click(dm, "Next battle turn");
  await hunterTurn(hunter, 1);
  await dm.locator(".desk-quick-turn").getByText(/Turn 1 of 2/i).waitFor();
  await chapter(dm, "Battles");
  await dmTurn(dm, 1);
  assert.equal(await actingOn(dm), await actingOn(hunter), "Both seats must keep receiving live turns after a reload");
  await click(dm, "Previous battle turn");
  await dmTurn(dm, 2);
  await hunterTurn(hunter, 2);
  for (const seat of [dm, hunter]) {
    assert.equal(await actingOn(seat), second, "Correcting the turn must bring both seats back to the previous round");
  }
  assert.equal(await button(hunter, "Previous turn").count(), 0);
  await checkBattleControls(dm, hunter, sessionScreen);
  await sessionScreen.close();
  console.log("Prepared battle, shared damage and conditions, end, reload of both roles and resume passed.");
}

async function checkBattleControls(dm, hunter, sessionScreen) {
  const panel = dm.locator(".desk-quick-battle");
  const order = dm.getByRole("navigation", { name: "Turn order overview" });
  const silas = order.getByRole("button", { name: /Silas Reed/ });
  const tile = tileOf(hunter);
  await silas.click();
  await tile.locator(".table-now strong").getByText("Silas Reed").waitFor();
  await sessionScreen.locator(".table-turn[aria-current] .table-fighter strong").getByText("Silas Reed").waitFor();
  const points = panel.getByLabel("Battle amount for Silas Reed");
  const change = async (action, amount) => {
    await points.fill(String(amount));
    await click(panel, action);
    await panel.locator('[aria-busy=false]').waitFor();
    assert.equal(await panel.getByRole("alert").count(), 0);
  };
  // The DM's changes reach the Hunter's own sheet, not a separate battle view.
  await change("Temp HP", 5);
  await sessionScreen.getByText("+5 temp").waitFor();
  await vital(hunter, "health", "+5 temp");
  await change("Damage", 8);
  await sessionScreen.getByText("19 / 31 HP").waitFor();
  await vital(hunter, "health", /^19 \/ 31/);
  await change("Heal", 1);
  await vital(hunter, "health", /^20 \/ 31/);
  await fighterRow(hunter, "Silas Reed").getByText("20 / 31 HP").waitFor();
  await change("Add Madness", 3);
  await vital(hunter, "madness", /^7 \/ 13/);
  await change("Remove Madness", 1);
  await vital(hunter, "madness", /^6 \/ 13/);
  await sessionScreen.getByText("6 / 13 Madness").waitFor();
  await fighterRow(hunter, "Silas Reed").getByText("6 / 13 Madness").waitFor();
  await shot(dm, "battle-controls");
  await shot(sessionScreen, "battle-hunter-turn");
  const names = (await order.locator("button > span:last-of-type").allTextContents()).reverse();
  await order.locator("button").first().press("Alt+ArrowDown");
  for (const page of [dm, hunter, sessionScreen]) {
    await page.waitForFunction(expected => [...document.querySelectorAll(".battle-name > strong, .table-fighter strong")]
      .map(el => el.textContent).join("|") === expected.join("|"), names);
  }
  await refresh(hunter);
  await vital(hunter, "health", /^20 \/ 31/);
  await vital(hunter, "madness", /^6 \/ 13/);
  await tile.waitFor();
  assert.deepEqual(await tile.locator(".table-fighter strong").allTextContents(), names);
  assert.equal(await tile.locator(".table-now strong").textContent(), "Silas Reed");
  assert.equal(await hunter.locator("[data-grip]").count(), 0);
  console.log("DM changes to HP, temp HP, Madness and turn order reached the Hunter's sheet, their screen and the session screen, and survived a reload.");
}

export async function play({ DM, Hunter }) {
  requireEmulators();
  await mkdir("screenshots/arena", { recursive: true });
  const engine = process.argv.includes("--webkit") ? webkit : chromium;
  const { newContext, close } = await localBrowser([DM, Hunter], engine, true);
  const errors = [];
  const pages = [];
  try {
    console.time("Sign in and choose a campaign");
    const context = await newContext({ viewport: { width: 1280, height: 720 } });
    context.on("page", page => observePage(page, engine.name(), errors));
    const dm = await context.newPage();
    let preparations = 0;
    dm.on("request", request => {
      if (request.method() === "POST" && new URL(request.url()).pathname.endsWith("/prepareCampaign")) preparations++;
    });
    const hunter = await context.newPage();
    pages.push(dm, hunter);
    await resize(hunter, 390, 844);
    await Promise.all([dm.goto(DM, { waitUntil: "domcontentloaded" }), hunter.goto(Hunter, { waitUntil: "domcontentloaded" })]);
    await dm.getByRole("link", { name: /as DM/i }).click();
    // On a clean install these are lazy routes. Allow the same cold compile
    // time as the initial navigation without relaxing any in-session checks.
    const firstVisit = { timeout: 180_000 };
    await dm.getByRole("link", { name: title }).waitFor(firstVisit);
    await hunter.getByRole("link", { name: /as hunter/i }).click();
    await button(hunter, "Open Silas Reed").click(firstVisit);
    await hunter.getByRole("region", { name: "Live campaigns" }).waitFor();
    assert.equal(await hunter.getByRole("searchbox", { name: "Search campaigns" }).count(), 0);
    await dm.getByRole("link", { name: title }).click();
    await dm.getByText("No sessions yet.", { exact: true }).waitFor();
    assert.equal(await dm.getByText(/prepared encounters|21 entries|8 enemies|12 files/).count(), 0);
    await dm.getByRole("button", { name: /^Copy campaign code [A-Z0-9]{3}-[A-Z0-9]{3}$/ }).waitFor();
    assert.equal(preparations, 1, "Opening a pre-code campaign must reserve its code just once");
    await shot(dm, "campaign");
    await resize(dm, 320, 568);
    await shot(dm, "campaign-mobile");
    await inView(button(dm, "New session"));
    await inView(button(dm, "Collapse controls"));
    await inView(button(dm, "Open session screen"));
    assert.equal(await dm.locator(".desk-sessions .desk-choice").count(), 0);
    await resize(dm, 1280, 720);
    console.log("Independent accounts, empty session list and open phone controls passed.");
    console.timeEnd("Sign in and choose a campaign");
    console.time("Present to the table");
    await presentation(dm, context);
    console.timeEnd("Present to the table");
    console.time("Join, play and resume");
    await join(dm, hunter);
    await remote(dm, hunter, context, shot);
    await shop(dm, hunter);
    await battle(dm, hunter);
    console.timeEnd("Join, play and resume");
    assert.deepEqual(errors, []);
    console.log(engine.name(), "passed The Last Ferry in two isolated tabs without a Google login.");
  } catch (error) {
    console.error(error.message, errors);
    for (const [i, page] of pages.entries()) {
      await page.screenshot({ path: `screenshots/arena/failure-${i}.png`, timeout: 3000 }).catch(() => {});
    }
    throw error;
  } finally {
    await close();
  }
}
