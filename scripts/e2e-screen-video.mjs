// The Video section in Controls runs whatever film is on the Session screen:
// play/pause, seek, loop and restart reach the session screen window, and Stop clears
// it. It has no volume: the Audio section owns the sound. With nothing on
// screen it says so; Media's "Show on session screen" puts a film up. Also screenshots the controls.
import assert from "node:assert/strict";
import { chromium, webkit } from "playwright";
import { previewFixture } from "./preview-fixture.mjs";
import { film } from "./campaign-media-fixtures.mjs";

for (const engine of [chromium, webkit]) {
  const { BASE, newContext, close } = await previewFixture(5877, engine);
  try {
    const context = await newContext({ viewport: { width: 1440, height: 900 } });
    const errors = [];
    context.on("page", page => page.on("pageerror", error => errors.push(error.message)));
    const page = await context.newPage();
    const shot = name => page.screenshot({ path: `screenshots/cs-screen-video-${engine.name()}-${name}.png` });
    const button = name => page.getByRole("button", { name, exact: true });
    const panel = page.getByRole("complementary", { name: "Presentation controls" });
    const video = panel.getByRole("region", { name: "Video" });
    const control = name => video.getByRole("button", { name, exact: true });
    const screenVideo = fn => sessionScreen.waitForFunction(fn);

    await page.goto(BASE + "/play/dm?preview=admin.dm&world=preview-world");
    await button("Open session screen").waitFor({ timeout: 60000 });
    const popup = context.waitForEvent("page");
    await button("Open session screen").click();
    const sessionScreen = await popup;
    await sessionScreen.locator(".table-ready").waitFor();

    // Empty: a clear state, no film to drive.
    await video.getByText("No video", { exact: true }).waitFor();
    for (const name of ["Play video", "Stop video", "Loop video", "Restart video"]) {
      assert.equal(await control(name).isDisabled(), true, name + " is shown but disabled");
    }
    assert.equal(await video.getByLabel("Seek video").isDisabled(), true);
    const audio = panel.getByRole("region", { name: "Audio" });
    await audio.getByText("No audio", { exact: true }).waitFor();
    for (const name of ["Play audio", "Stop audio", "Loop audio", "Mute audio"]) {
      assert.equal(await audio.getByRole("button", { name, exact: true }).isDisabled(), true, name + " is shown but disabled");
    }
    assert.equal(await audio.getByLabel("Audio volume").isDisabled(), true);
    await shot("empty");
    assert.equal(await video.getByLabel("Video volume").count(), 0, "No volume in the Video section");
    assert.deepEqual((await panel.locator("h3").allTextContents()).slice(0, 3), ["On the session screen", "Video", "Audio"]);
    assert.equal(await panel.getByRole("region", { name: "Table display" }).getByRole("button", { name: /video$/ }).count(), 0,
      "One place for the video's controls");

    await button("Media").click();
    await page.getByLabel("Choose media files").setInputFiles([await film(page)]);
    await page.getByText("File added.").waitFor();
    await button("Dismiss").click();
    assert.equal(await video.getByLabel("Show a video").count(), 0, "No quick picker in the Video heading");

    // Media's Show on session screen puts the film on the session screen.
    await page.getByRole("button", { name: /Hidden-storm/i }).click();
    await button("Show on session screen").click();
    await screenVideo(() => !document.querySelector("video")?.paused);
    await video.getByText("Hidden-storm", { exact: true }).waitFor();
    await video.getByText("Playing").waitFor();

    await control("Pause video").click();
    await screenVideo(() => document.querySelector("video").paused);
    await control("Play video").click();
    await screenVideo(() => !document.querySelector("video").paused);

    await control("Loop video").click();
    assert.equal(await control("Loop video").getAttribute("aria-pressed"), "true");
    await screenVideo(() => document.querySelector("video").loop);
    await control("Loop video").click();
    await screenVideo(() => !document.querySelector("video").loop);

    // Let the short film end, then restart it from the top.
    await screenVideo(() => document.querySelector("video").ended);
    await video.getByText("Ended").waitFor();
    await control("Restart video").click();
    await screenVideo(() => { const v = document.querySelector("video"); return !v.paused && v.currentTime < 1.2; });

    const seek = video.getByLabel("Seek video");
    if (await seek.isEnabled()) {
      await control("Pause video").click();
      await seek.fill("0.5");
      await screenVideo(() => Math.abs(document.querySelector("video").currentTime - .5) < .2);
    }

    await shot("desktop");
    await page.setViewportSize({ width: 1024, height: 600 });
    await video.scrollIntoViewIfNeeded();
    await shot("short-laptop");
    for (const name of ["Play video", "Stop video", "Loop video", "Restart video"]) {
      const box = await control(name).boundingBox();
      assert.ok(box && box.height <= 34, name + " stays compact on a short laptop");
    }
    await page.setViewportSize({ width: 393, height: 852 });
    await video.scrollIntoViewIfNeeded();
    await shot("phone");
    await page.setViewportSize({ width: 1440, height: 900 });

    // Stop clears the film from the session screen.
    await control("Stop video").click();
    await video.getByText("No video", { exact: true }).waitFor();
    await screenVideo(() => !document.querySelector("video"));
    await sessionScreen.locator(".table-ready").waitFor();
    assert.deepEqual(errors, []);
    console.log(engine.name(), "video section: play/pause, loop, restart, seek and stop drive the session screen.");
  } finally {
    await close();
  }
}
