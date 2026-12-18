// Local preview only. Exercise the real gallery, the editor, class follow
// mode and the no-WebGL fallback with the disposable player fixture.
import assert from "node:assert/strict";
import { chromium, webkit } from "playwright";
import appearances from "../src/world/appearances.json" with { type: "json" };
import { previewFixture } from "./preview-fixture.mjs";

const sizes = [
  [320, 568], [360, 681], [402, 714], [390, 844], [667, 375], [768, 1024], [819, 900], [820, 1000],
  [979, 670], [980, 540], [1024, 600], [1180, 1000], [1280, 720], [1372, 872], [1440, 900], [1920, 1080],
];
const button = (scope, name) => scope.getByRole("button", { name, exact: true });
const chooser = page => page.getByRole("dialog", { name: "Hunter appearance" });
const model = (page, id) => page.locator('.artwork-panel[data-active] canvas[data-hunter="' + id + '"]');
const shot = (page, name) => page.screenshot({ path: "screenshots/" + name + ".png", animations: "disabled" });

async function checkLayouts(page, label, capture) {
  const failures = [];
  for (const [width, height] of sizes) {
    await page.setViewportSize({ width, height });
    await page.waitForFunction(() => parseFloat(document.documentElement.style.getPropertyValue("--app-height")) === innerHeight);
    const issues = await page.evaluate(() => {
      const problems = [];
      const dialog = document.querySelector(".look-dialog[open]");
      const root = dialog ?? document.querySelector(".creating-hunter");
      if (document.documentElement.scrollWidth > innerWidth + 2) problems.push("window");
      for (const el of root.querySelectorAll(
        ".look-book, .look-choices, .look-choices button, .look-book footer, .character-sheet-upgrade-step, .creation-classes, .character-sheet-upgrade-actions",
      )) {
        if (el.scrollWidth > el.clientWidth + 2) problems.push([el.className, el.scrollWidth, el.clientWidth]);
      }
      for (const el of root.querySelectorAll(
        ".look-dialog footer button, .hunter-actions button, .character-sheet-back, .look-trigger, .character-sheet-upgrade-actions button",
      )) {
        if (!el.checkVisibility({ visibilityProperty: true })) continue;
        const { top, left, right, bottom, width, height } = el.getBoundingClientRect();
        if (el.closest(".hunter-actions") && (width < 44 || height < 44))
          problems.push(["small action", el.ariaLabel, width, height]);
        if (!width || !height || left < -1 || right > innerWidth + 1 || top < -1 || bottom > innerHeight + 1)
          problems.push([el.textContent, left, top, right, bottom]);
        else if (!el.disabled && !el.contains(document.elementFromPoint(left + width / 2, top + height / 2)))
          problems.push("covered " + (el.ariaLabel ?? el.textContent));
      }
      for (const label of root.querySelectorAll(".creation-classes b")) {
        if (label.clientHeight > parseFloat(getComputedStyle(label).lineHeight) + 2) problems.push(label.textContent);
      }
      // The gallery must crop the original at layout size. Enlarging an
      // already painted thumbnail loses the eyes and fine costume details.
      for (const image of root.querySelectorAll(".look-detail img")) {
        const frame = image.parentElement.getBoundingClientRect();
        const portrait = image.getBoundingClientRect();
        const center = portrait.left + portrait.width / 2;
        if (!frame.height || portrait.width < Math.min(2 * frame.height, 3 * frame.width) ||
            Math.abs(portrait.width - portrait.height) > 1 ||
            Math.abs(image.offsetWidth - portrait.width) > 1 || Math.abs(portrait.top - frame.top) > 1 ||
            Math.abs(center - frame.left - frame.width / 2) > frame.width * 0.2)
          problems.push(["portrait crop", image.parentElement.dataset.look, frame.width, frame.height, portrait.width, portrait.height]);
      }
      const list = root.querySelector(".look-choices, .character-sheet-upgrade-step");
      if (list.clientHeight < 70) problems.push("no usable space to scroll");
      if (dialog && innerWidth >= 1180 && innerHeight >= 720 && list.children.length <= 24 &&
          list.scrollHeight > list.clientHeight + 2) problems.push("desktop gallery needs a scroll");
      const outline = root.querySelector(".creation-outline");
      if (outline?.offsetHeight && innerWidth <= 430 && innerHeight > innerWidth &&
          outline.getBoundingClientRect().bottom > list.getBoundingClientRect().bottom - 4)
        problems.push("creation outline clipped at the footer");
      return problems;
    });
    if (issues.length) failures.push({ width, height, issues });
    if (capture && [320, 390, 667, 820, 980, 1280, 1440].includes(width)) await shot(page, label + "-" + width);
  }
  assert.deepEqual(failures, [], label + " " + JSON.stringify(failures));
  await page.setViewportSize({ width: 1280, height: 720 });
}

