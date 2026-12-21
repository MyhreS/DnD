import assert from "node:assert/strict";

const button = (root, name) => root.getByRole("button", { name, exact: true });

// Drive the DM's local pop-out with the main desk open on another chapter.
export async function testTableBattle(page, sessionScreen, chapter, browser) {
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
  await sessionScreen.getByRole("heading", { name: "The Sunless Vault" }).waitFor();
  await button(page, "Previous battle turn").click();
  await turn.filter({ hasText: "Cleric Beast" }).waitFor();
  await button(page, "‹ Sessions").click();
  await page.getByRole("button", { name: /The Sunless Vault/ }).click();
  await button(page, "Add media").waitFor();
  await sessionScreen.mouse.move(260, 400);
  // Only the window's own Fullscreen chrome may be interactive.
  assert.equal(await sessionScreen.evaluate(() => [...document.querySelectorAll("button, [role=button], input, summary, select")]
    .filter(node => !node.closest(".session-screen-controls")).length), 0, "The session screen is display-only");
  const panel = page.locator(".desk-quick-battle");
  const amount = panel.getByLabel("Battle amount for Cleric Beast");
  assert.equal(await button(panel, "Add Madness").count(), 0);
  await amount.fill("0");
  assert.ok(await button(panel, "Damage").isDisabled());
  await amount.fill("13");
  await button(panel, "Damage").click();
  await button(panel, "Battle").click();
  await page.getByLabel("Cleric Beast hit points 49 of 80").waitFor();
  await amount.fill("2");
  await button(panel, "Heal").click();
  await page.getByLabel("Cleric Beast hit points 51 of 80").waitFor();
  await amount.fill("4");
  await button(panel, "Temp HP").click();
  await page.getByLabel("Cleric Beast temporary hit points 4").waitFor();
  const enemy = sessionScreen.locator(".table-turn").filter({ hasText: "Cleric Beast" });
  assert.equal(await enemy.locator(".table-vitals").count(), 0);
  await button(page, "More options for Cleric Beast").click();
  await button(page, "Show HP").click();
  await enemy.getByText("51 / 80 HP").waitFor();
  await enemy.getByText("+4 temp").waitFor();
  assert.equal(await enemy.locator(".table-ac, .table-madness").count(), 0);

  await page.setViewportSize({ width: 1440, height: 900 });
  const rail = page.getByRole("navigation", { name: "Turn order overview" });
  await rail.getByRole("button", { name: /Eileen the Crow/ }).click();
  await turn.filter({ hasText: "Eileen the Crow" }).waitFor();
  const hunter = sessionScreen.locator(".table-turn").filter({ hasText: "Eileen the Crow" });
  const points = panel.getByLabel("Battle amount for Eileen the Crow");
  await panel.getByText(/Round 2 · Turn 2/).waitFor();
  await hunter.getByText("4 / 13 Madness").waitFor();
  await points.fill("9");
  await button(panel, "Temp HP").click();
  await hunter.getByText("+9 temp").waitFor();
  await points.fill("12");
  await button(panel, "Damage").click();
  await hunter.getByText("19 / 31 HP").waitFor();
  await button(panel, "Heal").click();
  await hunter.getByText("20 / 31 HP").waitFor();
  await points.fill("2");
  await button(panel, "Add Madness").click();
  await hunter.getByText("6 / 13 Madness").waitFor();
  await button(panel, "Remove Madness").click();
  await hunter.getByText("5 / 13 Madness").waitFor();
  await panel.getByLabel("Add condition to Eileen the Crow").selectOption("blinded");
  await panel.getByText("Blinded added to Eileen the Crow.").waitFor();
  await panel.getByText(/You cannot see/).waitFor();
  await hunter.getByText(/Blinded/).waitFor();
  await button(panel, "Remove Blinded from Eileen the Crow").click();
  await panel.getByText("Blinded removed from Eileen the Crow.").waitFor();
  await hunter.getByText(/Blinded/).waitFor({ state: "detached" });
  await enemy.getByText("51 / 80 HP").waitFor();
  if (browser.name() === "chromium") await page.screenshot({ path: "screenshots/desk-hunter-turn.png" });
  await button(page, "More options for Cleric Beast").click();
  await button(page, "Hide HP").click();
  await enemy.locator(".table-vitals").waitFor({ state: "detached" });
  await testReorder(page, sessionScreen, rail);
  await button(panel, "Next battle turn").click();
  await turn.filter({ hasText: "Gascoigne" }).waitFor();
  await panel.getByText(/Round 2 · Turn 3/).waitFor();
  assert.doesNotMatch(await sessionScreen.content(), /Claws|howl|prev-monster-1|preview-game|preview-uid-char/);

  for (const [width, height] of [[320, 568], [390, 844], [768, 1024], [844, 390], [1440, 900]]) {
    await sessionScreen.setViewportSize({ width, height });
    await sessionScreen.waitForFunction(() => [...document.querySelectorAll(".table-turn")].every(el => {
      const rect = el.getBoundingClientRect();
      return rect.top >= 0 && rect.bottom <= innerHeight + 1 && rect.right <= innerWidth + 1
        && el.scrollWidth <= el.clientWidth + 1 && document.documentElement.scrollWidth <= innerWidth;
    }));
    if (browser.name() === "chromium") await sessionScreen.screenshot({ path: "screenshots/table-overview-" + width + ".png" });
  }
  await checkLargeRoster(page, sessionScreen);
  await page.setViewportSize({ width: 1280, height: 720 });
}

