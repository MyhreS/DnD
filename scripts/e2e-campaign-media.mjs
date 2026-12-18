import assert from "node:assert/strict";
import { chromium, webkit } from "playwright";
import { previewFixture } from "./preview-fixture.mjs";
import { film, silence } from "./campaign-media-fixtures.mjs";

async function run(engine) {
  const { BASE, newContext, close } = await previewFixture(5451, engine);
  const context = await newContext({ viewport: { width: 1024, height: 600 } });
  const errors = [];
  context.on("page", page => page.on("pageerror", error => errors.push(error.message)));
  const page = await context.newPage();
  const button = name => page.getByRole("button", { name, exact: true });
  const click = name => button(name).click();
  const shot = async name => {
    if (engine === chromium) await page.screenshot({ path: "screenshots/cs-media-" + name + ".png" });
  };
  try {
    await page.goto(BASE + "/play/dm?preview=admin.dm&world=preview-world");
    await button("Open TV").waitFor();
    const video = await film(page);
    const popup = context.waitForEvent("page");
    await click("Open TV");
    const tv = await popup;
    await click("Media");
    await page.getByLabel("Choose media files").setInputFiles([silence(), video]);
    await page.getByRole("button", { name: /Private-cue/ }).click();
    await click("Organize");
    await page.getByLabel("Folder", { exact: true }).fill("The storm");
    await shot("edit");
    await click("Save changes");
    await page.getByLabel("Media folder").selectOption({ label: "The storm" });
    await page.getByRole("button", { name: /Private-cue/ }).waitFor();
    assert.equal(await page.getByRole("button", { name: /Hidden-storm/ }).count(), 0);
    await page.getByLabel("Media folder").selectOption({ label: "All folders" });
    await shot("audio");
    assert.equal(await tv.locator("audio,video,img").count(), 0);
    for (const [i, name] of ["music", "ambience", "effect"].entries()) {
      await click("Play as " + name);
      await tv.waitForFunction(count => document.querySelectorAll("audio").length === count, i + 1);
    }
    await tv.getByRole("heading", { name: "Table display ready" }).waitFor();
    await tv.waitForFunction(() => [...document.querySelectorAll("audio")].every(node => node.readyState > 0));
    if (await tv.evaluate(() => [...document.querySelectorAll("audio")].some(node => node.paused))) {
      await tv.mouse.click(10, 10);
    }
    await tv.waitForFunction(() => [...document.querySelectorAll("audio")].every(node => !node.paused));
    assert.deepEqual(await tv.locator("audio").evaluateAll(rows => rows.map(row => row.loop)), [true, true, false]);
    await click("Journal");
    const panel = page.getByRole("complementary", { name: "Presentation controls" });
    assert.ok(await panel.isVisible());
    await panel.getByLabel("Music volume").fill("26");
    await tv.waitForFunction(() => Math.abs(document.querySelector("audio").volume - .26) < .01);
    await click("Mute music");
    await tv.waitForFunction(() => document.querySelector("audio").muted);
    await click("Unmute music");
    await click("Collapse controls");
    await panel.waitFor({ state: "hidden" });
    await click("Presentation controls");
    await click("Pause music");
    await click("Mute ambience");
    await click("Stop sound effect");
    assert.deepEqual(await tv.locator("audio").evaluateAll(rows => rows.map(row => [row.paused, row.muted])),
      [[true, false], [false, true]]);
    await click("Play music");
    await click("Media");
    await page.getByRole("button", { name: /Hidden-storm/ }).click();
    await page.locator(".media-stage video").waitFor();
    await click("Show on screen");
    await tv.waitForFunction(() => document.querySelector("video")?.videoWidth === 128);
    assert.doesNotMatch(await tv.content(), /Private-cue|Hidden-storm|The storm|preview-world/);
    await page.setViewportSize({ width: 1301, height: 768 });
    assert.equal(await panel.getByRole("region", { name: "Table display" }).getByLabel("Video volume").count(), 1);
    assert.equal(await panel.getByRole("region", { name: "Playback" }).getByLabel("Video volume").count(), 0);
    await page.getByRole("button", { name: /Private-cue/ }).click();
    await click("Play as effect");
    await tv.waitForFunction(() => document.querySelectorAll("audio,video").length === 4);
    assert.ok(await page.locator(".desk-console-body").evaluate(el =>
      el.querySelectorAll(".desk-playback[data-active=true]").length === 4 &&
      el.scrollHeight <= el.clientHeight + 1 && el.scrollWidth <= el.clientWidth + 1),
      "All four playback channels must fit in the open panel on a laptop");
    await click("Stop sound effect");
    await click("Blackout TV");
    assert.equal(await tv.locator("video").count(), 0);
    assert.equal(await tv.locator("audio").count(), 2);
    assert.equal((await tv.locator("body").innerText()).trim(), "3DE-393");
    await click("Blank TV");
    await tv.getByRole("heading", { name: "Table display ready" }).waitFor();
    assert.equal(await tv.locator("audio").count(), 2);
    await click("Display");
    await click("Stop all");
    await tv.getByRole("heading", { name: "Table display ready" }).waitFor();
    assert.equal(await tv.locator("audio,video,img").count(), 0);
    assert.equal(await panel.locator(".desk-playback[data-active=true]").count(), 0);
    await page.setViewportSize({ width: 320, height: 568 });
    await click("Media");
    await click("Back to files");
    await page.getByRole("button", { name: /Private-cue/ }).click();
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await shot("phone");
    assert.deepEqual(errors, []);
    console.log(engine.name() + " passed media folders, silent preview, layered playback, video and full stop.");
  } catch (error) {
    await shot("failure");
    console.error(await page.locator("body").innerText().catch(() => ""));
    throw error;
  } finally {
    await close();
  }
}

for (const engine of [chromium, webkit]) await run(engine);