async function rosterFigure(page, capture) {
  const change = button(page, "Change figure for Eileen the Crow");
  const dialog = chooser(page);
  await change.waitFor();
  for (const width of [320, 390, 600, 980, 1440]) {
    await page.setViewportSize({ width, height: width === 320 ? 568 : width === 980 ? 540 : 844 });
    await change.scrollIntoViewIfNeeded();
    assert(await change.evaluate(el => {
      const rect = el.getBoundingClientRect();
      return rect.height >= 44 && rect.left >= 0 && rect.right <= innerWidth &&
        el.scrollWidth <= el.clientWidth + 1 && el.contains(document.elementFromPoint(rect.x + rect.width / 2, rect.y + rect.height / 2));
    }), "Roster figure control doesn't fit at " + width);
    if (capture) await shot(page, "roster-figure-" + width);
  }
  await page.setViewportSize({ width: 390, height: 844 });
  const stats = await page.locator(".hunter-slot").innerText();
  await change.click();
  await button(dialog, "Tide Reader Deepcaller").click();
  await button(dialog, "Cancel").click();
  await dialog.waitFor({ state: "hidden" });
  await page.locator('.hunter-slot img[src="/world/wayfinder.webp"]').waitFor();
  await change.click();
  await button(dialog, "Tide Reader Deepcaller").click();
  await button(dialog, "Use appearance").click();
  await dialog.waitFor({ state: "hidden" });
  await page.locator('.hunter-slot img[src="/world/tidereader.webp"]').waitFor();
  assert.equal(await page.locator(".hunter-slot").innerText(), stats);
  await button(page, "Edit Eileen the Crow").click();
  await model(page, "tidereader").waitFor({ state: "attached" });
  await button(page.getByTestId("character-sheet"), "Back").click();
  await change.click();
  assert.equal(await button(dialog, "Tide Reader Deepcaller").getAttribute("aria-pressed"), "true");
  await button(dialog, "Class default").click();
  await button(dialog, "Use appearance").click();
  await dialog.waitFor({ state: "hidden" });
  await page.locator('.hunter-slot img[src="/world/wayfinder.webp"]').waitFor();
  await page.setViewportSize({ width: 1280, height: 720 });
}

