import assert from "node:assert/strict";
import sharp from "sharp";
import { chromium, webkit } from "playwright";
import { previewFixture } from "./preview-fixture.mjs";
import { testBattleShortcut, testTableBattle } from "./table-battle.mjs";

const privateText = "Keep the tunnel behind the altar secret";
const handout = "A bell sounds in the east tower.";
const map = {
  name: "Secret-map.png", mimeType: "image/png",
  buffer: Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/aZkAAAAASUVORK5CYII=", "base64"),
};

const button = (root, name) => root.getByRole("button", { name, exact: true });
const textBox = (root, name) => root.getByRole("textbox", { name, exact: true });

async function checkDeskBounds(page) {
  // Exercise the header with a wide local font and a nonzero safe area in both browser engines.
  const styles = await page.addStyleTag({ content: `
    :root { --safe-top: 53px; --safe-bottom: 34px; }
    .desk-bar { --font-display: monospace; }
  ` });
  for (const width of [390, 980, 1300, 1301, 1366, 1440]) {
    await page.setViewportSize({ width, height: 844 });
    const fits = await page.locator(".desk-bar").evaluate(bar => {
      const bounds = bar.getBoundingClientRect();
      const root = document.documentElement;
      if ([...bar.querySelectorAll("a, button")].some(control => control.checkVisibility() && control.getBoundingClientRect().top < 53)) return false;
      if (innerWidth >= 980 && [...document.querySelectorAll(".campaign-chapter, .desk-console")].some(
        el => el.getBoundingClientRect().bottom > innerHeight - 34 + 1,
      )) return false;
      const inside = el => {
        const { left, right } = el.getBoundingClientRect();
        return left >= bounds.left - 1 && right <= bounds.right + 1;
      };
      // On narrow screens the chapter tabs are one horizontally scrolling row.
      const nav = bar.querySelector("nav");
      const tabs = !nav || nav.scrollWidth <= nav.clientWidth + 1 || getComputedStyle(nav).overflowX === "auto";
      return root.scrollWidth <= root.clientWidth && tabs && (!nav || inside(nav)) &&
        [...bar.querySelectorAll("a, button")].filter(control => control.checkVisibility() && !nav?.contains(control)).every(inside) &&
        (!nav || nav.scrollWidth > nav.clientWidth + 1 || [...nav.querySelectorAll("button")].every(inside));
    });
    assert.ok(fits, "The GM controls and join code must fit inside the safe area at " + width + "px");
  }
  await styles.evaluate(node => node.remove());
  await page.setViewportSize({ width: 1280, height: 720 });
}

async function checkMist(ready, moving) {
  const layers = await ready.evaluate(hall => {
    const party = hall.querySelector(".hall-party");
    const back = getComputedStyle(party, "::before");
    const front = getComputedStyle(party, "::after");
    const floor = getComputedStyle(hall, "::after");
    const hunter = party.querySelector(".hall-hunter").getBoundingClientRect();
    const fogTop = parseFloat(front.top);
    return {
      loaded: [back, front, floor].every(layer => layer.backgroundImage.includes("blob:")),
      moving: [back, front, floor].every(layer => layer.animationName !== "none"),
      acrossCoats: fogTop > hunter.top + .1 * hunter.height && fogTop + parseFloat(front.height) >= hunter.bottom,
    };
  });
  assert.deepEqual(layers, { loaded: true, moving, acrossCoats: true });
}

