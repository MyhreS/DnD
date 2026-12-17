import assert from "node:assert/strict";
import { chromium, webkit } from "playwright";
import { previewFixture } from "./preview-fixture.mjs";

const privateText = "Keep the tunnel behind the altar secret";
const handout = "A bell sounds in the east tower.";
const message = "I light a torch.";
const map = {
  name: "Secret-map.png", mimeType: "image/png",
  buffer: Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/aZkAAAAASUVORK5CYII=", "base64"),
};

const button = (root, name) => root.getByRole("button", { name, exact: true });
const textBox = (root, name) => root.getByRole("textbox", { name, exact: true });

async function run(browser) {
  const { BASE, newContext, close } = await previewFixture(5221, browser);
  const errors = [];
  try {
    const context = await newContext({ viewport: { width: 1280, height: 720 } });
    context.on("page", page => page.on("pageerror", error => errors.push(error.message)));
    const page = await context.newPage();
    const nav = page.getByRole("navigation", { name: "Campaign chapters" });
    const chapter = name => button(nav, name).click();
    await page.goto(BASE + "/play/dm?preview=admin.dm&world=preview-world&session=preview-game");
    await page.getByTestId("session-battle-screen").waitFor();

    const opened = context.waitForEvent("page");
    await button(page, "Open TV").click();
    const tv = await opened;
    await tv.locator("main").waitFor({ state: "attached" });
    assert.deepEqual(await tv.evaluate(() => [location.href, window.opener, document.body.innerText]),
      ["about:blank", null, ""]);
    // Chromium may name the blank launcher frame, never the DM's page.
    assert.ok(["", "about:srcdoc"].includes(await tv.evaluate(() => document.referrer)));
    await chapter("Display");
    await button(page, "Battle").click();
    await tv.getByRole("heading", { name: "The Sunless Vault" }).waitFor();
    const monster = tv.locator(".table-turn").filter({ hasText: "Cleric Beast" });
    await monster.waitFor();
    assert.doesNotMatch(await monster.innerText(), /Claws|howl|52|80|14 AC/i);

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
    assert.equal((await tv.locator("body").textContent()).trim(), handout);
    assert.doesNotMatch(await tv.content(), /Secret plans|behind the altar|preview-game/);

    await chapter("Chat");
    await textBox(page, "Table message").fill(message);
    await button(page, "Send").click();
    await page.getByText(message, { exact: true }).waitFor();
    await tv.getByText(handout, { exact: true }).waitFor();
    await button(page, "Show chat on TV").click();
    await tv.getByRole("log").getByText(message, { exact: true }).waitFor();
    await chapter("Media");
    await page.getByLabel("Choose media files").setInputFiles(map);
    await page.getByRole("button", { name: /Secret-map/i }).click();
    await tv.getByText(message, { exact: true }).waitFor();
    await button(page, "Show on screen").click();
    await tv.waitForFunction(() => document.images.length === 1 && document.images[0].naturalWidth === 1);
    assert.doesNotMatch(await tv.content(), /Secret-map|preview-game|behind the altar/);
    await button(page, "Blank TV").click();
    await tv.locator("body > img").waitFor({ state: "detached" });
    assert.equal(await tv.locator("body").innerText(), "");
    await chapter("Journal");
    await button(page, "Private notes").click();
    assert.equal(await textBox(page, "Private notes").inputValue(), privateText);

    const closed = tv.waitForEvent("close");
    await page.getByRole("link", { name: /Campaigns/ }).click();
    await closed;
    await page.setViewportSize({ width: 390, height: 844 });
    await textBox(page, "New campaign").fill("Another journey");
    await button(page, "Create campaign").click();
    await button(page, "New session").click();
    await textBox(page, "Session name").fill("The last crossing");
    await chapter("Journal");
    await button(page, "New entry").first().waitFor();
    assert.ok(!(await page.getByText("Secret plans", { exact: true }).count()));
    await chapter("Sessions");
    assert.equal(await textBox(page, "Session name").inputValue(), "The last crossing");
    await button(page, "Create session").click();
    await page.getByRole("region", { name: "Waiting room" }).waitFor();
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