async function existingHunter(page, capture, fallback) {
  const sheet = page.getByTestId("character-sheet");
  const dialog = chooser(page);
  await button(page, "Edit Eileen the Crow").click();
  await sheet.waitFor();
  await model(page, "wayfinder").waitFor({ state: "attached" });
  const before = await sheet.locator(".appsheet-character-meta, .ledger-vital").allInnerTexts();
  const turn = sheet.getByRole("slider", { name: "Rotate hunter" });
  const hasGL = await page.evaluate(() => !!document.createElement("canvas").getContext("webgl2"));
  if (hasGL) {
    await turn.press("ArrowRight");
    assert.equal(await turn.getAttribute("aria-valuenow"), "15");
  }
  const change = button(sheet, "Change appearance");
  await change.click();
  await dialog.waitFor();
  const options = dialog.locator(".look-choices button");
  assert.equal(await options.count(), appearances.length);
  assert((await dialog.locator("header p").innerText()).includes("Browse " + appearances.length + " looks"));
  assert.equal(await button(dialog, "Class default").getAttribute("aria-pressed"), "true");
  assert.equal(await button(dialog, "Wayfinder Scout").getAttribute("aria-pressed"), "true");
  const images = await dialog.locator(".look-choices img").evaluateAll(async imgs => {
    await Promise.all(imgs.map(img => img.decode()));
    return imgs.map(img => img.getAttribute("src"));
  });
  assert.deepEqual(new Set(images), new Set(appearances.map(({ id }) => "/world/" + id + ".webp")));
  assert.equal(await dialog.getByRole("button", { name: /^(All|Magic)$/ }).count(), 0);
  await button(dialog, "Stormbinder Deepcaller").click();
  assert.equal(await options.count(), appearances.length);
  if (hasGL) {
    const view = dialog.locator('canvas[data-painted][data-model="stormbinder"]');
    await view.waitFor();
    await checkLayouts(page, "spellcasters", capture);
    const still = await view.screenshot();
    await button(dialog, "Call lightning").click();
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    assert.notDeepEqual(await view.screenshot(), still, "No spell pose with reduced motion");
    await button(dialog, "Cinder Magus Deepcaller").click();
    await dialog.locator('canvas[data-painted][data-model="cinder"]').waitFor();
    await button(dialog, "Throw fire").click();
    assert.equal(await button(dialog, "Call lightning").count(), 0);
  } else assert.equal(await dialog.getByRole("group", { name: "Figure animations" }).count(), 0);
  await button(dialog, "Class default").click();
  assert.equal(await options.count(), appearances.length);
  if (fallback) assert.equal(hasGL, false);
  for (const choice of await options.all()) {
    await choice.click();
    const src = await choice.locator("img").getAttribute("src");
    assert.equal(await dialog.locator(".look-front").getAttribute("src"), src);
    if (hasGL) {
      const id = src.split("/").pop().replace(".webp", "");
      await dialog.locator('canvas[data-painted][data-model="' + id + '"]').waitFor();
      const controls = dialog.getByRole("group", { name: "Figure animations" });
      const look = appearances.find(item => item.id === id);
      assert.equal(await controls.count(), look.magic ? 1 : 0, id + " unexpected action controls");
      assert.equal(await controls.getByRole("button").count(), look.magic ? 3 : 0);
      for (const action of look.actions ?? []) {
        const play = button(controls, action.name);
        await play.click();
        // Sample both parts of the temporary selection in one browser task.
        // A slow graphics context can outlive a round trip to the runner.
        const active = await controls.evaluate(group => ({
          names: [...group.querySelectorAll("button[data-playing]")].map(b => b.ariaLabel),
          label: group.nextElementSibling.innerText,
        }));
        assert.deepEqual(active, { names: [action.name], label: action.name }, look.name + " " + action.name);
      }
      const slider = dialog.getByRole("slider", { name: "Rotate hunter" });
      await slider.press("ArrowLeft");
      assert.equal(await slider.getAttribute("aria-valuenow"), "345");
    } else {
      await dialog.locator(".look-front").evaluate(img => img.decode());
      assert.equal(await dialog.locator(".look-front").isVisible(), true);
      assert.equal(await dialog.getByRole("slider").count(), 0);
    }
  }
  await button(dialog, "Gravehand Bloodbound").click();
  if (hasGL) await dialog.locator('canvas[data-painted][data-model="gravehand"]').waitFor();
  await dialog.locator(".look-front").evaluate(img => img.decode());
  if (!fallback) await checkLayouts(page, "looks", capture);
  else if (capture) await shot(page, "looks-static");
  const zoom = button(dialog, "Close-up view");
  await zoom.click();
  assert.equal(await zoom.getAttribute("aria-pressed"), "true");
  if (hasGL) {
    await dialog.getByRole("slider").press("ArrowLeft");
    assert.equal(await dialog.getByRole("slider").getAttribute("aria-valuenow"), "345");
  }
  if (capture) await shot(page, fallback ? "portrait-static" : "portrait-gravehand");
  await page.setViewportSize({ width: 390, height: 844 });
  await button(dialog, "Pale Saint Bloodbound").click();
  if (hasGL) await dialog.locator('canvas[data-painted][data-model="palesaint"]').waitFor();
  await dialog.locator(".look-front").evaluate(img => img.decode());
  if (capture && !fallback) await shot(page, "portrait-palesaint");
  await zoom.click();
  assert.equal(await zoom.getAttribute("aria-pressed"), "false");
  const grid = dialog.locator(".look-choices");
  assert(await grid.evaluate(el => el.scrollTop > 0), "Expected the last row to scroll into view");
  await button(dialog, "Class default").click();
  assert.equal(await grid.evaluate(el => el.scrollTop), 0);
  assert.equal(await button(dialog, "Wayfinder Scout").getAttribute("aria-pressed"), "true");
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.keyboard.press("Escape");
  await dialog.waitFor({ state: "hidden" });
  await sheet.waitFor();
  await model(page, "wayfinder").waitFor({ state: "attached" });
  if (hasGL) assert.equal(await turn.getAttribute("aria-valuenow"), "15", "Browsing moved the original hunter");
  await change.click();
  await button(dialog, "Pale Saint Bloodbound").click();
  await button(dialog, "Use appearance").click();
  await model(page, "palesaint").waitFor({ state: "attached" });
  await sheet.locator(".hunter-controls [role=status]", { hasText: /^Saved$/ }).waitFor();
  assert.deepEqual(await sheet.locator(".appsheet-character-meta, .ledger-vital").allInnerTexts(), before);
  await button(sheet, "Back").click();
  await page.locator('.hunter-slot img[src="/world/palesaint.webp"]').waitFor();
  await button(page, "Edit Eileen the Crow").click();
  await model(page, "palesaint").waitFor({ state: "attached" });
  await sheet.getByRole("button", { name: /Hunter & build/ }).click();
  const panel = page.locator(".character-sheet-page-stack");
  await button(panel, "Change appearance").click();
  assert.equal(await button(dialog, "Pale Saint Bloodbound").getAttribute("aria-pressed"), "true");
  assert.equal(await button(dialog, "Pale Saint Bloodbound").evaluate(el => el === document.activeElement), true);
  await button(dialog, "Class default").click();
  await button(dialog, "Cancel").click();
  await model(page, "palesaint").waitFor({ state: "attached" });
  await button(panel, "Change appearance").click();
  await button(dialog, "Class default").click();
  await button(dialog, "Use appearance").click();
  await model(page, "wayfinder").waitFor({ state: "attached" });
  await button(panel, "Back").click();
  await button(sheet, "Back").click();
  await page.locator('.hunter-slot img[src="/world/wayfinder.webp"]').waitFor();
  console.log("Existing sheet, reset, cancel, " + appearances.length + " looks", hasGL ? "WebGL" : "static");
}

