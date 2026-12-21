// Run with node scripts/e2e-hunter-folio.mjs [--webkit]. No player accounts.
import assert from "node:assert/strict";
import { chromium, webkit } from "playwright";
import { previewFixture } from "./preview-fixture.mjs";
import { verifyLoadout } from "./hunter-gear-flows.mjs";
import { verifyPack } from "./hunter-inventory-flows.mjs";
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
      ".character-sheet-modal, .sheet-side, .sheet-spread, .game-page, .ledger-vital, .ledger-number, .ledger-progress, .hunter-lobby, .character-sheet-page-content"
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
    return result;
  });
  assert.deepEqual(issues, [], label + " — " + JSON.stringify(issues));
}

async function resize(page, width, height) {
  await page.setViewportSize({ width, height });
  // appHeight updates on the next animation frame after a resize.
  await page.waitForFunction(() => parseFloat(document.documentElement.style.getPropertyValue("--app-height")) === innerHeight);
}

async function checkChapters(page) {
  const book = page.getByTestId("character-sheet");
  const menu = book.getByRole("navigation", { name: "Hunter sheet" });
  for (const [width, height] of sizes) {
    await resize(page, width, height);
    for (const name of chapters) {
      const tab = button(menu, name);
      await tab.click();
      assert.equal(await tab.getAttribute("aria-pressed"), "true");
      // The Journal is a single leaf, the personal journal (#642); every other chapter is a spread.
      assert.equal(await book.locator(".sheet-side:visible").count(), name === "Journal" ? 1 : 2, name);
      await fits(page, `${width} × ${height}, ${name}`);
    }
  }
  await resize(page, 1280, 720);
  await button(menu, "Hunter").click();
}

try {
  const context = await newContext({ viewport: { width: 1280, height: 720 } });
  await context.addInitScript(() => localStorage.setItem("cs-theme", "light"));
  const page = await context.newPage();
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto(BASE + "/play/hunter?preview=user.player");
  const book = page.getByTestId("character-sheet");
  await button(page, "Edit Eileen the Crow").click();
  await book.waitFor();
  await verifyDeleteCancel(page);
  await page.evaluate(() => document.fonts.ready);
  assert.equal(await page.locator("html").getAttribute("data-theme"), "dark");
  assert.equal(await book.locator(".ledger-vital").first().evaluate((el) => getComputedStyle(el).backgroundColor),
    "rgba(0, 0, 0, 0)", "A general button fill covered the vitals");
  await checkChapters(page);
  const detail = page.locator(".character-sheet-page-stack");
  const back = async () => {
    await button(detail, "Back").first().click();
    await detail.waitFor({ state: "hidden" });
  };
  await button(book, "Open equipment slots").click();
  await verifyLoadout(page, sizes, resize, fits);
  await back();
  await button(book, "Inventory").click();
  await verifyPack(page, sizes, resize);
  await fits(page, "Inventory");
  await back();
  // A vital edit saves in place without moving the sheet.
  const meter = book.locator('[data-vital="health"]');
  const location = await meter.boundingBox();
  await meter.click();
  await button(detail, "Decrease Hit points").click();
  await back();
  const status = book.locator(".hunter-controls [role=status]");
  await status.getByText("Saved", { exact: true }).waitFor();
  await book.locator(".hunter-controls [role=status]:empty").waitFor({ state: "attached" });
  assert.deepEqual(await meter.boundingBox(), location, "Save status shifted the entire hunter");
  assert.match(await meter.innerText(), /21\s*\/\s*31/);
  await button(book, "Back").click();
  // The campaign lobby only picks a campaign: the sheet must not cover it.
  await button(page, "Open Eileen the Crow").click();
  await page.getByRole("region", { name: "Live campaigns" }).waitFor();
  assert.equal(await page.getByRole("region", { name: "Selected hunter" }).count(), 0, "The hunter sheet covered the lobby");
  await page.getByLabel("Campaign code").click();
  await page.getByRole("link", { name: "Back" }).click();
  await button(page, "Edit Eileen the Crow").click();
  await meter.waitFor();
  assert.match(await meter.innerText(), /21\s*\/\s*31/, "The sheet lost the edit");
  await verifyHunterDetails(page);
  await checkHunterSheetAccess(page, newContext, BASE);
  await context.close();
  assert.deepEqual(errors, []);
  console.log(`${engine.name()}: ${sizes.length} sizes, seven chapters, editing, the lobby, keyboard navigation and read-only inspection passed.`);
} finally {
  await close();
}
