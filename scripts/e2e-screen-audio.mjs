// One audio source at a time, no mixing. A plain audio track plays under a
// silent video. A video with sound takes over: the audio track stops and the
// Audio section shows "Sound from video", with only its volume working (it
// sets the video's sound). Clearing the screen frees the Audio section again.
// Also screenshots the DM controls on a laptop and a phone.
import assert from "node:assert/strict";
import { chromium, webkit } from "playwright";
import { previewFixture } from "./preview-fixture.mjs";
import { film, silence } from "./campaign-media-fixtures.mjs";

for (const engine of [chromium, webkit]) {
  const { BASE, newContext, close } = await previewFixture(5876, engine);
  try {
    const context = await newContext({ viewport: { width: 1440, height: 900 } });
    const errors = [];
    context.on("page", page => page.on("pageerror", error => errors.push(error.message)));
    const page = await context.newPage();
    const shot = name => page.screenshot({ path: `screenshots/cs-screen-audio-${engine.name()}-${name}.png` });
    const button = name => page.getByRole("button", { name, exact: true });
    const panel = page.getByRole("complementary", { name: "Presentation controls" });
    const audio = panel.getByRole("region", { name: "Audio" });
    const preview = page.getByRole("region", { name: "Private preview" });
    const tracks = () => page.evaluate(() => window.__loopTracks.size);
    const playing = () => page.waitForFunction(() => {
      const track = [...window.__loopTracks][0];
      return window.__loopTracks.size === 1 && !track.paused;
    });
    const show = async name => {
      await button("Back to files").click();
      await button("Open " + name).click();
      await preview.getByRole("button", { name: "Show on session screen" }).click();
      await sessionScreen.waitForFunction(() => !document.querySelector("video")?.paused);
    };

    await page.goto(BASE + "/play/dm?preview=admin.dm&world=preview-world");
    await button("Open session screen").waitFor({ timeout: 60000 });
    const popup = context.waitForEvent("page");
    await button("Open session screen").click();
    const sessionScreen = await popup;
    await sessionScreen.locator(".table-ready").waitFor();
    await button("Media").click();
    await page.getByLabel("Choose media files").setInputFiles([silence(), await film(page), await film(page, { sound: true })]);
    await page.getByText("3 files added.").waitFor();
    await button("Dismiss").click();

    await button("Open Private-cue").click();
    assert.equal(await preview.getByRole("button", { name: /^Play/ }).count(), 1, "One way to play a sound");
    await preview.getByRole("button", { name: "Play", exact: true }).click();
    await playing();
    assert.deepEqual((await panel.locator("h3").allTextContents()).slice(0, 3), ["On the session screen", "Video", "Audio"], "One audio section, no voice");

    // A silent video leaves the audio alone.
    await show("Hidden-storm");
    await page.waitForTimeout(400);
    await playing();
    await audio.getByText("Private-cue", { exact: true }).waitFor();
    assert.equal(await audio.getByRole("button", { name: "Stop audio" }).isEnabled(), true);
    const overview = panel.getByRole("region", { name: "Session screen" });
    assert.equal(await overview.getByLabel("Video volume").count(), 0, "The video's sound lives in the Audio section");

    // A video with sound becomes the audio. The plain track stops.
    await show("Loud-storm");
    await page.waitForFunction(() => window.__loopTracks.size === 0);
    await audio.getByText("Sound from video").waitFor();
    await audio.getByText("Loud-storm", { exact: true }).waitFor();
    for (const name of ["Pause audio", "Stop audio", "Loop audio", "Mute audio", "Audio"]) {
      assert.equal(await audio.getByRole("button", { name, exact: true }).isDisabled(), true, name + " is disabled");
    }
    assert.equal(await audio.getByLabel("Seek audio").isDisabled(), true);
    await audio.getByLabel("Audio volume").fill("30");
    await sessionScreen.waitForFunction(() => Math.abs(document.querySelector("video").volume - .3) < .01);
    await button("Back to files").click();
    await button("Open Private-cue").click();
    assert.equal(await preview.getByRole("button", { name: "Play", exact: true }).isDisabled(), true, "No plain audio over the video");
    await preview.getByText("As audio · Sound from video").waitFor();
    assert.equal(await page.getByRole("button", { name: "Play now", exact: true }).first().isDisabled(), true);

    await audio.scrollIntoViewIfNeeded();
    await shot("desktop");
    await page.setViewportSize({ width: 393, height: 852 });
    await audio.scrollIntoViewIfNeeded();
    await shot("phone");
    await page.setViewportSize({ width: 1440, height: 900 });

    // Clearing the screen frees the Audio section for plain audio again.
    await button("Clear session screen").click();
    await audio.getByText("No audio", { exact: true }).waitFor();
    assert.equal(await tracks(), 0, "The stopped track does not come back by itself");
    await preview.getByRole("button", { name: "Play", exact: true }).click();
    await playing();
    await audio.getByRole("button", { name: "Stop audio" }).click();
    await page.waitForFunction(() => window.__loopTracks.size === 0);
    assert.deepEqual(errors, []);
    console.log(engine.name(), "one audio source: a video with sound takes over with volume only; silent video and plain audio work.");
  } finally {
    await close();
  }
}
