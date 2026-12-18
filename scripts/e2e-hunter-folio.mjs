// Run with node scripts/e2e-hunter-folio.mjs [--webkit]. No player accounts.
import assert from "node:assert/strict";
import { chromium, webkit } from "playwright";
import { previewFixture } from "./preview-fixture.mjs";
import { checkHunterSheetAccess } from "./hunter-sheet-access.mjs";
import { verifyDeleteCancel, verifyHunterDetails } from "./hunter-sheet-flows.mjs";

const engine = process.argv.includes("--webkit") ? webkit : chromium;
const { BASE, newContext, close } = await previewFixture(engine === chromium ? 5239 : 5240, engine);
const errors = [];
const sizes = [[980, 540], [1024, 600], [1280, 720], [1440, 900], [1920, 1080], [320, 568], [390, 844], [844, 390]];
const chapters = ["Hunter", "Skills", "Talents", "Armor", "Pack", "Journal", "Origin"];
const button = (root, name) => root.getByRole("button", { name, exact: true });

async function fits(page, label) {
  const issues = await page.evaluate(() => {
    const result = [];
    const desktop = innerWidth >= 980;
    const doc = document.documentElement;
    if (doc.scrollWidth > innerWidth + 1 || (desktop && doc.scrollHeight > innerHeight + 1)) result.push("document");
    for (const el of document.querySelectorAll(
      ".character-sheet-modal, .sheet-side, .live-hunter, .sheet-spread, .game-page, .ledger-vital, .ledger-number, .ledger-progress, .hunter-lobby, .character-sheet-page-content"
    )) {
      if (el.clientWidth === 0) continue;
      const dx = el.scrollWidth - el.clientWidth;
      const dy = el.scrollHeight - el.clientHeight;
      if (dx > 2 || (desktop && dy > 2)) result.push([el.className, dx, dy]);
    }
    const name = document.querySelector(".hunter-stage input.appsheet-character-name");
    if (name && desktop && name.scrollWidth > name.clientWidth + 1) result.push("truncated sample hunter name");
    const hint = document.querySelector(".hunter-stage .turn-hunter span")?.getBoundingClientRect();
    const crest = document.querySelector(".hunter-stage .hunter-crest")?.getBoundingClientRect();
    if (hint?.width && crest && hint.bottom > crest.top + 1) result.push("rotation hint overlaps title");
    const back = document.querySelector('.hunter-controls button[aria-label="Back"]');
    if (back && !back.closest(".character-sheet-modal")?.scrollTop) {
      const corner = back.getBoundingClientRect();
      for (const action of document.querySelectorAll(".hunter-stage .hunter-actions button")) {
        const rect = action.getBoundingClientRect();
        if (rect.width && rect.x < corner.right && rect.right > corner.x && rect.y < corner.bottom && rect.bottom > corner.y) {
          result.push(["figure action overlaps Back", action.ariaLabel]);
        }
      }
    }
    const left = document.querySelector(".live-hunter")?.getBoundingClientRect();
    const right = document.querySelector(".hunter-lobby")?.getBoundingClientRect();
    if (left && right && (desktop ? left.right > right.left : left.top < right.bottom - 1)) result.push("overlapping columns");
    return result;
  });
  assert.deepEqual(issues, [], label + " — " + JSON.stringify(issues));
}

async function resize(page, width, height) {
  await page.setViewportSize({ width, height });
  // appHeight updates on the next animation frame after a resize.
  await page.waitForFunction(() => parseFloat(document.documentElement.style.getPropertyValue("--app-height")) === innerHeight);
}

async function checkSlots(page, selector, count) {
  for (const [width, height] of sizes) {
    await resize(page, width, height);
    const rects = await page.locator(selector).evaluateAll((slots) => slots.map((slot) => slot.getBoundingClientRect().toJSON()));
    assert.equal(rects.length, count);
    const portrait = await page.locator(".character-sheet-equipment .character-sheet-figure:visible").boundingBox();
    assert.ok(portrait && portrait.x >= 0 && portrait.x + portrait.width <= width,
      `Equipment portrait outside ${width} × ${height}`);
    if (width <= 700) {
      assert.ok(portrait.width / portrait.height >= 0.58 && portrait.width <= portrait.height,
        "Phone portrait cuts into the class silhouette");
      assert.ok(rects.every((slot) => slot.left >= portrait.x + portrait.width - 1), "Gear covers the hunter");
    }
    for (const [index, current] of rects.entries()) {
      assert.ok(current.width > 0 && current.height > 0 && current.left >= 0 && current.right <= width,
        `${selector} ${index} outside ${width} × ${height}`);
      for (const other of rects.slice(index + 1)) {
        const x = Math.min(current.right, other.right) - Math.max(current.left, other.left);
        const y = Math.min(current.bottom, other.bottom) - Math.max(current.top, other.top);
        assert.ok(x < 1 || y < 1, `${selector} overlaps at ${width} × ${height}`);
      }
    }
    await fits(page, `${selector} at ${width} × ${height}`);
  }
  await resize(page, 1280, 720);
}

