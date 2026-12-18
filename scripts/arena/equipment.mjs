import assert from "node:assert/strict";

const button = (root, name) => root.getByRole("button", { name, exact: true });

// Only the isolated --test run changes Silas. A page reload and a resumed
// session must read his actual assignments back from the emulator.
export async function checkEquipment(hunter, resumed, shot) {
  const own = hunter.getByRole("region", { name: "Your battle" });
  await button(own, "Equipment").click();
  const sheet = hunter.getByRole("dialog", { name: "Character sheet" });
  const rack = sheet.locator(".loadout");
  const main = rack.locator('[data-slot="main"]');
  const scarf = rack.locator('[data-slot="Scarf"]');
  const pocket = rack.locator(resumed ? '[data-slot="storage:bandolier:3"]' : '[data-slot="storage:bandolier:2"]');
  const picker = sheet.locator(".loadout-standalone");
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
    await sheet.getByPlaceholder("Item name").fill("Ferryman’s scarf");
    await sheet.getByLabel("Weight (lb)").fill("1");
    await button(sheet, "Create & equip").click();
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
  await hunter.keyboard.press("Escape");
  await sheet.waitFor({ state: "detached" });
  await button(own, "Inventory").click();
  const pack = sheet.locator(".pack-ledger");
  assert.equal(await pack.getByLabel("gold pieces", { exact: true }).innerText(), "21.5", "The pack must retain the shop balance");
  await button(pack, "Rope: show details").click();
  const detail = sheet.getByRole("region", { name: "Carrying slots" });
  await detail.getByRole("button", { name: /Copy 1.*Unassigned/ }).waitFor();
  if (!resumed) {
    await detail.getByRole("button", { name: /Copy 2.*Bandolier slot 2/ }).click();
    await button(detail, "Place in Bandolier slot 3").click();
  }
  await detail.getByRole("button", { name: /Copy 2.*Bandolier slot 3/ }).waitFor();
  if (!resumed) await shot(hunter, "pack-placement");
  await hunter.keyboard.press("Escape");
  await detail.waitFor({ state: "detached" });
  await hunter.keyboard.press("Escape");
  await pack.waitFor({ state: "detached" });
  await hunter.keyboard.press("Escape");
  await sheet.waitFor({ state: "detached" });
  if (resumed) console.log("Equipment preview, custom garment and individual storage slot survived reload and resume.");
}
