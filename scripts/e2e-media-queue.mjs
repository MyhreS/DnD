import assert from "node:assert/strict";
import { chromium, webkit } from "playwright";
import { previewFixture } from "./preview-fixture.mjs";
import { film, silence } from "./campaign-media-fixtures.mjs";

async function testQueue(engine) {
  const { BASE, newContext, close } = await previewFixture(5437, engine);
  const context = await newContext({ viewport: { width: 1280, height: 720 } });
  const errors = [];
  context.on("page", p => p.on("pageerror", error => errors.push(error.message)));
  const page = await context.newPage();
  const button = (name, root = page) => root.getByRole("button", { name, exact: true });
  const click = (name, root) => button(name, root).click();
  const select = title => page.getByRole("group", { name: "Media files" })
    .getByRole("button").filter({ hasText: title }).click();
  const dialog = page.getByRole("dialog", { name: "Media queue" });
  const bar = page.locator(".desk-queue");
  const shot = async label => {
    if (engine === chromium) await page.screenshot({ path: "screenshots/media-queue-" + label + ".png" });
  };
  async function fit(label) {
    for (const [width, height] of [[320,568],[390,844],[980,540],[1024,600],[1191,700],[1280,720]]) {
      await page.setViewportSize({ width, height });
      const fits = await page.evaluate(() => {
        const doc = document.documentElement;
        const modal = document.querySelector("dialog[open]");
        const region = modal ?? doc;
        return doc.scrollWidth <= innerWidth + 1 && (innerWidth < 980 || doc.scrollHeight <= innerHeight + 2)
          && region.scrollWidth <= region.clientWidth + 1;
      });
      assert.ok(fits, label + " fits " + width + " × " + height);
      if ([390, 980, 1280].includes(width)) await shot(label + "-" + width);
    }
  }

  try {
    await page.goto(BASE + "/play/dm?preview=admin.dm&world=preview-world");
    await click("Media");
    const map = { name: "West ridge.png", mimeType: "image/png", buffer: Buffer.from(
      await page.evaluate(() => {
        const c = document.createElement("canvas");
        c.width = 200;
        c.height = 80;
        const ctx = c.getContext("2d");
        ctx.fillStyle = "#42727d";
        ctx.fillRect(0, 0, 200, 80);
        return c.toDataURL().split(",")[1];
      }), "base64") };
    await page.getByLabel("Choose media files").setInputFiles([map, silence(), await film(page)]);
    await select("Private-cue");
    await click("Add to queue");
    await click("Queue as ambience");
    await click("Add to queue");
    await click("Queue as effect");
    await select("West ridge");
    await click("Add to queue");
    await click("Organize");
    await page.getByLabel("File title").fill("Map of Glasswake");
    await click("Save changes");
    await select("Hidden-storm");
    await click("Add to queue");
    await click("Queue (4)");
    await click("Move up Map of Glasswake", dialog);
    await click("Move down Private-cue", dialog.getByRole("listitem").first());
    await click("Remove from queue Private-cue", dialog.getByRole("listitem").filter({ hasText: "Sound effect" }));
    assert.equal(await dialog.getByRole("listitem").count(), 3);
    await fit("order");
    await click("Close", dialog);
    await fit("library");
    assert.equal(context.pages().length, 1, "Preparing the queue does not open a TV or start playback");
    await click("Display");
    await fit("display");
    assert.match(await bar.innerText(), /Map of Glasswake/);
    const open = await page.evaluateHandle(() => window.open);
    await page.evaluate(() => { window.open = () => null; });
    await click("Show next");
    await page.getByText(/Allow pop-ups/).waitFor();
    await button("Queue (3)").waitFor();
    await page.evaluate(original => { window.open = original; }, open);
    const popup = context.waitForEvent("page");
    await click("Show next");
    const tv = await popup;
    await tv.waitForFunction(() => document.images[0]?.naturalWidth === 200);
    await button("Queue (2)").waitFor();
    assert.equal(await tv.locator("audio, video").count(), 0);
    await click("Journal");
    await click("Play next");
    await tv.waitForFunction(() => document.querySelector("audio")?.readyState > 0);
    await button("Queue (1)").waitFor();
    assert.equal(await tv.locator("img").count(), 1);
    assert.equal(await tv.locator("video").count(), 0);
    await click("Media");
    await select("Private-cue");
    await click("Add to queue");
    await click("Queue as music");
    assert.equal(await tv.locator("audio").count(), 1);
    await click("Play next");
    await tv.waitForFunction(() => document.querySelector("video")?.videoWidth === 128);
    await button("Queue (1)").waitFor();
    assert.doesNotMatch(await tv.content(), /Glasswake|Hidden-storm|Private-cue|preview-world|Media queue/);
    await click("Blackout TV");
    await click("Play next");
    await tv.waitForFunction(() => document.querySelectorAll("audio").length === 2);
    await bar.waitFor({ state: "detached" });
    assert.equal((await tv.locator("body").innerText()).trim(), "3DE-393", "Playing a queued track preserves blackout");
    await click("Blank TV");
    await tv.getByRole("heading", { name: "Table display ready" }).waitFor();
    assert.equal(await tv.locator("audio").count(), 2);
    await select("Map of Glasswake");
    await click("Add to queue");
    await click("Add to queue");
    await tv.close();
    await button("Open TV").waitFor();
    await button("Queue (2)").waitFor();
    // Reopen with the same queue and deliberately delay the chart. Neither a
    // loading flash nor a late frame may replace the chosen backdrop.
    const reopening = context.waitForEvent("page");
    await click("Open TV");
    const reopened = await reopening;
    const welcome = reopened.getByRole("heading", { name: "Table display ready" });
    await welcome.waitFor();
    await reopened.evaluate(() => {
      const decode = HTMLImageElement.prototype.decode;
      HTMLImageElement.prototype.decode = async function () {
        await decode.call(this);
        await new Promise(done => { window.finishMap = done; });
      };
    });
    const pending = () => reopened.waitForFunction(() => !!window.finishMap);
    const release = () => reopened.evaluate(() => {
      window.finishMap();
      delete window.finishMap;
    });
    await click("Show next");
    await pending();
    assert.ok(await welcome.isVisible());
    assert.equal(await reopened.locator("img").count(), 0);
    await click("Blackout TV");
    await release();
    await button("Queue (2)").waitFor();
    await click("Show next");
    await pending();
    assert.equal((await reopened.locator("body").innerText()).trim(), "3DE-393");
    assert.equal(await reopened.locator("img").count(), 0);
    await click("Cancel cue");
    await release();
    await button("Queue (2)").waitFor();
    assert.equal((await reopened.locator("body").innerText()).trim(), "3DE-393", "Cancel must preserve an explicit blackout");
    await click("Show next");
    await pending();
    await release();
    await reopened.waitForFunction(() => document.images[0]?.naturalWidth === 200);
    await button("Queue (1)").waitFor();
    await reopened.close();
    await click("Delete");
    await click("Delete file");
    await bar.waitFor({ state: "detached" });
    await checkHandouts(page, context, click, button);
    assert.deepEqual(errors, []);
    console.log(engine.name(), "passed manual media and handout queues, editing, popup recovery, panel and blackout.");
  } catch (error) {
    await shot("failure");
    throw error;
  } finally {
    await close();
  }
}

