import assert from "node:assert/strict";
import { refresh } from "./reload.mjs";

const button = (root, name) => root.getByRole("button", { name, exact: true });
const click = (root, name) => button(root, name).click();
const chapter = (dm, name) => click(dm.getByRole("navigation", { name: "Campaign chapters" }), name);

// A loaded WebP and a seeked video can both have dimensions and a playback
// position before the browser paints anything. Read the actual phone screen.
async function checkPicture(hunter, shot, selector, name) {
  const media = hunter.locator(selector);
  await media.waitFor();
  await media.evaluate(async el => {
    if (el instanceof HTMLImageElement) await el.decode();
    await new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)));
  });
  const frame = await shot(hunter, name);
  const visible = await media.evaluate(async (el, png) => {
    const image = new Image();
    image.src = "data:image/png;base64," + png;
    await image.decode();
    const rect = el.getBoundingClientRect();
    const scale = image.naturalWidth / innerWidth;
    const ctx = document.createElement("canvas").getContext("2d");
    ctx.drawImage(image, rect.x * scale, rect.y * scale, rect.width * scale, rect.height * scale, 0, 0, 32, 18);
    const pixels = ctx.getImageData(0, 0, 32, 18).data;
    return pixels.filter((n, i) => i % 4 === 0 && n + pixels[i + 1] + pixels[i + 2] > 120).length;
  }, frame.toString("base64"));
  assert.ok(visible > 40, name + " must paint more than just a dark background and the expand button");
}

