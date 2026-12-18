import assert from "node:assert/strict";
import { chromium, webkit } from "playwright";
import { previewFixture } from "./preview-fixture.mjs";
import { testBattleShortcut, testTableBattle } from "./table-battle.mjs";

const privateText = "Keep the tunnel behind the altar secret";
const handout = "A bell sounds in the east tower.";
const message = "I light a torch.";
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
      if (bounds.top < 53) return false;
      if (innerWidth >= 980 && [...document.querySelectorAll(".campaign-chapter, .desk-console")].some(
        el => el.getBoundingClientRect().bottom > innerHeight - 34 + 1,
      )) return false;
      return root.scrollWidth <= root.clientWidth && [...bar.querySelectorAll("a, button")].every(control => {
        const { left, right } = control.getBoundingClientRect();
        return left >= bounds.left - 1 && right <= bounds.right + 1;
      });
    });
    assert.ok(fits, "The DM controls and join code must fit inside the safe area at " + width + "px");
  }
  await styles.evaluate(node => node.remove());
  await page.setViewportSize({ width: 1280, height: 720 });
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
    assert.deepEqual(await nav.getByRole("button").allTextContents(), ["Sessions", "Journal", "Bestiary", "Battles", "Media"]);
    assert.equal(await page.getByTestId("session-battle-screen").count(), 0);
    await chapter("Battles");
    await page.getByTestId("session-battle-screen").waitFor();

    const opened = context.waitForEvent("page");
    await button(page, "Open TV").click();
    const tv = await opened;
    await tv.locator("main").waitFor({ state: "attached" });
    const ready = tv.getByRole("heading", { name: "Table display ready" });
    await ready.waitFor();
    await tv.evaluate(() => {
      document.documentElement.requestFullscreen = async () => { window.fullscreenRequested = true; };
    });
    await tv.mouse.click(320, 240);
    await tv.keyboard.press("Enter");
    assert.equal(await tv.evaluate(() => !!window.fullscreenRequested), false, "Focusing the TV must leave the window size alone");
    await checkDeskBounds(page);
    assert.deepEqual(await tv.evaluate(() => [location.href, window.opener]), ["about:blank", null]);
    assert.doesNotMatch(await tv.content(), /preview-world|preview-game|Ashen Marches|Sunless Vault|Cleric Beast/);
    await tv.waitForFunction(() => ["--table-title", "--table-painting"].every(key =>
      document.querySelector("main").style.getPropertyValue(key).includes("blob:")));
    for (const [width, height] of [[1280, 720], [390, 844], [844, 390], [1920, 1080]]) {
      await tv.setViewportSize({ width, height });
      const fits = await tv.locator(".table-ready").evaluate(el => {
        const welcome = el.firstElementChild.getBoundingClientRect();
        const hint = el.querySelector("small").getBoundingClientRect();
        return welcome.top >= 0 && welcome.bottom <= hint.top && hint.bottom <= innerHeight && el.scrollWidth <= innerWidth;
      });
      assert.ok(fits, "Ready screen fits " + width + " × " + height);
      if (browser === chromium) await tv.screenshot({ path: "screenshots/table-ready-" + width + ".png" });
    }
    await tv.setViewportSize({ width: 1280, height: 720 });
    const hideDesk = () => page.evaluate(() => {
      Object.defineProperty(document, "hidden", { configurable: true, value: true });
      document.dispatchEvent(new Event("visibilitychange"));
      delete document.hidden;
      document.dispatchEvent(new Event("visibilitychange"));
    });
    await hideDesk();
    assert.ok(await ready.isVisible(), "Focusing the TV can hide the DM tab");
    // Chromium may name the blank launcher frame, never the DM's page.
    assert.ok(["", "about:srcdoc"].includes(await tv.evaluate(() => document.referrer)));
    await testBattleShortcut(page, tv, browser);
    await button(page, "Display").click();
    const status = page.getByRole("region", { name: "Table display" }).getByRole("status");
    await status.filter({ hasText: /^Ready$/ }).waitFor();
    await button(page, "Blackout TV").click();
    await ready.waitFor({ state: "detached" });
    await status.filter({ hasText: /^Blackout$/ }).waitFor();
    assert.equal((await tv.locator("body").innerText()).trim(), "3DE-393");
    await button(page, "Focus TV").click();
    assert.equal((await tv.locator("body").innerText()).trim(), "3DE-393", "Focusing never overrides a deliberate blackout");
    // No network is required for the status or fullscreen instruction.
    const paintings = /\/world\/(citadel|title)\.webp$/;
    await page.route(paintings, route => route.abort());
    const missingArt = page.waitForEvent("requestfailed", req => paintings.test(req.url()));
    await button(page, "Blank TV").click();
    await missingArt;
    await ready.waitFor();
    assert.ok(await tv.getByText("Use the window controls for full screen").isVisible());
    await page.unroute(paintings);
    await button(page, "Show battle on TV").click();
    await ready.waitFor({ state: "detached" });
    await tv.getByRole("heading", { name: "The Sunless Vault" }).waitFor();
    const monster = tv.locator(".table-turn").filter({ hasText: "Cleric Beast" });
    await monster.waitFor();
    assert.doesNotMatch(await monster.innerText(), /Claws|howl|52|80|14 AC/i);
    await hideDesk();
    await testTableBattle(page, tv, chapter, browser);

    await chapter("Journal");
    await button(page, "New entry").first().click();
    await textBox(page, "Entry title").fill("Secret plans");
    await textBox(page, "Private notes").fill(privateText);
    await button(page, "Player handout").click();
    await textBox(page, "Player handout").fill(handout);
    await tv.locator(".table-battle").waitFor();
    await button(page, "Present handout").click();
    await tv.getByText(handout, { exact: true }).waitFor();
    await textBox(page, "Player handout").fill("This edit is still a draft.");
    assert.equal((await tv.locator("main").textContent()).trim(), handout);
    assert.doesNotMatch(await tv.content(), /Secret plans|behind the altar|preview-game/);

    await hideDesk();
    await tv.locator(".table-handout").waitFor({ state: "detached" });
    await ready.waitFor();
    assert.doesNotMatch(await tv.content(), /A bell sounds|Secret plans|behind the altar/);
    await button(page, "Present handout").click();
    await tv.getByText("This edit is still a draft.", { exact: true }).waitFor();
    await button(page, "Chat").click();
    await textBox(page, "Table message").fill(message);
    await button(page, "Send").click();
    await page.getByText(message, { exact: true }).waitFor();
    await tv.getByText("This edit is still a draft.", { exact: true }).waitFor();
    await button(page, "Show chat on TV").click();
    await tv.getByRole("log").getByText(message, { exact: true }).waitFor();
    assert.equal(await button(tv, "Battle controls").count(), 0, "A TV cue must retire the battle controls");
    await chapter("Media");
    await page.getByLabel("Choose media files").setInputFiles(map);
    await page.getByRole("button", { name: /Secret-map/i }).click();
    await tv.getByText(message, { exact: true }).waitFor();
    await button(page, "Show on screen").click();
    await tv.waitForFunction(() => document.images.length === 1 && document.images[0].naturalWidth === 1);
    assert.doesNotMatch(await tv.content(), /Secret-map|preview-game|behind the altar/);
    await button(page, "Blank TV").click();
    await tv.locator("body > img").waitFor({ state: "detached" });
    await ready.waitFor();
    await button(page.getByRole("region", { name: "Private preview" }), "Save to session").click();
    await button(page.getByRole("region", { name: "Private preview" }), "Saved to session").waitFor();
    assert.ok(await ready.isVisible(), "Saving a file must never present it");
    await button(page, "Display").click();
    await button(page, "Blackout TV").click();
    await hideDesk();
    await ready.waitFor({ state: "detached" });
    assert.equal((await tv.locator("body").innerText()).trim(), "3DE-393");
    await button(page, "Blank TV").click();
    await ready.waitFor();
    await chapter("Journal");
    await button(page, "Private notes").click();
    assert.equal(await textBox(page, "Private notes").inputValue(), privateText);

    const closed = tv.waitForEvent("close");
    await page.getByRole("link", { name: /Campaigns/ }).click();
    await closed;
    await page.setViewportSize({ width: 390, height: 844 });
    await textBox(page, "New campaign").fill("Another journey");
    await button(page, "Create campaign").click();
    assert.equal(await page.locator(".desk-console").getByText(/Secret-map/).count(), 0);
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
    console.log(browser.name() + " passed campaign isolation, drafts, session creation, explicit TV cues and cleanup.");
  } finally {
    await close();
  }
}

for (const browser of [chromium, webkit]) await run(browser);
