import assert from "node:assert/strict";

const button = (root, name) => root.getByRole("button", { name, exact: true });

// Drive the DM's local pop-out with the main desk open on another chapter.
export async function testTableBattle(page, tv, chapter, browser) {
  await chapter("Sessions");
  await button(page, "‹ Sessions").click();
  await page.getByRole("button", { name: /The Old Cathedral/ }).click();
  await page.getByRole("heading", { name: "The Old Cathedral" }).waitFor();
  assert.equal(await button(page, "Add media").count(), 0, "Past sessions are read only");
  assert.ok(!await page.getByTestId("session-battle-screen").isVisible(), "Sessions never shows the full battle");
  const turn = page.locator(".desk-quick-turn strong");
  await turn.filter({ hasText: "Cleric Beast" }).waitFor();
  await button(page, "Next battle turn").click();
  await turn.filter({ hasText: "Eileen the Crow" }).waitFor();
  await tv.getByRole("heading", { name: "The Sunless Vault" }).waitFor();
  await button(page, "Previous battle turn").click();
  await turn.filter({ hasText: "Cleric Beast" }).waitFor();
  await button(page, "Chat").click();
  await page.getByLabel("Table message").fill("Still speaking to the live table");
  await button(page, "‹ Sessions").click();
  await page.getByRole("button", { name: /The Sunless Vault/ }).click();
  await button(page, "Add media").waitFor();
  assert.equal(await page.getByLabel("Table message").inputValue(), "Still speaking to the live table");
  await button(page, "Display").click();
  const toggle = button(tv, "Battle controls");
  await tv.mouse.move(260, 400);
  await toggle.click();
  const panel = tv.getByRole("region", { name: "Run battle" });
  await panel.waitFor();
  const amount = panel.getByRole("spinbutton", { name: "Amount for Cleric Beast" });
  await amount.fill("0");
  assert.ok(await button(panel, "Damage").isDisabled());
  await amount.fill("13");
  await button(panel, "Damage").click();
  // The first 10 points come off the enemy's temporary HP.
  await chapter("Battles");
  await page.getByLabel("Cleric Beast hit points 49 of 80").waitFor();
  await amount.fill("2");
  await button(panel, "Heal").click();
  await page.getByLabel("Cleric Beast hit points 51 of 80").waitFor();
  await amount.fill("4");
  await button(panel, "Temp HP").click();
  await page.getByLabel("Cleric Beast temporary hit points 4").waitFor();
  const enemy = tv.locator(".table-turn").filter({ hasText: "Cleric Beast" });
  assert.doesNotMatch(await enemy.innerText(), /49|51|80|14 AC/i);
  if (browser.name() === "chromium") await tv.screenshot({ path: "screenshots/table-controls-enemy.png" });
  await button(panel, "Choose combatant, Cleric Beast").click();
  await panel.getByRole("group", { name: "Choose combatant" }).getByRole("button", { name: /Eileen the Crow/ }).click();
  await button(panel, "Choose combatant, Eileen the Crow").waitFor();
  assert.equal(await panel.getByRole("spinbutton").count(), 0, "Hunters keep control of their own HP");
  await panel.locator("summary").click();
  await button(panel, "Blinded").click();
  await page.getByRole("button", { name: "Remove Blinded from Eileen the Crow" }).waitFor();
  await tv.locator(".table-turn").filter({ hasText: "Eileen the Crow" }).getByText(/Blinded/).waitFor();
  await button(panel, "Blinded").click();
  await panel.locator("summary").click();
  await button(panel, "Next combatant").click();
  await button(panel, "Choose combatant, Gascoigne").waitFor();
  const actor = page.locator(".battle-live-status strong");
  await button(panel, "Previous turn").click();
  await actor.filter({ hasText: "Gascoigne" }).waitFor();
  await panel.getByText("Round 1", { exact: true }).waitFor();
  await button(panel, "Next turn").click();
  await actor.filter({ hasText: "Cleric Beast" }).waitFor();
  await panel.getByText("Round 2", { exact: true }).waitFor();
  await button(panel, "Next turn").click();
  await actor.filter({ hasText: "Eileen the Crow" }).waitFor();
  await button(page, "Next turn").click();
  await button(panel, "Choose combatant, Gascoigne").waitFor();
  assert.doesNotMatch(await tv.content(), /Claws|howl|prev-monster-1|preview-game|preview-uid-char/);

  for (const [width, height] of [[320, 568], [390, 844], [768, 1024], [844, 390], [1280, 720]]) {
    await tv.setViewportSize({ width, height });
    const fit = await panel.evaluate(el => {
      const rect = el.getBoundingClientRect();
      const roster = document.querySelector(".table-battle").getBoundingClientRect();
      return (rect.right <= roster.left + 1 || rect.top >= roster.bottom - 1)
        && rect.left >= 0 && rect.right <= innerWidth && rect.top >= 0 && rect.bottom <= innerHeight
        && el.scrollWidth <= el.clientWidth + 1 && document.documentElement.scrollWidth <= innerWidth;
    });
    assert.ok(fit, "Battle controls fit the table window at " + width + "px");
    if (browser.name() === "chromium") await tv.screenshot({ path: "screenshots/table-controls-" + width + ".png" });
  }
  await tv.keyboard.press("Escape");
  await panel.waitFor({ state: "detached" });
  await button(page, "Display").click();
}

export async function testBattleShortcut(page, tv, browser) {
  const controls = page.locator(".desk-console");
  const battle = button(controls, "Show battle on TV");
  for (const width of [1301, 320]) {
    await page.setViewportSize({ width, height: width === 320 ? 568 : 768 });
    await button(page, "Blackout TV").click();
    assert.ok(await controls.isVisible(), "The panel remains open through a resize");
    await controls.getByRole("status").filter({ hasText: /^Blackout$/ }).waitFor();
    assert.equal((await tv.locator("body").innerText()).trim(), "3DE-393", "Opening controls must preserve blackout");
    await battle.click();
    await tv.locator(".table-battle").waitFor();
    assert.equal(await battle.getAttribute("aria-pressed"), "true");
    assert.ok(await controls.evaluate(el => el.scrollWidth <= el.clientWidth + 1));
    assert.equal(await controls.getByText(/Choose media|Full controls|queue/i).count(), 0);
    if (browser.name() === "chromium") await page.screenshot({ path: "screenshots/desk-battle-" + width + ".png" });
    await button(controls, "Blank TV").click();
    await tv.locator(".table-ready").waitFor();
    await button(page, "Collapse controls").click();
    await button(page, "Presentation controls").click();
    assert.ok(await page.getByTestId("session-battle-screen").isVisible(), "Sharing must leave the DM on the battle");
  }
  await page.setViewportSize({ width: 1280, height: 720 });
}
