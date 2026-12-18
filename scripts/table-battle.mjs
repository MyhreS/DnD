import assert from "node:assert/strict";

const button = (root, name) => root.getByRole("button", { name, exact: true });

// Drive the DM's local pop-out with the main desk open on another chapter.
export async function testTableBattle(page, tv, chapter, browser) {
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
  await chapter("Sessions");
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
  await chapter("Display");
}
