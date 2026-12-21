import assert from "node:assert/strict";

const button = (root, name) => root.getByRole("button", { name, exact: true });
// During a session the screen tile floats over the right of the Hunter's
// sheet. Tap a full-width row on its left, as a player would.
async function tap(target) {
  await target.evaluate(el => el.scrollIntoView({ block: "center" }));
  await target.click({ position: { x: 24, y: 20 } });
}

// The DM must see a change on the page they already have open. Reopening
// the sheet would hide a stale copy of the Hunter's inventory.
export async function checkSharedEquipment(dm, hunter, shot) {
  await button(dm, "Players").click();
  await button(dm, "View Silas Reed character sheet").click();
  const sheet = dm.getByRole("dialog", { name: "Character sheet" });
  await button(sheet.getByRole("navigation", { name: "Hunter sheet" }), "Pack").click();
  await button(sheet, "View inventory").click();
  const pack = sheet.locator(".pack-ledger");
  await pack.getByText("21.5", { exact: true }).waitFor();
  assert.equal(await button(sheet, "Edit gold pieces").count(), 0);
  await button(pack, "Rope: show details").click();
  const detail = sheet.locator(".item-detail");
  await detail.getByText("2 carried", { exact: true }).waitFor();
  assert.equal(await detail.getByText(/Bandolier slot/i).count(), 0);
  await checkEquipment(hunter, false, shot);
  await detail.getByText(/Bandolier slot 3/i).waitFor();
  assert.equal(await detail.getByRole("button", { name: /^(Place in|Unassign)/ }).count(), 0);
  await shot(dm, "rope-dm");
  await dm.keyboard.press("Escape");
  await detail.waitFor({ state: "detached" });
  await pack.getByText("21.35", { exact: true }).waitFor();
  await dm.keyboard.press("Escape");
  await pack.waitFor({ state: "detached" });
  await dm.keyboard.press("Escape");
  await button(dm, "Session screen").click();
  console.log("The DM’s open, read-only sheet followed the Hunter’s rope and gold changes.");
}

// Only the isolated --test run changes Silas. A page reload and a resumed
// session must read his actual assignments back from the emulator. The
// Hunter works on their own sheet, which stays on the page during a battle.
export async function checkEquipment(hunter, resumed, shot) {
  await tap(button(hunter, "Open equipment slots"));
  const sheet = hunter.locator(".character-sheet-page-stack");
  const rack = sheet.locator(".loadout");
  const main = rack.locator('[data-slot="main"]');
  const scarf = rack.locator('[data-slot="Scarf"]');
  const pocket = rack.locator(resumed ? '[data-slot="storage:bandolier:3"]' : '[data-slot="storage:bandolier:2"]');
  const picker = hunter.locator(".loadout-standalone");
  await main.waitFor();
  if (!resumed) {
    await main.click();
    await picker.locator(".loadout-item").filter({ hasText: "Reinforced Hunter Leather Coat" }).click();
    await button(picker, "Replace").waitFor();
    await shot(hunter, "gear-compare");
    await hunter.keyboard.press("Escape");
    await picker.waitFor({ state: "detached" });
    await scarf.click();
    await button(picker, "Create unique item").click();
    await hunter.getByPlaceholder("Item name").fill("Ferryman’s scarf");
    await hunter.getByLabel("Weight (lb)").fill("1");
    await button(hunter, "Create & equip").click();
    await picker.getByRole("heading", { name: "Ferryman’s scarf" }).waitFor();
    await hunter.keyboard.press("Escape");
    await picker.waitFor({ state: "detached" });
    await pocket.click();
    await picker.getByRole("searchbox").fill("Rope");
    // The shop added a second rope. Use the newer copy and keep the first loose.
    await picker.locator(".loadout-item").filter({ hasText: /^Rope 2/ }).click();
    await button(picker, "Equip").click();
    await picker.waitFor({ state: "detached" });
  }
  assert.equal(await main.locator("b").innerText(), "Hunter Leather Coat", "Previewing changed the saved coat");
  await scarf.getByText("Ferryman’s scarf", { exact: true }).waitFor();
  await pocket.locator("b").waitFor();
  assert.equal(await pocket.locator("b").innerText(), "Rope 2", "The second copy must stay in its compartment");
  if (resumed) await shot(hunter, "gear-resumed");
  await hunter.keyboard.press("Escape");
  await rack.waitFor({ state: "detached" });
  await tap(button(hunter, "Inventory"));
  const pack = sheet.locator(".pack-ledger");
  assert.equal(await pack.getByLabel("gold pieces", { exact: true }).innerText(), resumed ? "21.35" : "21.5");
  await button(pack, "Rope: show details").click();
  const detail = hunter.getByRole("region", { name: "Carrying slots" });
  await detail.getByRole("button", { name: /Copy 1.*Unassigned/ }).waitFor();
  if (!resumed) {
    await detail.getByRole("button", { name: /Copy 2.*Bandolier slot 2/ }).click();
    await button(detail, "Place in Bandolier slot 3").click();
  }
  await detail.getByRole("button", { name: /Copy 2.*Bandolier slot 3/ }).waitFor();
  if (!resumed) await shot(hunter, "pack-placement");
  await hunter.keyboard.press("Escape");
  await detail.waitFor({ state: "detached" });
  if (!resumed) {
    await button(pack, "Edit gold pieces").click();
    const purse = hunter.getByRole("dialog", { name: "Gold pieces" });
    await button(purse, "Spend").click();
    await purse.getByLabel("Amount", { exact: true }).fill("0,15");
    await button(purse, "Save").click();
    await pack.getByText("21.35", { exact: true }).waitFor();
  }
  await hunter.keyboard.press("Escape");
  await pack.waitFor({ state: "detached" });
  await sheet.waitFor({ state: "detached" });
  if (resumed) console.log("Equipment preview, custom garment and individual storage slot survived reload and resume.");
}
