// A video cued from the DM tab must start on the session screen without anyone clicking
// the screen window: muted while the browser blocks its sound, then with
// sound after one click there (and for every later cue). A film without a
// soundtrack never asks: it plays muted, which every browser allows.
// Headless browsers do not enforce the autoplay policy, so the screen page
// gets a stand-in once it has loaded: unmuted play() is refused until it sees a gesture.
import assert from "node:assert/strict";
import { chromium, webkit } from "playwright";
import { previewFixture } from "./preview-fixture.mjs";
import { film } from "./campaign-media-fixtures.mjs";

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
  const { BASE, newContext, close } = await previewFixture(5875, engine);
  try {
    const context = await newContext({ viewport: { width: 1440, height: 900 } });
    const errors = [];
    context.on("page", page => page.on("pageerror", error => errors.push(error.message)));
    const page = await context.newPage();
    const click = name => page.getByRole("button", { name, exact: true }).click();
    await page.goto(BASE + "/play/dm?preview=admin.dm&world=preview-world");
    await page.getByRole("button", { name: "Open session screen" }).waitFor({ timeout: 60000 });
    const popup = context.waitForEvent("page");
    await click("Open session screen");
    const sessionScreen = await popup;
    await sessionScreen.locator(".table-ready").waitFor();
    await sessionScreen.evaluate(policy);
    await click("Media");
    await page.getByLabel("Choose media files").setInputFiles([await film(page, { sound: true })]);
    await page.getByText("File added.").waitFor();
    await click("Dismiss");
    const cue = async () => {
      await click("Videos");
      await click("Play video now");
      await sessionScreen.waitForFunction(() => {
        const video = document.querySelector("video");
        return video && !video.paused && video.currentTime > 0;
      });
      await click("Videos");
    };

    await cue();
    assert.equal(await sessionScreen.locator("video").evaluate(video => video.muted), true, "Blocked sound starts the picture muted");
    await page.getByText("The session screen needs one click to turn on sound.").first().waitFor();
    await sessionScreen.locator(".table-unlock").waitFor();
    await page.screenshot({ path: "screenshots/cs-screen-sound-" + engine.name() + "-locked.png" });

    await sessionScreen.mouse.click(300, 300);
    await sessionScreen.waitForFunction(() => !document.querySelector("video").muted && !document.querySelector("video").paused);
    await sessionScreen.locator(".table-unlock").waitFor({ state: "detached" });
    assert.equal(await page.getByText("The session screen needs one click to turn on sound.").count(), 0);

    await cue();
    assert.equal(await sessionScreen.locator("video").evaluate(video => video.muted), false, "Later cues keep their sound");
    assert.deepEqual(errors, []);
    console.log(engine.name(), "screen video starts muted without a click and keeps sound after one click.");
  } finally {
    await close();
  }
}
