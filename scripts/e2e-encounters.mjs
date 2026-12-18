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
  const onTV = () => context.pages().find(window => window !== page);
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
    await chapter("Sessions");
    await click("New session");
    await page.getByLabel("Session name").fill("First tide");
    assert.equal(await page.locator(".game-hunter-result").count(), 0);
    await fit("create");
    await click("Create session");
    await button("Start session").waitFor();
    await fit("lobby");
    await click("Start session");
    await button("Start battle").waitFor();
    await fit("live");
    await chapter("Battles");
    await click("Edit");
    await page.getByLabel("Opponent for enemy 1").selectOption({ index: 1 });
    await click("Save encounter");
    await click("Review battle");
    const dialog = page.getByRole("dialog");
    await dialog.getByText(/2 enemies/).waitFor();
    await shot("review");
    await click("Start battle", dialog);
    await page.locator(".battle-target").waitFor();
    await fit("battle");
    const popup = context.waitForEvent("page");
    await click("Open TV");
    const tv = await popup;
    await chapter("Display");
    await fit("display");
    await click("Battle");
    await tv.getByText("Ash Hound 2", { exact: true }).first().waitFor();
    assert.doesNotMatch(await tv.content(), /Omen at the lighthouse|tide changes|vs\.|Cinder bite|Circle the last/);
    await chapter("Journal");
    await fit("journal");
    assert(await tv.locator(".table-battle").isVisible());
    await chapter("Sessions");
    await click("Next turn");
    await page.getByLabel("Battle options").click();
    await click("End battle");
    await click("End battle", page.getByRole("alertdialog"));
    await button("New battle").waitFor();
    await tv.locator(".table-battle").waitFor({ state: "detached" });
    await click("New battle");
    await dialog.locator("select").selectOption({ index: 1 });
    await click("Start new battle", dialog);
    await page.getByTestId("session-battle-screen").waitFor();
    await tv.getByRole("heading", { name: "Table display ready" }).waitFor();
    assert.equal(await tv.locator(".table-battle").count(), 0, "the next encounter needs another cue");
    await chapter("Battles");
    await click("Battle history");
    await page.getByText("Battle 1", { exact: true }).first().waitFor();
    await fit("history");
    await chapter("Sessions");
    await page.locator(".battle-back").click();
    await page.getByLabel("Session options").click();
    await click("End session");
    await click("End session", page.getByRole("alertdialog"));
    await click("Resume session");
    await button("Resume battle").waitFor();
    await click("Resume battle");
    await page.getByTestId("session-battle-screen").waitFor();
    assert.equal(onTV(), tv);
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
