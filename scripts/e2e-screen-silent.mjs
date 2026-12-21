// A video without a soundtrack says so: a "No sound" badge in Media, a note
// in the Video section, and the screen never asks for a click to turn on
// sound it lacks. A film with sound gets none of these. Also screenshots.
import assert from "node:assert/strict";
import { chromium, webkit } from "playwright";
import { previewFixture } from "./preview-fixture.mjs";
import { film } from "./campaign-media-fixtures.mjs";

// Headless browsers allow autoplay: refuse unmuted play() until a gesture.
const policy = () => {
  let active = false;
  for (const type of ["pointerdown", "keydown"]) addEventListener(type, () => { active = true; }, true);
  const play = HTMLMediaElement.prototype.play;
  HTMLMediaElement.prototype.play = function () {
    if (!this.muted && !active) return Promise.reject(new DOMException("Needs a gesture", "NotAllowedError"));
    return play.call(this);
  };
};

for (const engine of [chromium, webkit]) {
  const { BASE, newContext, close } = await previewFixture(5879, engine);
  try {
    const context = await newContext({ viewport: { width: 1440, height: 900 } });
    const errors = [];
    context.on("page", page => page.on("pageerror", error => errors.push(error.message)));
    const page = await context.newPage();
    const shot = name => page.screenshot({ path: `screenshots/cs-screen-silent-${engine.name()}-${name}.png` });
    const button = name => page.getByRole("button", { name, exact: true });
    const panel = page.getByRole("complementary", { name: "Presentation controls" });
    const video = panel.getByRole("region", { name: "Video" });
    const note = video.getByText("No sound in this video", { exact: true });

    await page.goto(BASE + "/play/dm?preview=admin.dm&world=preview-world");
    await button("Open session screen").waitFor({ timeout: 60000 });
    const popup = context.waitForEvent("page");
    await button("Open session screen").click();
    const sessionScreen = await popup;
    await sessionScreen.locator(".table-ready").waitFor();
    await sessionScreen.evaluate(policy);

    await button("Media").click();
    const files = [await film(page), await film(page, { sound: true })];
    await page.getByLabel("Choose media files").setInputFiles(files);
    await page.getByText("Files added.").or(page.getByText("File added.")).first().waitFor();
    const row = title => page.getByRole("group", { name: title, exact: true });
    await row("Hidden-storm").locator(".media-silent").waitFor();
    assert.equal(await row("Loud-storm").locator(".media-silent").count(), 0, "A film with sound has no badge");
    await shot("library");

    // The silent film: a calm note, a muted screen and no sound prompt.
    await row("Hidden-storm").getByRole("button", { name: "Play video now" }).click();
    await sessionScreen.waitForFunction(() => { const v = document.querySelector("video"); return v && !v.paused && v.muted; });
    await note.waitFor();
    await page.waitForTimeout(500);
    assert.equal(await sessionScreen.locator(".table-unlock").count(), 0, "No 'Click for sound' for a silent film");
    assert.equal(await page.getByText("The session screen needs one click to turn on sound.").count(), 0);
    await shot("desktop");
    await page.setViewportSize({ width: 393, height: 852 });
    await page.waitForTimeout(300);
    await video.scrollIntoViewIfNeeded();
    await shot("phone");
    await page.setViewportSize({ width: 1440, height: 900 });

    // The film with sound replaces it: no note.
    await row("Loud-storm").getByRole("button", { name: "Play video now" }).click();
    await video.getByText("Loud-storm", { exact: true }).waitFor();
    await sessionScreen.waitForFunction(() => !!document.querySelector("video"));
    await page.waitForTimeout(300);
    assert.equal(await note.count(), 0, "A film with sound has no note");
    assert.deepEqual(errors, []);
    console.log(engine.name(), "silent video: badge, note and no sound prompt; a film with sound shows none.");
  } finally {
    await close();
  }
}
