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
    await button("Open session screen").waitFor({ timeout: 60000 });
    const video = await film(page);
    const openSessionScreen = async () => {
      const popup = context.waitForEvent("page");
      await click("Open session screen");
      const sessionScreen = await popup;
      await sessionScreen.locator(".table-ready").waitFor();
      return sessionScreen;
    };
    const panel = page.getByRole("complementary", { name: "Presentation controls" });
    const audio = panel.getByRole("region", { name: "Audio", exact: true });
    const media = () => audio.getByRole("button", { name: "Audio", exact: true }).click();
    const preview = page.getByRole("region", { name: "Private preview" });
    const play = () => preview.getByRole("button", { name: "Play", exact: true }).click();
    await media();
    await page.getByLabel("Choose media files").setInputFiles([silence(), video, { ...silence(), name: "Second cue.wav" }]);
    await page.getByRole("button", { name: /Private-cue/ }).click();
    await click("Organize");
    await page.getByLabel("Folder", { exact: true }).fill("Ambience");
    await shot("edit");
    await click("Save changes");
    await page.getByLabel("Media folder").selectOption({ label: "Ambience" });
    await page.getByRole("button", { name: /Private-cue/ }).waitFor();
    assert.equal(await page.getByRole("button", { name: /Hidden-storm/ }).count(), 0);
    await page.getByLabel("Media folder").selectOption({ label: "All folders" });
    await shot("audio");
    // Desk sound plays through Web Audio (LoopTrack), not an <audio> element.
    const tracks = () => page.evaluate(() => window.__loopTracks.size);
    const sound = { evaluate: fn => page.evaluateHandle(() => [...window.__loopTracks][0]).then(track => track.evaluate(fn)) };
    assert.equal(await tracks(), 0);
    assert.equal(await page.locator(".desk-output audio").count(), 0);
    const playing = () => page.waitForFunction(() => {
      const rows = [...window.__loopTracks];
      return rows.length === 1 && rows[0].readyState > 0 && !rows[0].paused && !rows[0].muted && rows[0].currentTime > 0;
    });
    await preview.getByText("As audio · Desk only").waitFor();
    assert.equal(await preview.getByRole("button", { name: /^Play/ }).count(), 1, "One way to play a sound: as audio");
    await play();
    await playing();
    assert.equal(await sound.evaluate(el => el.loop), true);
    await audio.getByText("Private-cue", { exact: true }).waitFor();
    await shot("playing");
    assert.equal(context.pages().length, 1, "Sound must not create a session screen");
    const original = await page.evaluateHandle(() => [...window.__loopTracks][0]);
    const first = await openSessionScreen();
    assert.equal(await first.locator("audio").count(), 0);
    await first.close();
    await button("Open session screen").waitFor();
    assert.ok(await original.evaluate(el => !el.released && !el.paused && !el.muted), "Closing the session screen must not disturb music");
    const sessionScreen = await openSessionScreen();
    assert.equal(await sessionScreen.locator("audio").count(), 0);
    await click("Journal");
    assert.ok(await panel.isVisible());
    await panel.getByLabel("Audio volume").fill("26");
    await page.waitForFunction(() => Math.abs([...window.__loopTracks][0].volume - .26) < .01);
    await click("Mute audio");
    await page.waitForFunction(() => [...window.__loopTracks][0].muted);
    await click("Unmute audio");
    await click("Collapse controls");
    await panel.waitFor({ state: "hidden" });
    await click("Presentation controls");
    await click("Pause audio");
    await button("Play audio").waitFor();
    await audio.getByLabel("Seek audio").fill("3");
    await page.waitForFunction(() => Math.abs([...window.__loopTracks][0].currentTime - 3) < .1);
    await click("Loop audio");
    assert.equal(await sound.evaluate(el => el.loop), false);
    await click("Play audio");
    await playing();
    await media();
    const other = page.getByRole("group", { name: "Second cue", exact: true });
    await other.getByRole("button", { name: "Play now" }).click();
    await audio.getByText("Second cue", { exact: true }).waitFor();
    await playing();
    assert.ok(await original.evaluate(el => el.released && el.paused), "A new file replaces the previous one");
    assert.deepEqual(await sound.evaluate(el => [el.loop, Math.round(el.volume * 100)]), [false, 26]);
    await click("Loop audio");
    await page.getByRole("button", { name: /Hidden-storm/ }).click();
    await page.locator(".media-stage video").waitFor();
    await preview.getByRole("button", { name: "Show on session screen" }).click();
    await sessionScreen.waitForFunction(() => document.querySelector("video")?.videoWidth === 128);
    assert.doesNotMatch(await sessionScreen.content(), /Private-cue|Hidden-storm|Ambience|Second cue|preview-world/);
    await page.setViewportSize({ width: 1301, height: 768 });
    // The video's sound is set in the Audio section; this film is silent.
    assert.equal(await panel.getByRole("region", { name: "Session screen" }).getByLabel("Video volume").count(), 0);
    assert.equal(await audio.getByLabel("Audio volume").count(), 1);
    await click("Open Private-cue");
    await play();
    await audio.getByText("Private-cue", { exact: true }).waitFor();
    await playing();
    assert.equal(await sessionScreen.locator("audio,video").count(), 1);
    assert.equal(await tracks(), 1);
    await shot("video-and-audio");
    // Battle and other sections may scroll below; both live transports must be
    // fully in view without scrolling, and nothing may overflow sideways.
    assert.ok(await page.locator(".desk-console-body").evaluate(el => {
      const box = el.getBoundingClientRect();
      const rows = [...el.querySelectorAll(".desk-playback[data-active=true]")];
      return el.scrollTop === 0 && rows.length === 2 && el.scrollWidth <= el.clientWidth + 1 && rows.every(row => {
        const r = row.getBoundingClientRect();
        return r.top >= box.top - 1 && r.bottom <= box.bottom + 1;
      });
    }), "Audio and video controls must fit in the open panel on a laptop");
    await click("Clear session screen");
    assert.equal(await sessionScreen.locator("video").count(), 0);
    await playing();
    assert.equal((await sessionScreen.locator("body > :not(.session-screen-controls)").allInnerTexts()).join("").trim(), "3DE-393");
    await sessionScreen.locator(".table-ready").waitFor();
    await click("Session screen");
    await click("Stop audio");
    assert.equal(await tracks(), 0);
    await sessionScreen.locator(".table-ready").waitFor();
    assert.equal(await sessionScreen.locator("audio,video,img").count(), 0);
    assert.equal(await panel.locator(".desk-playback[data-active=true]").count(), 0);
    await page.setViewportSize({ width: 320, height: 568 });
    await click("Media");
    await click("Back to files");
    await page.getByRole("button", { name: /Private-cue/ }).click();
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await play();
    await playing();
    await shot("phone");
    await click("Stop audio");
    assert.equal(await tracks(), 0);
    assert.deepEqual(errors, []);
    console.log(engine.name() + " passed media folders, silent preview, one desk audio player, replacement, session screen independence and transport controls.");
  } catch (error) {
    await shot("failure");
    console.error(await page.locator("body").innerText().catch(() => ""));
    throw error;
  } finally {
    await close();
  }
}

for (const engine of [chromium, webkit]) await run(engine);