// Fill the isolated preview without creating real participants. A grid can
// fit its viewport and still paint one combatant's temporary HP over the next.
async function checkLargeRoster(page, sessionScreen) {
  const panel = page.locator(".desk-quick-battle");
  await panel.getByLabel("Battle amount for Gascoigne").fill("6");
  await button(panel, "Temp HP").click();
  await sessionScreen.getByText("+6 temp").waitFor();
  const original = await page.evaluate(async () => {
    const { useCombatStore } = await import(new URL("/src/features/play/store/combatStore.ts", location.origin).href);
    const state = useCombatStore.getState();
    if (!state.preview) throw new Error("Expected a synthetic battle");
    const actor = state.combatants.find(c => c.name === "Gascoigne");
    const combatants = Array.from({ length: 40 }, (_, i) => ({
      ...actor, id: i === 39 ? actor.id : "extra-" + i, name: "Hunter " + i,
      initiative: 40 - i, conditions: ["blinded", "poisoned"],
    }));
    useCombatStore.setState({ combatants });
    return { combatants: state.combatants };
  });
  await sessionScreen.setViewportSize({ width: 1280, height: 720 });
  await sessionScreen.locator(".table-turn[aria-current]").getByText("Hunter 39", { exact: true }).waitFor();
  await sessionScreen.waitForFunction(() => {
    const list = document.querySelector(".table-order section");
    const rows = list.querySelectorAll(".table-turn");
    return rows.length === 40 && list.querySelectorAll(".table-health em").length === 40 &&
      list.scrollHeight <= list.clientHeight + 1 &&
      [...rows].every(row => row.scrollHeight <= row.clientHeight + 1 && row.scrollWidth <= row.clientWidth + 1);
  });
  await page.evaluate(async state => {
    const { useCombatStore } = await import(new URL("/src/features/play/store/combatStore.ts", location.origin).href);
    useCombatStore.setState(state);
  }, original);
  await sessionScreen.locator(".table-turn[aria-current]").getByText("Gascoigne", { exact: true }).waitFor();
  await button(panel, "Clear temporary HP for Gascoigne").click();
  await sessionScreen.getByText("+6 temp").waitFor({ state: "detached" });
}

async function testReorder(page, sessionScreen, rail) {
  const original = ["Cleric Beast", "Eileen the Crow", "Gascoigne"];
  const changed = ["Gascoigne", "Cleric Beast", "Eileen the Crow"];
  const check = async order => {
    await sessionScreen.waitForFunction(names => [...document.querySelectorAll(".table-fighter strong")]
      .map(el => el.textContent).join("|") === names.join("|"), order);
    assert.deepEqual(await rail.locator("button > span:last-of-type").allTextContents(), order);
    assert.equal(await sessionScreen.locator(".table-turn[aria-current] .table-fighter strong").innerText(), "Eileen the Crow");
    assert.equal(await sessionScreen.locator(".table-round").textContent(), "Round 2");
  };
  const drag = async (from, to) => {
    const a = await from.boundingBox();
    const b = await to.boundingBox();
    await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
    await page.mouse.down();
    await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 12 });
    await page.mouse.up();
  };
  const turns = rail.locator("button");
  const grips = page.locator(".battle-order .battle-position");
  await drag(turns.last(), turns.first());
  await check(changed);
  await drag(grips.first(), grips.last());
  await check(original);
  await turns.last().press("Alt+ArrowUp");
  await check(["Cleric Beast", "Gascoigne", "Eileen the Crow"]);
  await button(page, "Battle options").click();
  await button(page, "Restore initiative order").click();
  await check(original);
}

export async function testBattleShortcut(page, sessionScreen, browser) {
  const controls = page.locator(".desk-console");
  const battle = button(controls, "Show battle on session screen");
  for (const width of [1301, 320]) {
    await page.setViewportSize({ width, height: width === 320 ? 568 : 768 });
    assert.ok(await controls.isVisible(), "The panel remains open through a resize");
    await controls.getByRole("status").filter({ hasText: /^LiveHall · / }).waitFor();
    assert.equal((await sessionScreen.locator("body > :not(.session-screen-controls)").allInnerTexts()).join("").trim(), "3DE-393", "The welcome screen shows only the join code over artwork");
    await battle.click();
    await sessionScreen.locator(".table-battle").waitFor();
    assert.equal(await battle.getAttribute("aria-pressed"), "true");
    assert.ok(await controls.evaluate(el => el.scrollWidth <= el.clientWidth + 1));
    assert.equal(await controls.getByText(/Choose media|Full controls|queue/i).count(), 0);
    if (browser.name() === "chromium") await page.screenshot({ path: "screenshots/desk-battle-" + width + ".png" });
    await button(controls, "Clear session screen").click();
    await sessionScreen.locator(".table-ready").waitFor();
    await button(page, "Collapse controls").click();
    await button(page, "Presentation controls").click();
    assert.ok(await page.getByTestId("session-battle-screen").isVisible(), "Sharing must leave the DM on the battle");
  }
  await page.setViewportSize({ width: 1280, height: 720 });
}
