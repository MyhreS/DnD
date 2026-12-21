import assert from "node:assert/strict";

const button = (root, name) => root.getByRole("button", { name, exact: true });
const active = (page) => page.locator(".character-sheet-page-layer.is-active");

async function focused(locator) {
  await locator.and(locator.page().locator(":focus")).waitFor();
}

/** Delete lives at the foot of the editor's "Hunter & build" page and asks for the name. */
export async function verifyDeleteCancel(page) {
  const book = page.getByTestId("character-sheet");
  await button(book, "Hunter & build").click();
  const detail = page.locator(".character-sheet-page-stack");
  const trigger = button(detail.locator(".character-sheet-delete-hunter"), "Delete hunter");
  await trigger.press("Enter");
  const dialog = page.getByRole("dialog", { name: "Delete Eileen the Crow?" });
  const confirmation = dialog.getByRole("textbox");
  await confirmation.waitFor();
  await focused(confirmation);
  assert.ok(await button(dialog, "Delete hunter").isDisabled());
  const overlay = await page.locator(".character-delete-backdrop").boundingBox();
  assert.equal(overlay.width, page.viewportSize().width);
  await page.keyboard.press("Escape");
  await dialog.waitFor({ state: "detached" });
  await focused(trigger);
  await button(detail, "Back").first().click();
  await detail.waitFor({ state: "hidden" });
}

async function verifyTraining(page, book) {
  const panel = active(page);
  await button(book.getByRole("navigation"), "Skills").click();
  const skill = book.locator(".ledger-skills").getByRole("button", { name: /Stealth/ });
  await skill.click();
  const selected = panel.locator("[data-entry] .skill-row");
  await focused(selected);
  await selected.press("Enter");
  const close = button(page.locator(".sheet-explain"), "Close");
  await close.waitFor();
  await page.keyboard.press("Escape");
  await close.waitFor({ state: "detached" });
  await focused(selected);
  await button(panel, "Trained").click();
  await panel.getByRole("searchbox").fill("stealth");
  assert.equal(await panel.locator(".skill-row").count(), 1);
  await button(panel, "Back").click();
  await focused(skill);
  await book.locator(".ledger-stats").getByRole("button", { name: /Dexterity/ }).click();
  const score = panel.locator("[data-entry] .sheet-explain-value").first();
  await focused(score);
  assert.equal(await score.innerText(), "15");
  await page.keyboard.press("Escape");
  await button(book.getByRole("navigation"), "Journal").click();
  await book.getByTestId("appsheet-notes").waitFor();
  // Session notes live in the campaign's session panel, not the Journal.
  assert.equal(await book.getByTestId("appsheet-session-notes").count(), 0);
}

async function verifyInventory(page, book) {
  const panel = active(page);
  await button(book.getByRole("navigation"), "Pack").click();
  const dagger = book.locator(".chapter-gear").getByRole("button", { name: /Dagger/ });
  await dagger.click();
  await panel.getByRole("heading", { name: "Dagger", level: 2 }).waitFor();
  await panel.getByRole("button", { name: /Copy 2.*Unassigned/ }).click();
  await button(panel, "Place in Bandolier slot 2").click();
  await panel.getByRole("button", { name: /Copy 2.*Bandolier slot 2/ }).waitFor();
  await panel.getByRole("button", { name: /Copy 1.*Unassigned/ }).waitFor();
  await button(panel, "Place in Hip").click();
  await panel.getByRole("button", { name: /Copy 2.*Hip/ }).waitFor();
  await page.keyboard.press("Escape");
  await button(panel, "Increase Dagger quantity").click();
  await button(panel, "Dagger: show details").click();
  await panel.getByRole("button", { name: /Copy 1.*Unassigned/ }).waitFor();
  await panel.getByRole("button", { name: /Copy 2.*Hip/ }).click();
  await panel.getByRole("button", { name: /Copy 3.*Unassigned/ }).waitFor();
  await button(panel, "Unassign").click();
  await page.keyboard.press("Escape");
  await button(panel, "Decrease Dagger quantity").click();
  const add = panel.getByTestId("appsheet-inventory-add");
  await add.waitFor();
  await button(panel, "Unassigned").click();
  await button(panel, "Dagger: show details").waitFor();
  assert.equal(await button(panel, "Bullets: show details").count(), 0);
  await button(panel, "Worn").click();
  await button(panel, "Bandolier: show details").waitFor();
  assert.equal(await button(panel, "Dagger: show details").count(), 0);
  await button(panel, "All").click();
  await button(panel, "Increase Dagger quantity").click();
  assert.equal(await panel.getByLabel("Dagger quantity", { exact: true }).innerText(), "3");
  await button(panel, "Decrease Dagger quantity").click();
  await button(panel, "Increase gold pieces").click();
  assert.equal(await panel.getByLabel("gold pieces", { exact: true }).innerText(), "26");

  await panel.getByRole("radio", { name: "Concentrated Blood", exact: true }).check();
  await button(panel, "Spend one Bloodvial · Concentrated Blood").click();
  assert.equal(await panel.getByLabel("Bloodvial · Concentrated Blood quantity", { exact: true }).innerText(), "2");
  await button(panel, "Vial: show details").waitFor();

  await add.click();
  await button(panel, "Add from game catalogue").click();
  await panel.getByRole("searchbox").fill("rope");
  await button(panel, "Add Rope").click();
  await focused(add);
  assert.equal(await panel.getByLabel("Rope quantity", { exact: true }).innerText(), "2");
  await add.click();
  await button(panel, "Record a unique item").click();
  await panel.getByLabel("Unique item name").fill("Ashen fang");
  await panel.getByRole("radio", { name: "Weapon", exact: true }).check();
  await panel.getByLabel("Damage", { exact: true }).fill("1d8 Piercing");
  await button(panel, "Add to inventory").click();
  await panel.getByRole("searchbox").fill("ashen");
  await button(panel, "Ashen fang: show details").click();
  await panel.getByText("1d8 Piercing", { exact: true }).waitFor();
  await button(panel, "Back").click();
  assert.equal(await panel.getByRole("searchbox").inputValue(), "ashen");
  await button(panel, "Back").click();
  await focused(dagger);
}