async function checkChapters(page, compact) {
  const book = page.getByTestId("character-sheet");
  const menu = book.getByRole("navigation", { name: "Hunter sheet" });
  const sides = book.getByRole("group", { name: "Page sections" });
  for (const [width, height] of sizes) {
    await resize(page, width, height);
    for (const name of chapters) {
      const tab = button(menu, name);
      await tab.click();
      assert.equal(await tab.getAttribute("aria-pressed"), "true");
      if (compact) {
        for (const side of await sides.getByRole("button").all()) {
          await side.click();
          assert.equal(await book.locator(".sheet-side:visible").count(), 1);
          await fits(page, `${width} × ${height}, compact ${name} / ${await side.innerText()}`);
        }
      } else {
        assert.equal(await book.locator(".sheet-side:visible").count(), 2);
        await fits(page, `${width} × ${height}, ${name}`);
      }
    }
  }
  await resize(page, 1280, 720);
  await button(menu, "Hunter").click();
  if (compact) await button(sides, "Vitals").click();
}

try {
  const context = await newContext({ viewport: { width: 1280, height: 720 } });
  await context.addInitScript(() => localStorage.setItem("cs-theme", "light"));
  const page = await context.newPage();
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto(BASE + "/play/hunter?preview=user.player");
  const book = page.getByTestId("character-sheet");
  await verifyDeleteCancel(page);
  await button(page, "Edit Eileen the Crow").click();
  await book.waitFor();
  await page.evaluate(() => document.fonts.ready);
  assert.equal(await page.locator("html").getAttribute("data-theme"), "dark");
  assert.equal(await book.locator(".ledger-vital").first().evaluate((el) => getComputedStyle(el).backgroundColor),
    "rgba(0, 0, 0, 0)", "A general button fill covered the vitals");
  await checkChapters(page, false);
  const detail = page.locator(".character-sheet-page-stack");
  const back = async () => {
    await button(detail, "Back").first().click();
    await detail.waitFor({ state: "hidden" });
  };
  await button(book, "Open equipment slots").click();
  const figure = detail.locator(".character-sheet-paper-doll .character-sheet-figure");
  await figure.evaluate((img) => img.decode());
  assert.match(await figure.getAttribute("src"), /wayfinder\.webp$/);
  await checkSlots(page, ".character-sheet-equip-slot", 6);
  await detail.getByRole("tab", { name: "Armor", exact: true }).press("ArrowRight");
  await detail.getByRole("heading", { name: "Add-on armor" }).waitFor();
  await detail.getByRole("tab", { name: "Carrying" }).click();
  await detail.locator(".character-sheet-carry-stage").waitFor();
  await checkSlots(page, ".character-sheet-carry-point", 5);
  await back();
  await button(book, "Inventory").click();
  const gold = detail.locator(".inventory-gold-card");
  const before = await gold.boundingBox();
  await detail.getByTestId("appsheet-inventory").evaluate((list) => {
    list.scrollTop = list.scrollHeight;
    if (list.scrollTop < 1) throw new Error("Inventory cannot scroll");
  });
  assert.deepEqual(await gold.boundingBox(), before, "Inventory pushed gold out of view");
  await fits(page, "Inventory");
  await back();
  await button(book, "Back").click();
  await button(page, "Open Eileen the Crow").click();
  await page.getByRole("region", { name: "Selected hunter" }).waitFor();
  await page.getByRole("region", { name: "Live campaigns" }).waitFor();
  await checkChapters(page, true);
  const meter = book.locator('[data-vital="health"]');
  const location = await meter.boundingBox();
  await meter.click();
  await button(detail, "Decrease Hit points").click();
  await back();
  await page.locator(".hunter-save").getByText("Saved", { exact: true }).waitFor();
  await page.locator(".hunter-save:empty").waitFor({ state: "attached" });
  assert.deepEqual(await meter.boundingBox(), location, "Save status shifted the entire hunter");
  assert.match(await meter.innerText(), /21\s*\/\s*31/);
  await page.getByRole("link", { name: "Back" }).click();
  await button(page, "Edit Eileen the Crow").click();
  await meter.waitFor();
  assert.match(await meter.innerText(), /21\s*\/\s*31/, "The full sheet lost the compact edit");
  await verifyHunterDetails(page);
  await checkHunterSheetAccess(page, newContext, BASE);
  await context.close();
  assert.deepEqual(errors, []);
  console.log(`${engine.name()}: ${sizes.length} sizes, seven chapters, both layouts, editing, keyboard navigation and read-only inspection passed.`);
} finally {
  await close();
}
