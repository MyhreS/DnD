import assert from "node:assert/strict";

const button = (root, name) => root.getByRole("button", { name, exact: true });
const layer = page => page.locator(".character-sheet-page-layer.is-active");
const main = page => page.locator('[data-slot="main"]');

export async function verifyLoadout(page, sizes, resize, fits) {
  const rack = page.locator(".loadout");
  const worn = rack.getByRole("region", { name: "Worn", exact: true });
  const panel = layer(page);
  const coat = "Hunter Leather Coat";
  const vest = "Reinforced Hunter Leather Vest";
  await main(page).waitFor();
  assert.match(await main(page).textContent(), /Hunter Leather Coat/);
  assert.equal(await worn.locator("button").count(), 6);
  assert.equal(await rack.locator('[data-slot^="storage:bandolier:"]').count(), 4);
  for (const [width, height] of sizes) {
    await resize(page, width, height);
    const small = width < 980;
    await page.locator(`.loadout[data-overview="${small}"]`).waitFor();
    const slots = await rack.locator("[data-slot]").evaluateAll(elements =>
      elements.map(el => el.getBoundingClientRect().toJSON()));
    for (const [index, slot] of slots.entries()) {
      assert.ok(slot.width > 0 && slot.height >= 44 && slot.left >= 0 && slot.right <= width, "Slot does not fit " + width);
      for (const other of slots.slice(index + 1)) {
        const dx = Math.min(slot.right, other.right) - Math.max(slot.left, other.left);
        const dy = Math.min(slot.bottom, other.bottom) - Math.max(slot.top, other.top);
        assert.ok(dx < 1 || dy < 1, "Overlapping equipment slots at " + width);
      }
    }
    await main(page).click();
    await panel.locator(".loadout-item").filter({ hasText: vest }).click();
    await panel.getByRole("heading", { name: vest, exact: true }).waitFor();
    assert.ok((await main(page).textContent()).includes(coat), "A preview equipped the vest");
    const stats = panel.locator(".loadout-stats");
    const weight = stats.locator("dl div").filter({ hasText: "Weight" });
    const [before, after] = await weight.locator("dd").allTextContents();
    assert.notEqual(before, after, "No comparison for a heavier piece");
    const action = button(panel, "Replace");
    const box = await action.boundingBox();
    assert.ok(box && box.y >= 0 && box.y + box.height <= height + 1 && box.x + box.width <= width + 1,
      "Equip action is out of reach at " + width);
    const create = await panel.locator(".loadout-create").boundingBox();
    const inspector = await panel.locator(".loadout-inspect").boundingBox();
    assert.ok(create && inspector && create.y + create.height <= height + 1, "Create button outside the screen at " + width);
    assert.ok(create.y + create.height <= inspector.y + 1 || create.x + create.width <= inspector.x + 1,
      "Create overlaps the preview at " + width);
    const overflow = await panel.locator(".loadout, .loadout-standalone, .loadout-options, .loadout-description, .loadout-actions, .loadout-slots")
      .evaluateAll(elements => elements.filter(el => el.scrollWidth > el.clientWidth + 2).map(el => el.className));
    assert.deepEqual(overflow, [], "Horizontal overflow at " + width);
    await fits(page, "Equipment at " + width);
    if (small) {
      await page.keyboard.press("Escape");
      await page.locator(".loadout-standalone").waitFor({ state: "detached" });
    }
  }
  await resize(page, 1280, 720);
  await page.locator('.loadout[data-overview="false"]').waitFor();
  await panel.locator(".loadout-item").filter({ hasText: vest }).click();
  const stats = panel.locator(".loadout-stats");
  const expected = await stats.locator("dl div:not(.loadout-head) dd:last-child").allTextContents();
  await button(panel, "Replace").click();
  await main(page).getByText(vest, { exact: true }).waitFor();
  assert.deepEqual(await stats.locator("dd").allTextContents(), expected, "Preview diverged from the saved values");
  await panel.locator(".loadout-item").filter({ hasText: /^Hunter Leather Coat/ }).click();
  await button(panel, "Replace").click();
  await main(page).getByText(coat, { exact: true }).waitFor();

  await rack.locator('[data-slot="addon-0"]').click();
  await button(panel, "Remove studs").click();
  await button(panel, "Add studs · +5 lb").click();
  await button(panel, "Remove studs").waitFor();
  await rack.locator('[data-slot="storage:bandolier:1"]').click();
  await panel.getByRole("searchbox").fill("dagger");
  await panel.locator(".loadout-item").filter({ hasText: "Dagger" }).first().click();
  await button(panel, "Equip").click();
  await rack.locator('[data-slot="storage:bandolier:1"]').getByText(/Dagger/).waitFor();
  await button(panel, "Unequip").click();
  assert.doesNotMatch(await rack.locator('[data-slot="storage:bandolier:1"]').textContent(), /Dagger/);
  await button(panel, "Armor rules").click();
  await panel.getByRole("heading", { name: "Armor rules", exact: true }).waitFor();
  await page.keyboard.press("Escape");
  await page.locator('[data-page-id="armor-rules"]').waitFor({ state: "detached" });
}