// The fixture Scout has 60 Insight and two levels to claim together.
async function verifyUpgrade(page, book) {
  const panel = active(page);
  const next = button(panel, "Next");
  const progress = book.locator(".ledger-progress");
  await progress.click();
  await panel.locator(".character-sheet-upgrade-launch").click();
  await panel.getByRole("heading", { name: "Automatic changes" }).waitFor();
  await next.click();
  await focused(panel.getByRole("heading", { name: "Choose Expertise" }));
  assert.ok(await next.isDisabled());
  await panel.getByRole("checkbox", { name: "Stealth" }).check();
  await next.click();
  for (const weapon of ["Greatsword", "Greataxe"]) {
    assert.ok(await next.isDisabled());
    await panel.getByRole("checkbox", { name: weapon, exact: true }).check();
  }
  await next.click();
  await panel.getByRole("searchbox").fill("ability score");
  await panel.getByRole("radio", { name: "Ability Score Improvement" }).check();
  assert.ok(await next.isDisabled(), "Empty feat allocation was accepted");
  await button(panel, "Strength feat increase +2").click();
  assert.ok(await button(panel, "Dexterity feat increase +1").isDisabled());
  await next.click();
  await panel.getByRole("heading", { name: /Extra Attack/ }).waitFor();
  await next.click();
  const review = panel.locator(".character-sheet-upgrade-review");
  await review.getByText("Stealth", { exact: true }).waitFor();
  await review.getByText("Greatsword, Greataxe", { exact: true }).waitFor();
  await review.getByText(/STR \+2/).waitFor();
  await button(panel, "Save upgrade").click();
  const celebration = page.getByRole("dialog", { name: "Level 5 reached!" });
  await focused(button(celebration, "Continue"));
  await button(celebration, "Continue").click();
  await celebration.waitFor({ state: "detached" });
  await focused(progress);
  await progress.click();
  await panel.locator(".character-sheet-history-launch").click();
  await panel.getByRole("article", { name: "Level 5" }).getByText("Extra Attack", { exact: true }).waitFor();
  await panel.getByRole("button", { name: /^Level 4/ }).click();
  await panel.getByRole("article", { name: "Level 4" }).getByText(/Strength \+2/).waitFor();
  await button(panel, "Back").click();
  await button(panel, "Back").click();
  await button(book, "Abilities").click();
  assert.equal(await panel.locator(".ability-row").first().locator("button").first().innerText(), "14");
  await button(panel, "Back").click();
}

export async function verifyHunterDetails(page) {
  const book = page.getByTestId("character-sheet");
  await button(book, "Resources").click();
  const panel = active(page);
  await panel.getByRole("tab", { name: "Forms" }).click();
  await button(panel, "Increase Transformation level").click();
  await panel.getByRole("heading", { name: "Transformation table · Level 3" }).waitFor();
  // Switching tabs and saving must not lose the pending roll.
  await panel.getByRole("tab", { name: "Recovery" }).click();
  await panel.getByRole("tab", { name: "Forms" }).click();
  assert.equal(await panel.locator(".transformation-table li").count(), 20);
  await button(panel, "Decrease Transformation level").click();
  assert.equal(await panel.locator(".transformation-table").count(), 0);
  await button(panel, "Back").click();
  await verifyTraining(page, book);
  await verifyInventory(page, book);
  await button(book.getByRole("navigation"), "Hunter").click();
  await verifyUpgrade(page, book);
}

export async function verifyReadOnlyHunter(page) {
  await page.setViewportSize({ width: 390, height: 844 });
  const book = page.getByTestId("character-sheet");
  await button(book.getByRole("navigation"), "Hunter").click();
  await book.getByText("View only", { exact: true }).waitFor();
  const panel = active(page);
  await button(book, "Inventory").click();
  const dagger = button(panel, "Dagger: show details");
  await button(panel, "Pistol: show details").waitFor();
  await panel.getByRole("searchbox", { name: "Search inventory" }).fill("dagger");
  assert.equal(await button(panel, "Pistol: show details").count(), 0);
  await dagger.waitFor();
  await dagger.click();
  assert.equal(await panel.locator(".item-location").count(), 0, "A DM could move an item");
  await button(panel, "Back").click();
  await dagger.waitFor();
  assert.match(await dagger.innerText(), /×\s*2/, "Read-only quantities must stay visible");
  assert.equal(await panel.getByTestId("appsheet-inventory-add").count(), 0);
  assert.equal(await panel.locator(".appsheet-stepper, [type=radio]").count(), 0);
  await button(panel, "Back").click();
  await button(book, "Open equipment slots").click();
  await panel.locator('[data-slot="main"]').click();
  await panel.getByRole("heading", { name: "Hunter Leather Coat", exact: true }).waitFor();
  assert.equal(await panel.locator(".loadout-list, .loadout-actions button, .loadout-create").count(), 0);
  await button(panel, "Back").click();
  await page.locator(".loadout-standalone").waitFor({ state: "detached" });
  await button(panel, "Back").click();
  const profile = button(book, "Hunter & build");
  await profile.click();
  await panel.getByRole("heading", { name: "Eileen the Crow" }).waitFor();
  assert.equal(await panel.locator("input, .look-trigger").count(), 0);
  await button(panel, "Back").click();
  await focused(profile);
}