async function run(browser) {
  const { BASE, newContext, close } = await previewFixture(5221, browser);
  const errors = [];
  try {
    const context = await newContext({ viewport: { width: 1280, height: 720 } });
    context.on("page", page => page.on("pageerror", error => errors.push(error.message)));
    const page = await context.newPage();
    const nav = page.getByRole("navigation", { name: "Campaign chapters" });
    const chapter = name => button(nav, name).click();
    await page.goto(BASE + "/play/dm?preview=admin.dm&world=preview-world&session=preview-game&game=history");
    await button(page, "Collapse controls").waitFor({ timeout: 60_000 });
    assert.deepEqual(await nav.getByRole("button").allTextContents(), ["Sessions", "Journal", "Notes", "Battles", "Bestiary", "Gear", "Rites", "Traits", "Maps", "Media", "Rules"]);
    assert.equal(await page.getByTestId("session-battle-screen").count(), 0);
    await chapter("Battles");
    await page.getByTestId("session-battle-screen").waitFor();

    const dock = page.getByRole("complementary", { name: "Presentation controls" });
    const overview = dock.getByRole("region", { name: "Session screen" });
    assert.equal(await button(overview, "Open session screen").count(), 1);
    assert.equal(await button(overview, "Clear session screen").count(), 0, "Nothing is shown, so there is nothing to clear");
    await button(page, "Collapse controls").click();
    assert.equal(await page.getByRole("button", { name: /^(Open|Clear) screen$/ }).count(), 0);
    await checkDeskBounds(page);
    await button(page, "Presentation controls").click();
    const opened = context.waitForEvent("page");
    await button(page, "Open session screen").click();
    const sessionScreen = await opened;
    await sessionScreen.locator("main").waitFor({ state: "attached" });
    const ready = sessionScreen.locator(".table-ready");
    await ready.waitFor();
    await dock.getByText("Hall · 2 Hunters", { exact: true }).waitFor();
    assert.equal(await dock.locator(".desk-session-screen-hall i").count(), 2);
    await sessionScreen.evaluate(() => {
      document.documentElement.requestFullscreen = async () => { window.fullscreenRequested = true; };
    });
    await sessionScreen.mouse.click(320, 240);
    await sessionScreen.keyboard.press("Enter");
    assert.equal(await sessionScreen.evaluate(() => !!window.fullscreenRequested), false, "Focusing the session screen must leave the window size alone");
    await checkDeskBounds(page);
    // The screen opens at its real route (never about:blank) and its title
    // names the campaign; nothing else private reaches the window.
    assert.equal(await sessionScreen.evaluate(() => location.pathname), "/screen.html");
    assert.equal(await sessionScreen.title(), "The Ashen Marches — Session screen");
    assert.doesNotMatch(await sessionScreen.locator("body").innerHTML(), /Ashen Marches/);
    assert.doesNotMatch(await sessionScreen.content(), /preview-world|preview-game|Sunless Vault|Cleric Beast|preview-uid|preview-p2|Eileen|Gascoigne|@local/);
    await sessionScreen.waitForFunction(() => ["--table-title", "--table-painting", "--hall-mist"].every(key =>
      document.querySelector("main").style.getPropertyValue(key).includes("blob:")));
    await sessionScreen.waitForFunction(() => {
      const figures = document.querySelectorAll(".hall-hunter");
      return figures.length === 2 && [...figures].every(node => node.style.getPropertyValue("--portrait").includes("blob:"));
    });
    assert.equal(await ready.locator("canvas").count(), 0, "Reduced motion starts with the illustrations");
    await checkMist(ready, false);
    await sessionScreen.emulateMedia({ reducedMotion: "no-preference" });
    await checkMist(ready, true);
    const webGL = await sessionScreen.evaluate(() => !!document.createElement("canvas").getContext("webgl2"));
    if (webGL) {
      await sessionScreen.waitForFunction(() => document.querySelectorAll(".hall-hunter[data-painted]").length === 2);
      assert.equal(await ready.locator("canvas").count(), 1, "The party shares a single surface");
      assert.deepEqual(await ready.locator(".hall-hunter").evaluateAll(nodes => nodes.map(n => n.dataset.model)),
        ["wayfinder", "crimson"], "Use the selected costume including legacy class fallbacks");
      // Before any resize or animation can force a second draw, the
      // arch must still be visible above these two motionless Hunters.
      const sky = await sessionScreen.evaluate(() => ({
        x: Math.round(innerWidth * .47), y: Math.round(innerHeight * .14),
        width: Math.round(innerWidth * .06), height: Math.round(innerHeight * .1),
      }));
      const { channels } = await sharp(await sessionScreen.screenshot({ clip: sky })).stats();
      assert.ok(channels[2].mean > 5, "The first draw must not cover the hall with opaque black");
    }
    for (const [width, height] of [[1280, 720], [390, 844], [844, 390], [1920, 1080]]) {
      await sessionScreen.setViewportSize({ width, height });
      await sessionScreen.waitForFunction(() => {
        const code = document.querySelector(".table-code").getBoundingClientRect();
        const figures = [...document.querySelectorAll(".hall-hunter")].map(node => node.getBoundingClientRect());
        return figures.length === 2 && Math.abs(figures[0].bottom - figures[1].bottom) < 1 && figures.every(({ x, top, width, bottom }) =>
          width > innerHeight * .25 && top > code.bottom && bottom < innerHeight && x + width / 2 > 0 &&
          x + width / 2 < innerWidth) && document.documentElement.scrollWidth <= innerWidth;
      });
      assert.equal((await sessionScreen.locator("body > :not(.session-screen-controls)").allInnerTexts()).join("").trim(), "3DE-393");
      await checkMist(ready, true);
      if (browser === chromium) await sessionScreen.screenshot({ path: "screenshots/table-ready-" + width + ".png" });
    }
    await sessionScreen.setViewportSize({ width: 1280, height: 720 });
    await sessionScreen.emulateMedia({ reducedMotion: "reduce" });
    await sessionScreen.locator(".hall-party canvas").waitFor({ state: "detached" });
    assert.equal(await ready.evaluate(e => e.getAnimations({ subtree: true }).length), 0);
    assert.equal(await ready.locator(".hall-hunter").count(), 2);
    const hideDesk = () => page.evaluate(() => {
      Object.defineProperty(document, "hidden", { configurable: true, value: true });
      document.dispatchEvent(new Event("visibilitychange"));
      delete document.hidden;
      document.dispatchEvent(new Event("visibilitychange"));
    });
    await hideDesk();
    assert.ok(await ready.isVisible(), "Focusing the session screen can hide the GM tab");
    // Chromium may name the blank launcher frame, never the DM's page.
    assert.ok(["", "about:srcdoc"].includes(await sessionScreen.evaluate(() => document.referrer)));
    await testBattleShortcut(page, sessionScreen, browser);
    await button(page, "Session screen").click();
    const status = page.getByRole("region", { name: "Session screen" }).getByRole("status");
    await status.filter({ hasText: /^LiveHall · 2 Hunters$/ }).waitFor();
    assert.equal(await overview.getByRole("button").count(), 0, "An open, idle screen needs no buttons");
    await button(page, "Show battle on session screen").click();
    await sessionScreen.locator(".table-battle").waitFor();
    // The join code and frame are local even if the decorative art is unavailable.
    await sessionScreen.waitForFunction(() => !document.querySelector("main").style.getPropertyValue("--hall-mist"));
    const paintings = /\/world\/(gathering|title|hall-mist)\.webp$/;
    await page.route(paintings, route => route.abort());
    const missingArt = page.waitForEvent("requestfailed", req => paintings.test(req.url()));
    await button(page, "Clear session screen").click();
    await missingArt;
    await ready.waitFor();
    assert.equal((await sessionScreen.locator("body > :not(.session-screen-controls)").allInnerTexts()).join("").trim(), "3DE-393");
    await page.unroute(paintings);
    await button(page, "Show battle on session screen").click();
    await ready.waitFor({ state: "detached" });
    await sessionScreen.getByRole("heading", { name: "The Sunless Vault" }).waitFor();
    const monster = sessionScreen.locator(".table-turn").filter({ hasText: "Cleric Beast" });
    await monster.waitFor();
    assert.doesNotMatch(await monster.innerText(), /Claws|howl|52|80|14 AC/i);
    await hideDesk();
    await testTableBattle(page, sessionScreen, chapter, browser);

    await chapter("Journal");
    await button(page, "New entry").first().click();
    await textBox(page, "Entry title").fill("Secret plans");
    await textBox(page, "Private notes").fill(privateText);
    // The private GM screen is off by default. Adding a tile only confirms it;
    // the chip shows the GM screen page, whose tile opens the board in its own tab.
    await button(page, "Add to GM screen").click();
    await page.getByRole("status").filter({ hasText: "Added Secret plans to GM screen" }).waitFor({ state: "attached" });
    // The confirmation shows in the chip itself, never over the desk.
    assert.equal(await button(dock, "GM screen 1").getAttribute("data-added"), "");
    await button(dock, "GM screen 1").waitFor();
    assert.equal(await button(dock, "Open GM screen").count(), 0, "Adding a tile leaves Controls on the Session screen");
    const consoleWidth = await dock.evaluate(el => el.getBoundingClientRect().width);
    await button(dock, "GM screen 1").click();
    await button(dock, "Open GM screen").waitFor();
    assert.equal(await dock.locator("iframe").count(), 0, "The board is never inline in Controls");
    assert.equal(Math.round(await dock.evaluate(el => el.getBoundingClientRect().width)), Math.round(consoleWidth), "Controls keeps its width");
    const [dmScreen] = await Promise.all([page.context().waitForEvent("page"), button(dock, "Open GM screen").click()]);
    await dmScreen.getByRole("button", { name: "Secret plans", exact: true }).waitFor();
    assert.equal(await dmScreen.title(), "GM screen · Private");
    assert.equal(new URL(dmScreen.url()).pathname, "/dm-screen.html", "The GM screen has its own address");
    await button(dock, "Show GM screen").waitFor();
    let extraTabs = 0;
    page.context().on("page", () => { extraTabs++; });
    await button(dock, "Show GM screen").click();
    await page.waitForTimeout(300);
    assert.equal(extraTabs, 0, "A second click focuses the GM screen instead of opening another");
    assert.doesNotMatch(await sessionScreen.content(), /Secret plans|behind the altar/);
    await button(dock, "Close GM screen").click();
    await button(dock, "Open GM screen").or(button(dock, "Show GM screen")).waitFor({ state: "detached" });
    assert.equal(dmScreen.isClosed(), false, "Leaving the GM screen page keeps its tab");
    await button(page, "Player handout").click();
    await textBox(page, "Player handout").fill(handout);
    await sessionScreen.locator(".table-battle").waitFor();
    await button(page, "Present handout").click();
    await sessionScreen.getByText(handout, { exact: true }).waitFor();
    await textBox(page, "Player handout").fill("This edit is still a draft.");
    assert.equal((await sessionScreen.locator("main").textContent()).trim(), handout);
    assert.doesNotMatch(await sessionScreen.content(), /Secret plans|behind the altar|preview-game/);

    await hideDesk();
    await sessionScreen.getByText(handout, { exact: true }).waitFor();
    await button(dock, "Clear session screen").click();
    await sessionScreen.locator(".table-handout").waitFor({ state: "detached" });
    await ready.waitFor();
    assert.doesNotMatch(await sessionScreen.content(), /A bell sounds|Secret plans|behind the altar/);
    await button(page, "Present handout").click();
    await sessionScreen.getByText("This edit is still a draft.", { exact: true }).waitFor();
    assert.deepEqual(await dock.locator(".desk-control-sections button").allTextContents(), ["Session screen", "Handout", "Shop", "Players"]);
    // The preview session already has a 5-line shop; its stored lines seed the draft.
    assert.deepEqual(await dock.locator("h3").allTextContents(), ["On the session screen", "Video", "Audio", "Battle", "Select items for the store · 5"]);
    await button(dock, "Handout").click();
    await textBox(dock, "Handout text").fill("A private draft");
    assert.equal(await dock.locator(".desk-overview").count(), 0);
    await button(dock, "Players").click();
    assert.equal(await dock.locator(".desk-overview").count(), 0);
    const party = dock.getByRole("region", { name: "Players" });
    await party.getByText("In session", { exact: true }).nth(1).waitFor();
    await button(party, "View Eileen the Crow character sheet").click();
    await page.getByRole("dialog").waitFor();
    await page.keyboard.press("Escape");
    await page.getByRole("dialog").waitFor({ state: "hidden" });
    await button(dock, "Handout").click();
    assert.equal(await textBox(dock, "Handout text").inputValue(), "A private draft");
    await sessionScreen.getByText("This edit is still a draft.", { exact: true }).waitFor();
    await button(dock, "Session screen").click();
    await button(dock, "Audio").click();
    await page.getByLabel("Choose media files").setInputFiles(map);
    await page.getByRole("button", { name: /Secret-map/i }).click();
    await sessionScreen.getByText("This edit is still a draft.", { exact: true }).waitFor();
    await button(page, "Show on session screen").click();
    await sessionScreen.waitForFunction(() => document.images.length === 1 && document.images[0].naturalWidth === 1);
    assert.doesNotMatch(await sessionScreen.content(), /Secret-map|preview-game|behind the altar/);
    await button(page, "Clear session screen").click();
    await sessionScreen.locator("body > img").waitFor({ state: "detached" });
    await ready.waitFor();
    await button(page.getByRole("region", { name: "Private preview" }), "Save to session").click();
    await button(page.getByRole("region", { name: "Private preview" }), "Saved to session").waitFor();
    assert.ok(await ready.isVisible(), "Saving a file must never present it");
    await button(page, "Session screen").click();
    await button(page, "Collapse controls").click();
    assert.equal(await page.getByRole("button", { name: /^(Open|Clear) screen$/ }).count(), 0);
    await hideDesk();
    assert.ok(await ready.isVisible());
    await button(page, "Presentation controls").click();
    await chapter("Journal");
    await button(page, "Private notes").click();
    assert.equal(await textBox(page, "Private notes").inputValue(), privateText);

    await sessionScreen.close();
    await button(dock, "Open session screen").waitFor();
    const reopened = context.waitForEvent("page");
    await button(dock, "Open session screen").click();
    const next = await reopened;
    await next.locator(".table-ready").waitFor();
    assert.equal((await next.locator("body > :not(.session-screen-controls)").allInnerTexts()).join("").trim(), "3DE-393");
    // Leaving for the Campaigns list keeps the Session screen running.
    await page.getByRole("link", { name: /Campaigns/ }).click();
    await textBox(page, "New campaign").waitFor();
    await page.waitForTimeout(500);
    assert.equal(next.isClosed(), false, "Leaving the campaign keeps the Session screen open");
    assert.match(await next.locator("body").innerText(), /3DE-393/);
    await page.setViewportSize({ width: 390, height: 844 });
    await textBox(page, "New campaign").fill("Another journey");
    await button(page, "Create campaign").click();
    assert.equal(await page.locator(".desk-console").getByText(/Secret-map/).count(), 0);
    // Another campaign takes the same window over: nothing of the first stays on it.
    await next.waitForFunction(() => !document.body.innerText.includes("3DE-393"));
    assert.equal(next.isClosed(), false);
    await button(page, "New session").click();
    await textBox(page, "Session name").fill("The last crossing");
    await chapter("Journal");
    await button(page, "New entry").first().waitFor();
    assert.ok(!(await page.getByText("Secret plans", { exact: true }).count()));
    await chapter("Sessions");
    assert.equal(await textBox(page, "Session name").inputValue(), "The last crossing");
    await button(page, "Create session").click();
    await button(page, "Start session").waitFor();
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    assert.ok(await page.evaluate(value => ![location.href, JSON.stringify(localStorage), JSON.stringify(sessionStorage)]
      .some(data => data.includes(value)), privateText));
    assert.deepEqual(errors, []);
    await context.close();
    console.log(browser.name() + " passed campaign isolation, drafts, session creation, explicit session screen cues and cleanup.");
  } finally {
    await close();
  }
}

for (const browser of [chromium, webkit]) await run(browser);
