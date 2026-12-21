import assert from "node:assert/strict";
import { chromium, webkit } from "playwright";
import { previewFixture } from "./preview-fixture.mjs";

async function run(browser) {
  const { BASE, newContext, close } = await previewFixture(5432, browser);
  const errors = [];
  const context = await newContext({ viewport: { width: 1280, height: 720 } });
  context.on("page", page => page.on("pageerror", error => errors.push(error.message)));
  const page = await context.newPage();
  const button = (name, root = page) => root.getByRole("button", { name, exact: true });
  const click = (name, root = page) => button(name, root).click();
  const chapter = name => click(name, page.getByRole("navigation", { name: "Campaign chapters" }));
  const onSessionScreen = () => context.pages().find(window => window !== page);
  const shot = async name => {
    if (browser !== chromium) return;
    await page.screenshot({ path: "screenshots/cs-" + name + ".png" });
  };
  const fit = async name => {
    for (const [width, height] of [[390,844],[320,568],[768,1024],[979,680],[980,640],[1024,600],[1440,900],[1920,1080],[1280,720]]) {
      await page.setViewportSize({ width, height });
      const overflow = await page.evaluate(() => [document.documentElement.scrollWidth - innerWidth, document.documentElement.scrollHeight - innerHeight]);
      assert(overflow[0] <= 1 && (width < 980 || overflow[1] <= 2), [name, width, height, ...overflow].join(" "));
      if (width === 390 || width === 1280 || width === 1024) await shot(name + "-" + width);
    }
  };
  try {
    await page.goto(BASE + "/play/dm?preview=admin.dm");
    await page.getByLabel("New campaign").fill("The Waking Sea");
    await fit("library");
    await click("Create campaign");
    await button("New session").waitFor();
    await fit("empty");
    await chapter("Bestiary");
    await click("New enemy");
    await click("Ash Hound");
    await click("Save enemy");
    await page.getByRole("heading", { name: "Ash Hound" }).waitFor();
    await fit("bestiary");
    await chapter("Battles");
    await click("New encounter");
    await page.getByLabel("Encounter name").fill("Omen at the lighthouse");
    const enemy = page.getByRole("button", { name: /Ash Hound/ });
    await enemy.click();
    await enemy.click();
    await page.getByLabel("Private notes", { exact: true }).fill("The tide changes at midnight.");
    await fit("plan");
    await click("Save encounter");
    assert.ok(await button("Start battle, Omen at the lighthouse").isDisabled(), "A battle needs a live session");
    assert.ok(await button("Start battle with Omen at the lighthouse").isDisabled(), "A battle needs a live session");
    await button("Start new session").waitFor();
    await chapter("Sessions");
    await click("New session");
    await page.getByLabel("Session name").fill("First tide");
    assert.equal(await page.locator(".game-hunter-result").count(), 0);
    await fit("create");
    await click("Create session");
    await button("Start session").waitFor();
    await fit("lobby");
    await click("Start session");
    await page.getByText("Live session", { exact: true }).waitFor();
    assert.equal(await button("Start battle").count(), 0);
    await fit("live");
    // One shop: the session heading's "Shop & loot" only jumps to Controls → Shop.
    await click("Shop & loot");
    assert.equal(await page.getByRole("dialog").count(), 0, "There is no second shop dialog");
    const controls = page.getByRole("complementary", { name: "Presentation controls" });
    await controls.getByRole("heading", { name: /Select items for the store/ }).waitFor();
    const shopSection = controls.getByRole("group", { name: "Control sections" }).getByRole("button", { name: "Shop", exact: true });
    assert.equal(await shopSection.getAttribute("aria-pressed"), "true");
    assert.ok(await button("Open shop", controls).isDisabled(), "An empty shop cannot open");
    await click("Add items", controls);
    await controls.getByLabel("Search shop items").fill("rope");
    await controls.getByRole("button", { name: /^\+\s*Rope/ }).click();
    await click("Done selecting", controls);
    await controls.getByRole("heading", { name: "Select items for the store · 1" }).waitFor();
    await controls.getByLabel("Price for Rope").waitFor();
    assert.ok(await button("Open shop", controls).isEnabled(), "A stocked shop can open");
    await chapter("Battles");
    await click("Edit");
    await page.getByLabel("Opponent for enemy 1").selectOption({ index: 1 });
    await click("Save encounter");
    await click("Start battle, Omen at the lighthouse");
    assert.ok(!await page.getByTestId("session-battle-screen").isVisible(), "Start battle reviews the lineup first");
    const dialog = page.getByRole("dialog");
    await dialog.getByText(/2 enemies/).waitFor();
    await shot("review");
    await click("Add another Ash Hound from row 1", dialog);
    await dialog.getByText(/3 enemies/).waitFor();
    await click("Remove enemy 3", dialog);
    await click("+ Battle-only enemy", dialog);
    await dialog.getByLabel("Name", { exact: true }).fill("Lantern Shade");
    await dialog.getByLabel("AC", { exact: true }).fill("17");
    await click("Add to lineup", dialog);
    await dialog.getByText(/3 enemies/).waitFor();
    await click("Start battle", dialog);
    await page.locator(".battle-target").waitFor();
    assert.ok(await button("Previous turn").isDisabled());
    const shade = page.locator(".battle-row").filter({ hasText: "Lantern Shade" });
    await page.setViewportSize({ width: 320, height: 568 });
    const amount = shade.getByLabel("Amount for Lantern Shade");
    await amount.fill("9999");
    assert.ok(await amount.evaluate(input => input.scrollWidth <= input.clientWidth + 2), "four-digit damage fits");
    await amount.fill("9");
    await click("Damage Lantern Shade", shade);
    await shade.getByLabel("Lantern Shade damage taken 9").waitFor();
    await click("Set Lantern Shade armor class", shade);
    const ac = shade.getByRole("spinbutton", { name: "Set Lantern Shade armor class" });
    await ac.fill("18");
    await ac.press("Enter");
    await shade.getByLabel("Lantern Shade armor class 18").waitFor();
    await shade.getByLabel("Add condition to Lantern Shade").selectOption("poisoned");
    await click("More options for Lantern Shade", shade);
    assert.ok(await shade.locator(".battle-row-menu").evaluate(menu => menu.clientHeight >= 220), "enemy actions are in reach");
    await click("Opponent and notes for Lantern Shade", shade);
    await dialog.getByLabel("Opponent", { exact: true }).selectOption({ index: 1 });
    await dialog.getByLabel("Private notes", { exact: true }).fill("Stay under the bell until dawn.");
    await click("Save changes", dialog);
    await shade.locator(".battle-target").waitFor();
    await fit("battle");
    const popup = context.waitForEvent("page");
    await click("Open session screen");
    const sessionScreen = await popup;
    await click("Session screen");
    await fit("display");
    await click("Show battle on session screen");
    await sessionScreen.getByText("Ash Hound 2", { exact: true }).first().waitFor();
    assert.doesNotMatch(await sessionScreen.content(), /Omen at the lighthouse|tide changes|vs\.|Cinder bite|Circle the last|Stay under the bell/);
    const projection = sessionScreen.locator(".table-turn").filter({ hasText: "Lantern Shade" });
    await projection.getByText("Poisoned").waitFor();
    // Enemy vitals are shown to players by default (#649): the shade's 9 damage and its new AC.
    await projection.locator(".table-vitals").getByText("9 damage", { exact: true }).waitFor();
    await projection.locator(".table-ac").getByText("18 AC", { exact: true }).waitFor();
    await sessionScreen.mouse.move(160, 240);
    // Only the window's own Fullscreen chrome may be interactive.
    assert.equal(await sessionScreen.evaluate(() => [...document.querySelectorAll("button, input, summary, [role=button]")]
      .filter(node => !node.closest(".session-screen-controls")).length), 0);
    for (const [width, height] of [[320, 568], [568, 320], [844, 390], [1280, 720]]) {
      await sessionScreen.setViewportSize({ width, height });
      await sessionScreen.waitForFunction(() => {
        const turn = document.querySelector(".table-turn[aria-current]");
        const row = turn.getBoundingClientRect();
        const list = turn.closest("section").getBoundingClientRect();
        const visible = Math.min(row.bottom, list.bottom) - Math.max(row.top, list.top);
        return row.height > 0 && visible >= Math.min(44, row.height - 1);
      });
    }
    await chapter("Journal");
    await fit("journal");
    assert(await sessionScreen.locator(".table-battle").isVisible());
    await chapter("Battles");
    const acting = page.locator(".battle-live-status strong");
    const first = await acting.innerText();
    await click("Next turn");
    await page.locator(".battle-live-status").getByText(/Turn 2 of/).waitFor();
    assert.notEqual(await acting.innerText(), first);
    await click("Previous turn");
    await page.locator(".battle-live-status").getByText(/Turn 1 of/).waitFor();
    assert.equal(await acting.innerText(), first);
    await projection.getByText("Poisoned").waitFor();
    await click("Next turn");
    await page.getByLabel("Battle options").click();
    await click("End battle", page.locator(".battle-popover:popover-open"));
    await click("End battle", page.getByRole("alertdialog"));
    await button("New battle").waitFor();
    await sessionScreen.locator(".table-battle").waitFor({ state: "detached" });
    await click("New battle");
    assert.equal(await dialog.getByText("Lantern Shade", { exact: true }).count(), 0);
    await dialog.locator("select").selectOption({ index: 1 });
    await click("Start new battle", dialog);
    await page.getByTestId("session-battle-screen").waitFor();
    await sessionScreen.locator(".table-ready").waitFor();
    assert.equal(await sessionScreen.locator(".table-battle").count(), 0, "the next encounter needs another cue");
    await chapter("Battles");
    await click("Battle history");
    await page.getByText("Battle 1", { exact: true }).first().waitFor();
    await page.locator(".cs-history-order .battle-target").first().waitFor();
    await fit("history");
    await chapter("Sessions");
    assert.equal(await page.getByTestId("session-battle-screen").filter({visible:true}).count(), 0);
    await click("End session");
    await click("End session", page.getByRole("alertdialog"));
    await click("Resume session");
    await chapter("Battles");
    await button("Resume battle").waitFor();
    for (const width of [320, 844, 980, 1280]) {
      await page.setViewportSize({width, height: width === 844 ? 390 : 700});
      assert.ok(await button("Resume battle").evaluate(el => {
        const bounds = el.getBoundingClientRect();
        return el.contains(document.elementFromPoint(bounds.x + bounds.width / 2, bounds.y + bounds.height / 2));
      }), "Resume battle must remain reachable at " + width);
    }
    await click("Resume battle");
    await page.getByTestId("session-battle-screen").waitFor();
    assert.equal(onSessionScreen(), sessionScreen);
    assert.deepEqual(errors, []);
    console.log(browser.name(), "passed planning, two battles, selective presentation, history and resume");
  } catch (error) {
    await shot("error");
    console.error(await page.locator("body").innerText().catch(() => ""));
    throw error;
  } finally {
    await close();
  }
}
for (const browser of [chromium, webkit]) await run(browser);
