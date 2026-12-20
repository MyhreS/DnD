// Music, the film's sound and a voice line play together. The music dips
// while the film or the voice has sound and returns after; the DM can mute
// the film or turn the dip off. Also screenshots the Controls.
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
    const shot = name => page.screenshot({ path: `screenshots/cs-screen-mix-${engine.name()}-${name}.png` });
    const button = name => page.getByRole("button", { name, exact: true });
    const panel = page.getByRole("complementary", { name: "Presentation controls" });
    const preview = page.getByRole("region", { name: "Private preview" });
    const tracks = () => page.evaluate(() => [...window.__loopTracks].map(t => ({ lowered: t.lowered, paused: t.paused })));
    const music = level => page.waitForFunction(level => {
      const track = [...window.__loopTracks][0];
      return track && !track.paused && track.lowered === level;
    }, level);

    await page.goto(BASE + "/play/dm?preview=admin.dm&world=preview-world");
    await button("Open screen").waitFor({ timeout: 60000 });
    const popup = context.waitForEvent("page");
    await button("Open screen").click();
    const tv = await popup;
    await tv.locator(".table-ready").waitFor();
    await button("Media").click();
    await page.getByLabel("Choose media files").setInputFiles([silence(), { ...silence(), name: "Bell line.wav" }, await film(page)]);
    await page.getByText("3 files added.").waitFor();
    await button("Dismiss").click();

    await button("Open Private-cue").click();
    await preview.getByRole("button", { name: "Play", exact: true }).click();
    await music(1);

    await button("Back to files").click();
    await button("Open Hidden-storm").click();
    await preview.getByRole("button", { name: "Show on screen" }).click();
    await tv.waitForFunction(() => document.querySelector("video")?.videoWidth === 128);
    await panel.getByRole("button", { name: "Loop video" }).click();
    await music(.3);

    await panel.getByRole("button", { name: "Mute video" }).click();
    await music(1);

    await button("Back to files").click();
    await button("Open Bell line").click();
    await preview.getByRole("button", { name: "Play as voice" }).click();
    await page.waitForFunction(() => window.__loopTracks.size === 2);
    await music(.3);
    assert.equal((await tracks()).filter(t => !t.paused).length, 2, "Music keeps playing under the voice");
    assert.equal(await tv.locator("video").count(), 1, "The voice does not stop the film");

    const duck = panel.getByLabel("Lower under video & voice");
    await duck.uncheck();
    await music(1);
    await duck.check();
    await music(.3);

    await panel.getByRole("button", { name: "Unmute video" }).click();
    await panel.getByRole("region", { name: "Voice" }).scrollIntoViewIfNeeded();
    await shot("desktop");
    await page.setViewportSize({ width: 393, height: 852 });
    await panel.getByRole("region", { name: "Music" }).scrollIntoViewIfNeeded();
    await shot("phone");
    await page.setViewportSize({ width: 1440, height: 900 });
    await button("Collapse controls").click();
    await shot("rail");
    await button("Presentation controls").click();

    await panel.getByRole("button", { name: "Mute video" }).click();
    await panel.getByRole("button", { name: "Stop voice" }).click();
    await music(1);
    assert.equal(await page.evaluate(() => window.__loopTracks.size), 1);
    assert.deepEqual(errors, []);
    console.log(engine.name(), "music, film and voice mix; music dips and returns; mute and dip toggle work.");
  } finally {
    await close();
  }
}
