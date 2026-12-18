import assert from "node:assert/strict";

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

  const context = await newContext({ viewport: { width: 980, height: 600 } });
  try {
    const dm = await context.newPage();
    await dm.goto(base + "/play/dm?preview=admin.dm&world=preview-world&session=preview-game");
    await dm.getByRole("button", { name: /^Campaign players/ }).click();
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
      const fields = detail.locator(":is(input, select, textarea):enabled:not([readonly]):visible");
      assert.equal(await fields.count(), 0, "The DM must not be able to edit a player's equipment");
      await dm.keyboard.press("Escape");
      await detail.waitFor({ state: "hidden" });
    }
    await dm.keyboard.press("Escape");
    await dm.getByRole("dialog", { name: "Players" }).waitFor();
  } finally {
    await context.close();
  }
}