async function newHunter(page, capture) {
  await button(page, "Create hunter").click();
  await page.locator("body > .creating-hunter:not([inert])").waitFor();
  const input = page.getByLabel("Hunter name", { exact: true });
  await input.fill("The astronomer who lost his way past the western gate");
  await checkLayouts(page, "creation-name", capture);
  await input.press("Enter");
  await button(page, "Hunter Bloodbound").click();
  await model(page, "crimson").waitFor({ state: "attached" });
  await checkLayouts(page, "creation-classes", capture);
  // Short portrait layouts hide the full figure while choosing a class.
  // The gallery should still be reachable without leaving that step.
  await page.setViewportSize({ width: 402, height: 714 });
  await button(page, "Change appearance").click();
  const choices = chooser(page).locator(".look-choices button");
  assert.deepEqual(await choices.evaluateAll(items => items.slice(0, 3).map(item => item.getAttribute("aria-label"))),
    ["Crimson Duke Bloodbound", "Gravehand Bloodbound", "Pale Saint Bloodbound"]);
  await button(chooser(page), "Pale Saint Bloodbound").click();
  await button(chooser(page), "Use appearance").click();
  await button(page, "Hunter Bloodbound").locator('img[src="/world/palesaint.webp"]').waitFor();
  assert.equal(await page.locator(".character-sheet-upgrade-select select").inputValue(), "bloodbound");
  if (capture) await shot(page, "creation-chosen-402");
  await button(page, "Change appearance").click();
  await button(chooser(page), "Class default").click();
  await button(chooser(page), "Use appearance").click();
  await page.setViewportSize({ width: 1280, height: 720 });
  await button(page, "Hunter Scout").click();
  await model(page, "wayfinder").waitFor({ state: "attached" });
  await button(page, "Change appearance").click();
  await button(chooser(page), "Gravehand Bloodbound").click();
  await button(chooser(page), "Use appearance").click();
  await button(page, "Hunter Stalker").click();
  await model(page, "gravehand").waitFor({ state: "attached" });
  assert.equal(await page.locator(".character-sheet-upgrade-select select").inputValue(), "stalker");
  await button(page, "Next").click();
  await page.locator(".character-sheet-upgrade-select select").selectOption("noble");
  await checkLayouts(page, "creation-background", capture);
  await button(page, "Next").click();
  await checkLayouts(page, "creation-points", capture);
  await button(page, "Back").click();
  await button(page, "Discard changes").click();
  await page.getByRole("heading", { name: "Choose a hunter" }).waitFor();
  assert.equal(await page.locator(".hunter-slot").count(), 1);
}

for (const engine of [chromium, webkit]) {
  const { BASE, newContext, close } = await previewFixture(5253, engine);
  try {
    const capture = engine === chromium;
    for (const fallback of capture ? [false, true] : [false]) {
      const context = await newContext({ viewport: { width: 1280, height: 720 } });
      if (fallback) await context.addInitScript(() => {
        const original = HTMLCanvasElement.prototype.getContext;
        HTMLCanvasElement.prototype.getContext = function (type, ...args) {
          return type.startsWith("webgl") ? null : original.call(this, type, ...args);
        };
      });
      const page = await context.newPage();
      const errors = [];
      page.on("pageerror", error => errors.push(String(error)));
      await page.goto(BASE + "/play/hunter?preview=user.player");
      await page.evaluate(() => document.fonts.ready);
      await rosterFigure(page, capture && !fallback);
      await existingHunter(page, capture, fallback);
      if (!fallback) await newHunter(page, capture);
      assert.deepEqual(errors, []);
      await context.close();
    }
    console.log(engine.name(), "hunter appearances passed.");
  } finally {
    await close();
  }
}
