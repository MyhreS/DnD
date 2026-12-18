import assert from "node:assert/strict";

const button = (scope, name) => scope.getByRole("button", { name, exact: true });

async function verifyAmounts(page, pack) {
  const edit = button(pack, "Edit gold pieces");
  const dialog = page.getByRole("dialog", { name: "Gold pieces", exact: true });
  const input = dialog.getByRole("textbox", { name: "Amount" });
  const amount = pack.getByLabel("gold pieces", { exact: true });
  const start = await amount.innerText();
  await edit.click();
  await button(dialog, "Spend").click();
  await input.fill("12.356");
  assert.ok(await button(dialog, "Save").isDisabled());
  await input.fill("10000");
  assert.ok(await button(dialog, "Save").isDisabled(), "Spending would leave negative gold");
  await page.keyboard.press("Escape");
  await edit.and(page.locator(":focus")).waitFor();
  assert.equal(await amount.innerText(), start);
  await edit.click();
  await button(dialog, "Add").click();
  await input.fill(String(9999 - Number(start)));
  await input.press("Enter");
  await dialog.waitFor({ state: "detached" });
  assert.equal(await amount.innerText(), "9999");
  const h = await amount.evaluate(el => [el.clientHeight, parseFloat(getComputedStyle(el).lineHeight)]);
  assert.ok(h[0] <= h[1] + 2, "Four-digit balances must fit on one line");
  await edit.click();
  await input.fill(start);
  await button(dialog, "Save").click();
  assert.equal(await amount.innerText(), start);
  await edit.click();
  await button(dialog, "Spend").click();
  await input.fill("3,50");
  await input.press("Enter");
  assert.equal(await amount.innerText(), "21.5");
  await edit.click();
  await button(dialog, "Add").click();
  await input.fill("3.5");
  await button(dialog, "Save").click();
  assert.equal(await amount.innerText(), start);
  await button(pack, "Edit Dagger quantity").click();
  const items = page.getByRole("dialog", { name: "Dagger quantity", exact: true });
  await items.getByRole("textbox").fill("1.5");
  await items.getByText("Use a whole number", { exact: true }).waitFor();
  assert.ok(await button(items, "Save").isDisabled());
  await items.getByRole("textbox").fill("0");
  await button(items, "Remove all").waitFor();
  await button(items, "Cancel").click();
  assert.equal(await pack.getByLabel("Dagger quantity", { exact: true }).innerText(), "2");
}

// Keep navigation, weight and gold in reach even when an inventory is very long.
export async function verifyPack(page, sizes, resize) {
  const panel = page.locator(".character-sheet-page-layer.is-active");
  const pack = panel.locator(".pack-ledger");
  await pack.getByRole("meter", { name: "Carrying capacity" }).waitFor({ state: "attached" });
  for (const [width, height] of [...sizes, [568, 320], [768, 1024]]) {
    await resize(page, width, height);
    const issues = await pack.evaluate(async root => {
      await document.fonts.ready;
      await Promise.all(root.closest(".character-sheet-page-shell").getAnimations().map(animation => animation.finished));
      const issues = [];
      const nodes = root.querySelectorAll(".pack-locations, .pack-tools, .pack-load, .inventory-groups, .inventory-gold-card, .inventory-line, .inventory-open");
      for (const el of nodes) {
        const rect = el.getBoundingClientRect();
        if (el.scrollWidth > el.clientWidth + 2) issues.push([el.className, "wide"]);
        if (el.matches(".inventory-line, .inventory-open")) continue;
        if (rect.top < -1 || rect.bottom > innerHeight + 1) issues.push([el.className, "outside screen"]);
        if (el.matches(".inventory-groups") && rect.height < 72) issues.push(["list", rect.height]);
      }
      const list = root.querySelector(".inventory-groups");
      const gold = root.querySelector(".inventory-gold-card");
      const before = gold.getBoundingClientRect().top;
      list.scrollTop = list.scrollHeight;
      if (list.scrollTop < 1) issues.push(["list", "cannot scroll"]);
      if (gold.getBoundingClientRect().top !== before) issues.push(["gold", "moved"]);
      list.scrollTop = 0;
      return issues;
    });
    assert.deepEqual(issues, [], "Inventory at " + width);
  }

  await resize(page, 320, 568);
  assert.equal(await pack.getByRole("region", { name: "Weapons" }).locator("h3 small").innerText(), "5");
  await verifyAmounts(page, pack);
  await resize(page, 390, 844);
  await button(pack, "Unassigned").click();
  await button(pack, "Tool Belt: show details").click();
  await panel.locator(".item-wear").click();
  await panel.locator(".loadout-inspect").getByRole("heading", { name: "Tool Belt", exact: true }).waitFor();
  await page.keyboard.press("Escape");
  await panel.locator(".item-wear").waitFor();
  await page.keyboard.press("Escape");
  await button(pack, "Tool Belt: show details").click();
  await panel.locator(".item-wear").click();
  await button(panel, "Equip").click();
  await button(pack, "Worn").click();
  await button(pack, "Tool Belt: show details").click();
  await panel.locator(".item-wear").click();
  await button(panel, "Unequip").click();
  await button(pack, "Unassigned").click();
  await button(pack, "Tool Belt: show details").waitFor();
  await resize(page, 1280, 720);
}