export async function remote(dm, hunter, context, shot) {
  const player = hunter.getByRole("region", { name: "Session screen" });
  const map = player.locator(".shared-art img");
  const select = text => dm.getByRole("group", { name: "Media files" }).getByRole("button").filter({ hasText: text }).click();
  const alive = () => hunter.waitForFunction(() => {
    const audio = document.querySelector(".session-screen-mirror audio");
    return audio && !audio.paused && !audio.muted && audio.currentTime > .05;
  });
  // The session screen is off until the player turns it on from the session panel.
  await click(hunter, "Session screen");
  await button(player, "Enable sound").waitFor();
  await click(dm, "Session screen");
  await click(dm, "Stop audio");
  const message = "A second lamp appears over the water.";
  await click(dm, "Handout");
  await dm.getByLabel("Handout text").fill(message);
  await click(dm, "Show handout");
  await click(dm, "Session screen");
  await player.getByText(message).waitFor();
  assert.equal(context.pages().length, 2, "Sharing remotely must not open a session screen");
  await shot(hunter, "remote-handout");
  await click(dm, "Clear session screen");
  await player.getByText(message).waitFor({ state: "detached" });
  await chapter(dm, "Sessions");
  await click(dm, "Open Ferryman’s token");
  assert.equal(await player.locator("audio,img,video").count(), 0);
  assert.doesNotMatch(await hunter.locator("body").innerText(), /Ferryman’s token|Senn locked|brass token/);
  await click(dm.getByRole("dialog"), "Show handout · Live hunters");
  await player.getByText("A brass token engraved with six small oars.").waitFor();
  assert.doesNotMatch(await hunter.locator("body").innerText(), /Ferryman’s token|Senn locked/);
  await dm.getByRole("button", { name: /^Show image/ }).click();
  await hunter.waitForFunction(() => document.querySelector(".shared-art img")?.naturalWidth > 900);
  await checkPicture(hunter, shot, ".shared-art img", "remote-art");
  await click(player, "Expand artwork");
  await hunter.getByRole("dialog", { name: "Shared artwork" }).waitFor();
  await click(hunter, "Close artwork");
  await refresh(hunter);
  await map.waitFor();
  await dm.getByRole("listitem").filter({ hasText: "Water beneath the quay" })
    .getByRole("button", { name: /^Play/ }).click();
  await player.getByText("Audio", { exact: true }).waitFor();
  assert.equal(await player.locator("audio").count(), 0, "A player at the table should not download a soundtrack by default");
  await click(player, "Enable sound");
  await alive();
  assert.equal(await dm.locator(".desk-output audio").evaluate(el => el.muted || el.paused), false);
  assert.equal(await map.count(), 1);
  assert.doesNotMatch(await player.innerHTML(), /Six men breathing|Night crossing|DM guide|Lantern Quay|Ferry chart|Water beneath|users\/|firebasestorage/i);
  console.log("Remote handout, clear, private session prep, expanded artwork, late connection and optional sound passed.");
  await click(dm, "Session screen");
  await click(dm, "Pause audio");
  await hunter.waitForFunction(() => document.querySelector(".session-screen-mirror audio")?.paused);
  await dm.getByLabel("Seek audio").fill("2");
  await hunter.waitForFunction(() => Math.abs(document.querySelector(".session-screen-mirror audio")?.currentTime - 2) < .3);
  await click(dm, "Play audio");
  await alive();
  await click(dm, "Mute audio");
  await hunter.waitForFunction(() => document.querySelector(".session-screen-mirror audio")?.muted);
  await click(dm, "Unmute audio");
  await alive();
  await shot(hunter, "remote-sound");
  const popup = context.waitForEvent("page");
  await click(dm, "Open session screen");
  const sessionScreen = await popup;
  await sessionScreen.locator(".table-code").waitFor();
  await sessionScreen.locator("img").waitFor();
  assert.equal(await sessionScreen.locator("audio").count(), 0);
  assert.equal(await dm.locator(".desk-output audio").evaluate(el => el.muted || el.paused), false);
  await alive();
  await chapter(dm, "Media");
  const previous = await player.locator("audio").elementHandle();
  await click(dm.getByRole("group", { name: "Night crossing", exact: true }), "Play now");
  await hunter.waitForFunction(old => !old.isConnected && old.paused, previous);
  await alive();
  assert.equal(await player.locator("audio").count(), 1);
  assert.equal(await dm.locator(".desk-output audio").count(), 1);
  assert.equal(await map.count(), 1);
  assert.doesNotMatch(await player.innerHTML(), /Night crossing|Water beneath/);
  await select("Rain at Lantern");
  // Session screen playback and the hunter's Firestore feed update independently. Hold
  // the download until this hunter has seen both the live and ended cues.
  const endpoint = "http://127.0.0.1:5001/**/tableMedia";
  const gate = Promise.withResolvers();
  const holdFilm = async route => {
    const request = route.request();
    if (request.method() === "POST" && request.postDataJSON().channel === "screen") await gate.promise;
    await route.fallback();
  };
  await hunter.route(endpoint, holdFilm);
  try {
    await click(dm, "Show on session screen");
    await player.getByText("Film · Audio", { exact: true }).waitFor();
    await sessionScreen.waitForFunction(() => document.querySelector("video")?.ended);
    await player.getByText("Audio", { exact: true }).waitFor();
    await player.getByText("Loading film…").waitFor();
    gate.resolve();
    await player.getByText("Loading film…").waitFor({ state: "hidden" });
  } finally {
    gate.resolve();
    await hunter.unroute(endpoint, holdFilm);
  }
  await hunter.waitForFunction(() => {
    const video = document.querySelector(".session-screen-mirror video");
    return video && video.videoWidth === 1280 && video.readyState >= 2 && !video.paused &&
      !video.seeking && video.currentTime > .05 && video.currentTime < video.duration / 2;
  });
  await checkPicture(hunter, shot, ".session-screen-mirror video", "remote-video");
  const still = () => hunter.waitForFunction(() => {
    const video = document.querySelector(".session-screen-mirror video");
    return video && video.paused && !video.seeking && video.currentTime > 9.8 && video.currentTime < video.duration;
  });
  await still();
  await checkPicture(hunter, shot, ".session-screen-mirror video", "remote-still");
  await click(dm, "Session screen");
  await click(dm, "Pause audio");
  await dm.getByLabel("Seek audio").fill("2");
  await hunter.getByRole("link", { name: "Campaigns", exact: true }).click();
  await hunter.getByRole("button", { name: /The Last Ferry/ }).click();
  await still();
  await click(player, "Enable sound");
  await hunter.waitForFunction(() => {
    const track = document.querySelector(".session-screen-mirror audio");
    return track && track.paused && Math.abs(track.currentTime - 2) < .3;
  });
  await checkPicture(hunter, shot, ".session-screen-mirror video", "remote-return");
  await click(dm, "Play audio");
  await alive();
  console.log("Slow film playback, visible last frame and rejoining a paused soundtrack passed.");
  await click(dm, "Clear session screen");
  await player.locator("video").waitFor({ state: "detached" });
  await alive();
  await sessionScreen.locator(".table-ready").waitFor();
  await click(dm, "Session screen");
  await click(dm, "Stop audio");
  await player.locator("audio").waitFor({ state: "detached" });
  await sessionScreen.close();
  await chapter(dm, "Sessions");
  console.log("Remote pause, seek, resume, mute, session screen handoff, film, blank and stop passed.");
}