async function checkHandouts(page, context, click, button) {
  const title = "The clockmaker’s private ledger";
  const handout = "The bell strikes midnight.";
  const revision = "Unsent revision.";
  await click("Journal");
  await click("New entry");
  await page.getByLabel("Entry title").fill(title);
  await page.getByLabel("Private notes", { exact: true }).fill("Hide the missing pages");
  await click("Player handout");
  const text = page.getByLabel("Player handout", { exact: true });
  const queued = page.locator(".cj-handout .queued-handout");
  await text.fill(handout);
  await click("Queue handout");
  await queued.filter({ hasText: "Queued ×1" }).waitFor();
  await page.setViewportSize({ width: 980, height: 540 });
  assert.ok(await page.locator(".cj-editor").evaluate(el => el.scrollWidth <= el.clientWidth + 1),
    "Queued status and both handout actions must fit the editor");
  await text.fill(revision);
  assert.equal(await queued.textContent(), "", "An unsent revision is not a queued copy");
  await click("Display");
  await page.getByLabel("Handout text").fill("A raven calls.");
  await click("Queue handout");
  await page.getByLabel("Handout text").fill(revision);
  await click("Sessions");
  await button("Queue (2)").waitFor();
  assert.equal(context.pages().length, 1, "Preparing handouts must not open the TV");
  const open = context.waitForEvent("page");
  await click("Show next");
  const tv = await open;
  await tv.getByText(handout, { exact: true }).waitFor();
  assert.doesNotMatch(await tv.content(), /clockmaker|missing pages|revision|raven/);
  const panel = page.locator(".desk-console");
  for (const width of [1301, 1366, 1440]) {
    await page.setViewportSize({ width, height: width === 1440 ? 900 : 768 });
    await panel.getByText(handout, { exact: true }).waitFor();
    const fits = await page.evaluate(() => {
      const chapter = document.querySelector(".campaign-chapter").getBoundingClientRect();
      const dock = document.querySelector(".desk-console").getBoundingClientRect();
      return chapter.width >= 911 && chapter.right < dock.left && dock.right <= innerWidth &&
        document.documentElement.scrollWidth <= innerWidth;
    });
    assert.ok(fits, "Controls must leave room for the active chapter at " + width);
  }
  await click("Collapse controls");
  await panel.waitFor({ state: "hidden" });
  await click("Presentation controls");
  await panel.waitFor();
  await click("Journal");
  await panel.getByText(handout, { exact: true }).waitFor();
  assert.equal(await text.inputValue(), revision);
  await page.setViewportSize({ width: 1301, height: 768 });
  await text.fill("A raven calls.");
  await queued.filter({ hasText: "Queued ×1" }).waitFor();
  assert.ok(await page.locator(".cj-editor").evaluate(el => el.scrollWidth <= el.clientWidth + 1),
    "The handout actions must still fit beside the dock");
  await text.fill(revision);
  await page.setViewportSize({ width: 390, height: 844 });
  await panel.waitFor({ state: "hidden" });
  const chapter = page.locator(".campaign-chapter");
  const before = await chapter.boundingBox();
  await button("Presentation controls").press("Enter");
  const drawer = page.getByRole("dialog", { name: "Presentation controls" });
  await drawer.waitFor();
  assert.deepEqual(await chapter.boundingBox(), before, "Opening controls must leave the journal in place");
  await click("Queue (1)", drawer);
  const queue = page.getByRole("dialog", { name: "Media queue" });
  await queue.waitFor();
  await page.keyboard.press("Escape");
  await queue.waitFor({ state: "hidden" });
  await click("Show next", drawer);
  await tv.getByText("A raven calls.", { exact: true }).waitFor();
  await click("Blank", drawer);
  await tv.getByRole("heading", { name: "Table display ready" }).waitFor();
  await page.keyboard.press("Escape");
  await drawer.waitFor({ state: "hidden" });
  await tv.close();
}
for (const engine of [chromium, webkit]) await testQueue(engine);
