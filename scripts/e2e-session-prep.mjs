import assert from "node:assert/strict";
import { chromium, webkit } from "playwright";
import { previewFixture } from "./preview-fixture.mjs";
import { film, silence } from "./campaign-media-fixtures.mjs";

async function sessionPrep(engine) {
  const { BASE, newContext, close } = await previewFixture(5437, engine);
  const context = await newContext({ viewport: { width: 1280, height: 720 } });
  const errors = [];
  context.on("page", p => p.on("pageerror", error => errors.push(error.message)));
  const page = await context.newPage();
  const button = (name, root = page) => root.getByRole("button", { name, exact: true });
  const click = (name, root) => button(name, root).click();
  const nav = page.getByRole("navigation", { name: "Campaign chapters" });
  const panel = page.getByRole("complementary", { name: "Presentation controls" });
  const dialog = page.getByRole("dialog");
  const items = page.getByRole("list", { name: "Session materials" });
  const key = "The bell tolls once.";
  const secret = "Take the hidden passage at dawn.";

  async function fit(label) {
    for (const [width, height] of [[320, 568], [390, 844], [844, 390], [980, 540], [1024, 600], [1301, 768], [1440, 900]]) {
      await page.setViewportSize({ width, height });
      const fits = await page.evaluate(() => {
        const doc = document.documentElement;
        const chapter = document.querySelector(".campaign-chapter");
        const dock = document.querySelector(".desk-console");
        const bounds = dock.getBoundingClientRect();
        const work = chapter.getBoundingClientRect();
        const region = document.querySelector("dialog[open]") ?? doc;
        return doc.scrollWidth <= innerWidth + 1 && (innerWidth < 980 || doc.scrollHeight <= innerHeight + 2) &&
          region.scrollWidth <= region.clientWidth + 1 && dock.scrollWidth <= dock.clientWidth + 1 &&
          work.width > 0 && bounds.width > 0 && bounds.bottom <= innerHeight + 1 &&
          (work.bottom <= bounds.top + 1 || work.right <= bounds.left + 1) &&
          (innerWidth < 1301 || work.width >= 911);
      });
      assert.ok(fits, label + " fits beside Controls at " + width + " × " + height);
      if ([390, 980, 1440].includes(width)) await page.screenshot({ path: "screenshots/" + engine.name() + "-prep-" + label + "-" + width + ".png" });
    }
  }

  try {
    await page.goto(BASE + "/play/dm?preview=admin.dm&world=preview-world&game=empty");
    await button("New session").waitFor({ timeout: 60000 });
    assert.ok(await panel.isVisible());
    assert.equal(await page.locator(".desk-sessions nav button").count(), 0);
    assert.equal(await page.getByText(/queue|Full controls|Choose media/i).count(), 0);
    await click("Players", panel);
    assert.equal(await button("Players", panel).getAttribute("aria-pressed"), "true");
    await click("Handout", panel);
    const text = panel.getByLabel("Handout text");
    await text.fill("Unsent draft");
    await click("New session");
    await page.getByLabel("Session name").fill("Glasswake");
    await click("Create session");
    await click("New artifact");
    await dialog.getByLabel("Name", { exact: true }).fill("Silver bell");
    await dialog.getByLabel("DM notes").fill(secret);
    await dialog.getByLabel(/Player handout/).fill(key);
    await fit("artifact");
    await click("Save artifact");
    await click("Media", nav);
    const map = { name: "West ridge.png", mimeType: "image/png", buffer: Buffer.from(
      await page.evaluate(() => {
        const canvas = document.createElement("canvas");
        canvas.width = 200;
        canvas.height = 80;
        const ctx = canvas.getContext("2d");
        ctx.fillStyle = "#42727d";
        ctx.fillRect(0, 0, 200, 80);
        return canvas.toDataURL().split(",")[1];
      }), "base64") };
    await page.getByLabel("Choose media files").setInputFiles([map, silence(), await film(page)]);
    const chart = page.getByRole("group", { name: "West ridge", exact: true });
    await click("Save to session", chart);
    await click("Journal", nav);
    await button("New entry").first().click();
    await page.getByLabel("Entry title").fill("Missing pages");
    await page.getByLabel("Private notes", { exact: true }).fill(secret);
    await click("Save");
    await click("Save to session");
    await click("Sessions", nav);
    await click("Add media");
    assert.ok(await button("West ridge", dialog).isDisabled());
    await dialog.getByRole("button", { name: /Private-cue/ }).click();
    await dialog.getByRole("button", { name: /Hidden-storm/ }).click();
    await fit("pick");
    await click("Add to session (2)");
    assert.equal(await items.getByRole("listitem").count(), 5);
    await click("Organize");
    await click("Move up West ridge");
    await click("Remove Missing pages");
    await click("Remove", page.getByRole("alertdialog"));
    await click("Done");
    await click("‹ Sessions");
    await page.getByRole("navigation", { name: "Saved sessions" }).getByRole("button", { name: /Glasswake/ }).click();
    assert.match(await items.getByRole("listitem").first().innerText(), /West ridge/);
    assert.equal(await items.getByRole("listitem").count(), 4);
    for (const width of [320, 390]) {
      await page.setViewportSize({ width, height: width === 320 ? 568 : 844 });
      const first = items.getByRole("listitem").first();
      assert.ok(await first.evaluate(item => {
        const panel = document.querySelector(".desk-console").getBoundingClientRect();
        return item.getBoundingClientRect().bottom <= panel.top;
      }), "The first material is visible above Controls at " + width);
      await click("+ Add");
      await click("New artifact");
      await page.keyboard.press("Escape");
      await click("Close", page.locator(".prep-tools"));
      if (width === 390) await page.screenshot({ path: "screenshots/" + engine.name() + "-prep-lobby-390.png" });
    }
    await page.setViewportSize({ width: 1280, height: 720 });
    await click("Start session");
    assert.equal(await items.getByRole("listitem").count(), 4);
    assert.equal(await page.getByTestId("session-battle-screen").count(), 0);
    assert.equal(await text.inputValue(), "Unsent draft");
    await click("Players", panel);
    await click("Handout", panel);
    await text.fill("Secret draft");
    await page.keyboard.press("Escape");
    assert.ok(await panel.isVisible());
    await click("Collapse controls");
    await page.setViewportSize({ width: 320, height: 568 });
    await click("Journal", nav);
    await button("Private notes").waitFor();
    assert.equal(await page.getByLabel("Private notes", { exact: true }).inputValue(), secret);
    assert.equal(await panel.isVisible(), false);
    await click("Presentation controls");
    assert.equal(await text.inputValue(), "Secret draft");
    await click("Session screen", panel);
    await click("Sessions", nav);
    await fit("live");
    assert.equal(context.pages().length, 1, "Saving, switching chapters and editing never present anything");

    const popup = context.waitForEvent("page");
    await items.getByRole("button", { name: /^Show handout/ }).click();
    const sessionScreen = await popup;
    await sessionScreen.getByText(key, { exact: true }).waitFor();
    await panel.getByText(key, { exact: true }).waitFor();
    assert.doesNotMatch(await sessionScreen.content(), /Silver bell|hidden passage|draft|Missing pages|West ridge/);
    await click("Open Silver bell");
    await click("Edit artifact");
    await dialog.getByLabel(/Player handout/).fill("Changed copy");
    await click("Save artifact");
    assert.ok(await sessionScreen.getByText(key, { exact: true }).isVisible());
    await click("Clear session screen");

    // Hold decoding through a scene change. Late frames must not replace the welcome screen.
    await sessionScreen.evaluate(() => {
      const decode = HTMLImageElement.prototype.decode;
      HTMLImageElement.prototype.decode = async function () {
        await decode.call(this);
        await new Promise(done => { window.finishMap = done; });
      };
    });
    const show = () => items.getByRole("button", { name: /^Show image/ }).click();
    const pending = () => sessionScreen.waitForFunction(() => !!window.finishMap);
    const release = () => sessionScreen.evaluate(() => {
      window.finishMap();
      delete window.finishMap;
    });
    await show();
    await pending();
    assert.ok(await sessionScreen.locator(".table-ready").isVisible());
    await click("Clear session screen");
    await release();
    assert.equal(await sessionScreen.locator("img").count(), 0);
    await show();
    await pending();
    assert.equal((await sessionScreen.locator("body > :not(.session-screen-controls)").allInnerTexts()).join("").trim(), "3DE-393");
    await release();
    await sessionScreen.waitForFunction(() => document.images[0]?.naturalWidth === 200);
    await page.setViewportSize({ width: 320, height: 568 });
    await click("Handout", panel);
    await items.getByRole("listitem").filter({ hasText: "Private-cue" }).getByRole("button", { name: /^Play/ }).click();
    await page.waitForFunction(() => [...window.__loopTracks][0]?.readyState > 0);
    assert.equal(await sessionScreen.locator("audio").count(), 0);
    assert.equal(await sessionScreen.locator("img").count(), 1);
    const volume = panel.getByLabel("Audio volume");
    await volume.waitFor();
    assert.ok(await volume.evaluate(node => {
      const rect = node.getBoundingClientRect();
      return rect.bottom <= innerHeight && node.contains(document.elementFromPoint(rect.x + 5, rect.y + 5));
    }), "Starting audio reveals its controls even on a short phone");
    await items.getByRole("button", { name: /^Play video/ }).click();
    await sessionScreen.waitForFunction(() => document.querySelector("video")?.videoWidth === 128);
    await panel.getByRole("region", { name: "Video" }).getByRole("button", { name: "Stop video" }).waitFor();
    const audio = panel.getByRole("region", { name: "Audio" });
    await audio.getByLabel("Audio volume").waitFor();
    await audio.getByText("Private-cue", { exact: true }).waitFor();
    await click("Handout", panel);
    assert.equal(await text.inputValue(), "Secret draft");
    assert.equal(await audio.count(), 0);
    await click("Session screen", panel);
    assert.equal(await page.evaluate(() => window.__loopTracks.size), 1);
    assert.doesNotMatch(await sessionScreen.content(), /hidden passage|Silver bell|Private-cue|Hidden-storm|draft|preview-world/);
    await sessionScreen.close();
    await button("Open session screen").waitFor();
    assert.ok(await panel.isVisible());
    assert.equal(await items.getByRole("listitem").count(), 4);
    assert.deepEqual(errors, []);
    console.log(engine.name() + " passed private prep, reuse, direct presentation, persistent controls and delayed frame isolation.");
  } catch (error) {
    await page.screenshot({ path: "screenshots/prep-failure.png" }).catch(() => {});
    console.error((await page.locator("body").innerText().catch(() => "")).slice(0, 1000), errors);
    throw error;
  } finally {
    await close();
  }
}

for (const engine of [chromium, webkit]) await sessionPrep(engine);
