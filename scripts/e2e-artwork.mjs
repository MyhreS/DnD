import assert from "node:assert/strict";
import { previewFixture } from "./preview-fixture.mjs";

const { BASE: base, newContext, close } = await previewFixture(5222);
const errors = [];
async function localPage(options) {
  const context = await newContext({ reducedMotion: "no-preference", ...options });
  return context.newPage();
}
try {
  for (const [width, height] of [
    [1440, 900],
    [390, 844],
    [844, 390],
  ]) {
    const page = await localPage({
      viewport: { width, height },
      isMobile: width < 980,
      hasTouch: width < 980,
    });
    page.setDefaultTimeout(10000);
    page.on("pageerror", (error) => errors.push(error.message));
    page.on("request", (request) => {
      const file = new URL(request.url()).pathname;
      if (file.startsWith("/fortress/")) errors.push("Artwork requested " + file);
    });
    await page.goto(base + "/?preview=user.player");
    const world = page.locator(".artwork-world");
    const moving = page.locator(".artwork-world[data-moving]");
    const active = page.locator(".artwork-panel[data-active]");
    const settled = page.locator(".artwork-world:not([data-moving])");
    await page.locator(".book-opening").waitFor({ state: "detached" });
    await settled.waitFor();
    assert.equal(await page.locator(".world-switch,.fortress").count(), 0);
    await page.waitForFunction(() => document.querySelector(".artwork-light")?.width > 1);
    const images = await world
      .locator(".artwork-paint img")
      .evaluateAll((imgs) =>
        imgs.map((img) => (img.complete && img.naturalWidth > 0 ? img.getAttribute("src") : null)),
      );
    assert.deepEqual(
      new Set(images),
      new Set(["citadel", "chapel", "council", "archive"].map((n) => "/world/" + n + ".webp")),
    );
    // Sample the DOM during the turn in one task. Rendering the live hunter
    // with software WebGL can otherwise take longer than a whole turn.
    await page.evaluate(() => {
      window.turns = [];
      new MutationObserver((records) => {
        for (const target of new Set(records.map((entry) => entry.target))) {
          if (!target.dataset.direction) continue;
          const chapter = target.classList.contains("artwork-chapter");
          const leaf = chapter ? target : target.querySelector(".artwork-leaf");
          // The destination must already be laid out at full opacity on
          // frame one. Only the old page and the curl can cover it.
          const arriving =
            document.querySelector("body > .character-editor-modal.view-app") ??
            document.querySelector("#root > :is(.title-screen, .realm, .campaign-desk), #root > .kept-desk:not([hidden]) > :is(.campaign-desk, .kept-campaign:not([hidden]) > .campaign-desk)");
          const panel = chapter
            ? target.parentElement.querySelector(".sheet-chapter:not([hidden]) .sheet-side")
            : arriving.querySelector(
                ".roster-panel, .hunter-lobby, .character-editor-modal .hunter-compass, .desk-panel, .codex-page",
              ) ?? arriving;
          window.firstPanel = panel;
          const front = target.querySelector("[data-front]");
          const ink = front?.querySelector(":scope > [data-ink]");
          const visible = panel.checkVisibility({ opacityProperty: true, visibilityProperty: true });
          const content = panel.matches(".hunter-compass") ? "Hunter sheet" :
            panel.querySelector("h1")?.textContent || panel.querySelector("nav")?.ariaLabel;
          window.turns.push({
            direction: target.dataset.direction,
            moving: !!document.querySelector(".artwork-world[data-moving]"),
            painted: leaf.width > 1 && leaf.height > 1,
            ready: visible && getComputedStyle(panel).opacity === "1",
            content: chapter ? target.parentElement.dataset.chapter : content,
            covered: chapter || (
              !!arriving.closest("[inert]") && !!front.style.clipPath && ink?.inert && !!ink.firstElementChild &&
              !ink.querySelector("[id], [name], audio, video, iframe") &&
              Number(getComputedStyle(leaf).zIndex) > Number(getComputedStyle(front).zIndex)
            ),
            old: document.querySelectorAll(".appsheet-workspace > [data-turned][inert]").length,
          });
        }
      }).observe(document.body, { subtree: true, attributes: true, attributeFilter: ["data-direction"] });
    });
    const expectTurn = async (direction, content, chapter = false) => {
      await page.waitForFunction(() => window.turns.length);
      assert.deepEqual(await page.evaluate(() => window.turns.shift()), {
        direction,
        moving: !chapter,
        painted: true,
        ready: true,
        content,
        covered: true,
        old: chapter ? 1 : 0,
      });
    };
    const turn = async (button, room, dir, content) => {
      await button.click();
      await expectTurn(dir, content);
      await settled.waitFor();
      assert.equal(await settled.getAttribute("data-room"), room);
      assert.equal(await active.count(), 1);
      assert.equal(await world.locator("[style*='clip-path']").count(), 0);
      assert.equal(await page.locator("[data-ink], #root > [inert], body > .character-editor-modal[inert]").count(), 0);
      assert.ok(await page.evaluate(() => {
        const panel = window.firstPanel;
        return panel.isConnected && getComputedStyle(panel).opacity === "1" &&
          panel.checkVisibility({ opacityProperty: true, visibilityProperty: true });
      }), content + " was replaced or faded after the turn");
    };
    // Check the actual pixels. A mounted canvas can still be empty or have
    // a stopped animation after a page turn or a change to Reduce Motion.
    const expectLivingPaint = async () => {
      const light = page.locator(".artwork-light");
      assert.equal(await light.count(), 1, "Only the visible painting should be animated");
      await page.waitForFunction(() => document.querySelector(".artwork-light")?.width > 1);
      const changed = await light.evaluate(async (canvas) => {
        const sample = document.createElement("canvas");
        sample.width = 96;
        sample.height = 54;
        const ctx = sample.getContext("2d", { willReadFrequently: true });
        const snapshot = () => {
          ctx.clearRect(0, 0, 96, 54);
          ctx.drawImage(canvas, 0, 0, 96, 54);
          return ctx.getImageData(0, 0, 96, 54).data;
        };
        const before = snapshot();
        await new Promise((resolve) => setTimeout(() => requestAnimationFrame(resolve), 180));
        return snapshot().some((value, index) => Math.abs(value - before[index]) > 1);
      });
      assert.ok(changed, `The ${await settled.getAttribute("data-room")} painting is still`);
    };
    await expectLivingPaint();
    await turn(page.getByRole("link", { name: /as hunter/i }), "chapel", "forward", "Choose a hunter");
    await expectLivingPaint();
    const [plate, actor] = await Promise.all([
      active.locator(".artwork-paint").boundingBox(),
      active.locator(".hunter-render").boundingBox(),
    ]);
    assert(plate.x < 1 && plate.x + plate.width >= width - 1, "Chapel painting has a visible seam");
    assert(actor && actor.height > 0, "Missing hunter");
    await active.locator(".hunter-render[data-painted]").waitFor();
    await active.locator(".artwork-portrait").waitFor({ state: "hidden" });
    const rotation = page.getByRole("slider", { name: "Rotate hunter" });
    await rotation.press("ArrowRight");
    assert.equal(await rotation.getAttribute("aria-valuenow"), "15");
    await turn(page.getByRole("button", { name: /^edit /i }).first(), "sheet", "forward", "Hunter sheet");
    await active.locator(".hunter-render[data-painted]").waitFor();
    assert.ok(
      await page
        .locator('.hunter-controls button[aria-label="Back"]')
        .evaluate((back) => back === document.activeElement),
      "Back should receive focus when the sheet is unveiled",
    );
    assert.equal(await rotation.getAttribute("aria-valuenow"), "15");
    const chapter = page.locator(".artwork-chapter");
    const chapters = page.getByRole("navigation", { name: "Hunter sheet" });
    const tab = (name) => chapters.getByRole("button", { name, exact: true });
    for (const [name, direction] of [
      ["Armor", "forward"],
      ["Journal", "forward"],
      ["Hunter", "backward"],
    ]) {
      await tab(name).click();
      await expectTurn(direction, name, true);
      await chapter.waitFor({ state: "hidden" });
      assert.equal(await page.locator("[data-turned]").count(), 0);
      assert.equal(await tab(name).getAttribute("aria-pressed"), "true");
    }
    await tab("Talents").click();
    await expectTurn("forward", "Talents", true);
    await tab("Hunter").click();
    await expectTurn("backward", "Hunter", true);
    await chapter.waitFor({ state: "hidden" });
    assert.equal(await page.locator("[data-turned],.appsheet-workspace > [inert]").count(), 0);
    await turn(page.getByRole("button", { name: "Back", exact: true }), "chapel", "backward", "Choose a hunter");
    await active.locator(".hunter-render[data-painted]").waitFor();
    assert.equal(await rotation.getAttribute("aria-valuenow"), "15");
    await turn(page.getByRole("button", { name: /^open /i }).first(), "council", "forward", "Campaigns");
    await page.getByRole("region", { name: "Live campaigns" }).waitFor();
    // Compare before and after the first DOM update, ahead of the first
    // animation frame. A change of transform origin used to move the room
    // sideways as soon as Back was clicked.
    await world.evaluate((stage) => {
      const painting = stage.querySelector('[data-place="council"] .artwork-paint');
      const bounds = () => {
        const { x, y, width, height } = painting.getBoundingClientRect();
        return [x, y, width, height];
      };
      const before = bounds();
      const observer = new MutationObserver(() => {
        observer.disconnect();
        const after = bounds();
        window.returnTurn = {
          jump: Math.max(...before.map((value, index) => Math.abs(value - after[index]))),
          retained: !!document.querySelector('[data-ink="backward"][inert] .hunter-lobby'),
          ready: !!stage.querySelector('[data-place="chapel"] .hunter-render[data-painted]'),
        };
      });
      observer.observe(stage, { attributes: true, attributeFilter: ["data-direction"] });
    });
    await turn(page.getByRole("link", { name: "Back", exact: true }), "chapel", "backward", "Choose a hunter");
    const returning = await page.evaluate(() => window.returnTurn);
    assert.ok(returning.jump < 0.5, `Council jumped ${returning.jump}px on Back`);
    assert.ok(returning.retained, "Live games vanished before the fold");
    assert.ok(returning.ready, "Hunter was missing at the start of the return turn");
    assert.equal(await rotation.getAttribute("aria-valuenow"), "15");
    await page.getByRole("link", { name: "Back", exact: true }).click();
    await expectTurn("backward", "Main menu");
    await page.keyboard.press("Escape");
    await settled.waitFor();
    assert.equal(await page.locator("[data-ink]").count(), 0);
    assert.equal(await active.getAttribute("data-place"), "citadel");
    await turn(page.getByRole("link", { name: /as DM/i }), "council", "forward", "Campaigns");
    await expectLivingPaint();
    await turn(page.getByRole("link", { name: "Back", exact: true }), "citadel", "backward", "Main menu");
    // First access loads a code-split route. Library navigation changes
    // the text and framing while keeping the same painting.
    await turn(page.getByRole("link", { name: "Codex" }), "archive", "forward", "Codex");
    await turn(page.getByRole("link", { name: /Source library/ }), "archive", "forward", "Source library");
    await turn(page.getByRole("link", { name: "Back", exact: true }), "archive", "backward", "Codex");
    await page.getByRole("link", { name: "Back", exact: true }).click();
    await expectTurn("backward", "Main menu");
    await page.emulateMedia({ reducedMotion: "reduce" });
    await settled.waitFor();
    assert.equal(await page.locator("[data-ink], #root > [inert]").count(), 0);
    await page.getByRole("link", { name: "Codex" }).click();
    await page.locator('.artwork-world[data-room="archive"]').waitFor();
    assert.equal(await moving.count(), 0);
    await page.waitForFunction(() => document.querySelector(".artwork-light")?.width === 1);
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await expectLivingPaint();
    const search = page.locator("#codex-query");
    await search.fill("Strength");
    assert.equal(await moving.count(), 0);
    assert.deepEqual(await page.evaluate(() => window.turns), []);
    await page.close();
    console.log("Artwork, navigation and sheet turns passed at", width, height);
  }
  const fallback = await localPage({ viewport: { width: 390, height: 844 } });
  fallback.on("pageerror", (error) => errors.push(error.message));
  await fallback.addInitScript(() => {
    HTMLCanvasElement.prototype.getContext = () => null;
  });
  await fallback.goto(base + "/?preview=user.player");
  await fallback.getByRole("link", { name: /as hunter/i }).click();
  await fallback.locator('.artwork-world[data-room="chapel"]:not([data-moving])').waitFor();
  await fallback.locator(".artwork-panel[data-active] .artwork-portrait").waitFor({ timeout: 1000 });
  assert.equal(await fallback.locator(".artwork-portrait:visible").count(), 1);
  assert.equal(await fallback.getByRole("slider", { name: "Rotate hunter" }).count(), 0);
  await fallback
    .getByRole("button", { name: /^edit /i })
    .first()
    .click();
  await fallback.getByRole("navigation", { name: "Hunter sheet" }).getByRole("button", { name: "Armor", exact: true }).click();
  assert.equal(await fallback.locator("[data-ink],[data-turned]").count(), 0);
  await fallback.close();
  // Reproduce a standalone launch where WebKit temporarily reports a
  // viewport one status bar shorter than the physical portrait screen.
  for (const installed of [false, true]) {
    const phone = await localPage({
      viewport: { width: 402, height: 812 },
      screen: { width: 402, height: 874 },
      userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 27_0 like Mac OS X) AppleWebKit/605.1.15",
      isMobile: true,
      hasTouch: true,
    });
    await phone.addInitScript(
      (value) => Object.defineProperty(navigator, "standalone", { value }),
      installed,
    );
    await phone.goto(base + "/");
    await phone.locator(".title-screen").waitFor();
    const sizes = () =>
      phone
        .locator(".hunt-world, .title-screen")
        .evaluateAll((nodes) => nodes.map((node) => Math.round(node.getBoundingClientRect().height)));
    const expected = installed ? 874 : 812;
    assert.deepEqual(await sizes(), [expected, expected]);
    await phone.setViewportSize({ width: 874, height: 402 });
    assert.deepEqual(await sizes(), [402, 402]);
    await phone.close();
  }
  assert.deepEqual(errors, []);
} finally {
  await close();
}
