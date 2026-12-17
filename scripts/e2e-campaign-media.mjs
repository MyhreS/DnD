import assert from "node:assert/strict";
import { chromium, webkit } from "playwright";
import { previewFixture } from "./preview-fixture.mjs";

// A valid 12-second silent WAV. Keep the test quiet even on an unmuted machine.
function silence() {
  const pcm = Buffer.alloc(12 * 8000, 128);
  const header = Buffer.alloc(44);
  header.write("RIFF", 0);
  header.writeUInt32LE(pcm.length + 36, 4);
  header.write("WAVEfmt ", 8);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(1, 22);
  header.writeUInt32LE(8000, 24);
  header.writeUInt32LE(8000, 28);
  header.writeUInt16LE(1, 32);
  header.writeUInt16LE(8, 34);
  header.write("data", 36);
  header.writeUInt32LE(pcm.length, 40);
  return { name: "Private-cue.wav", mimeType: "audio/wav", buffer: Buffer.concat([header, pcm]) };
}

// Encode a synthetic stage inside the browser with its own supported codec.
async function film(page) {
  const { type, bytes } = await page.evaluate(async () => {
    const canvas = document.createElement("canvas");
    canvas.width = 128;
    canvas.height = 96;
    const ctx = canvas.getContext("2d");
    const stream = canvas.captureStream(10);
    const type = ["video/webm", "video/mp4"].find(format => MediaRecorder.isTypeSupported(format));
    const encoder = new MediaRecorder(stream, { mimeType: type });
    const chunks = [];
    const ended = new Promise(resolve => { encoder.onstop = resolve; });
    encoder.ondataavailable = event => chunks.push(event.data);
    encoder.start();
    for (let i = 1; i <= 15; i++) {
      ctx.fillStyle = "hsl(" + i * 12 + " 40% 50%)";
      ctx.fillRect(0, 0, 128, 96);
      await new Promise(resolve => setTimeout(resolve, 100));
    }
    encoder.stop();
    await ended;
    stream.getTracks().forEach(track => track.stop());
    return { type, bytes: Array.from(new Uint8Array(await new Blob(chunks).arrayBuffer())) };
  });
  return { name: "Hidden-storm." + type.slice(6), mimeType: type, buffer: Buffer.from(bytes) };
}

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
    await click("Display");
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
    await click("Blank TV");
    assert.equal(await tv.locator("video").count(), 0);
    assert.equal(await tv.locator("audio").count(), 2);
    await click("Display");
    await click("Stop all");
    assert.equal(await tv.locator("audio,video,img").count(), 0);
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
