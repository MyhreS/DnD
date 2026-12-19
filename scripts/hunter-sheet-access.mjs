import assert from "node:assert/strict";
import { verifyReadOnlyHunter } from "./hunter-sheet-flows.mjs";

const button = (scope, name) => scope.getByRole("button", { name, exact: true });

// One seat edits the sheet. The other inspects it from the campaign roster.
export async function checkHunterSheetAccess(owner, newContext, base) {
  const book = owner.getByTestId("character-sheet");
  const menu = book.getByRole("navigation", { name: "Hunter sheet" });
  assert.equal(await book.getByText("View only", { exact: true }).count(), 0);
  for (const [chapter, label] of [["Armor", "Manage armor"], ["Pack", "Manage inventory"]]) {
    await button(menu, chapter).click();
    await button(book, label).waitFor();
  }

  // A session shortcut opens directly on a detail page, with no book trigger.
  await owner.goto(base + "/play/hunter/games?preview=user.player&session=preview-game");
  const battle = owner.getByRole("region", { name: "Your battle" });
  await button(battle, "Inventory").click();
  const pack = owner.locator('.character-sheet-page-stack[data-panel="inventory"]');
  await button(pack, "Back").and(owner.locator(":focus")).waitFor();
  await owner.keyboard.press("Escape");
  await button(book, "Back").and(owner.locator(":focus")).waitFor();
  await owner.keyboard.press("Escape");
  await book.waitFor({ state: "detached" });
  await battle.waitFor();

  // The sample table reads the same local Hunter as its sheet, even after
  // the shortcut closes and the roster has to supply a fresh card.
  await owner.setViewportSize({ width: 390, height: 844 });
  await button(battle, "Equipment").click();
  const scarf = owner.locator('[data-slot="Scarf"]');
  await scarf.click();
  await owner.locator(".loadout-item").filter({ hasText: /^Small Scarf/ }).click();
  await button(owner.locator(".loadout-standalone"), "Equip").click();
  await owner.locator(".loadout-standalone").waitFor({ state: "detached" });
  await scarf.getByText("Small Scarf", { exact: true }).waitFor();
  await owner.keyboard.press("Escape");
  await button(book, "Back").and(owner.locator(":focus")).waitFor();
  await owner.keyboard.press("Escape");
  await book.waitFor({ state: "detached" });
  await button(battle, "Equipment").click();
  await scarf.getByText("Small Scarf", { exact: true }).waitFor();
  await owner.keyboard.press("Escape");
  await button(book, "Back").and(owner.locator(":focus")).waitFor();
  await owner.keyboard.press("Escape");
  await book.waitFor({ state: "detached" });

  const context = await newContext({ viewport: { width: 980, height: 600 } });
  try {
    const dm = await context.newPage();
    const errors = [];
    dm.on("pageerror", (error) => errors.push(error.message));
    await dm.goto(base + "/play/dm?preview=admin.dm&world=preview-world&session=preview-game");
    await dm.getByRole("button", { name: "Players", exact: true }).click();
    await button(dm, "View Eileen the Crow character sheet").click();
    const sheet = dm.getByRole("dialog", { name: "Character sheet" });
    const chapters = sheet.getByRole("navigation", { name: "Hunter sheet" });
    const marker = sheet.getByText("View only", { exact: true });
    await marker.waitFor();
    for (const [chapter, label, width, height] of [
      ["Armor", "View armor", 980, 600], ["Pack", "View inventory", 320, 568],
    ]) {
      await dm.setViewportSize({ width, height });
      await button(chapters, chapter).click();
      const box = await marker.boundingBox();
      assert.ok(box && box.x >= 0 && box.x + box.width <= width + 1);
      const overlap = await chapters.getByRole("button").evaluateAll((buttons, rect) => buttons.some(el => {
        const b = el.getBoundingClientRect();
        return b.right > rect.x && b.left < rect.x + rect.width && b.top < rect.y + rect.height && b.bottom > rect.y;
      }), box);
      assert.equal(overlap, false, "The read-only label must clear the chapter navigation");
      await button(sheet, label).click();
      const detail = sheet.locator(".character-sheet-page-stack");
      await detail.waitFor();
      // The inventory search filters displayed items without editing the hunter.
      const fields = detail.locator(':is(input, select, textarea):enabled:not([readonly], input[type="search"][aria-label="Search inventory"]):visible');
      assert.equal(await fields.count(), 0, "The DM must not be able to edit a player's equipment");
      await dm.keyboard.press("Escape");
      await detail.waitFor({ state: "hidden" });
    }
    await verifyReadOnlyHunter(dm);
    await dm.keyboard.press("Escape");
    await dm.getByRole("region", { name: "Players", exact: true }).waitFor();
    assert.deepEqual(errors, []);
  } finally {
    await context.close();
  }
}
