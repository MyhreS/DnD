// The private DM screen is its own tab at /dm-screen.html, like the Session
// screen. It opens once (a second click only brings it forward), shows a
// one-time drag hint, stays live while the DM leaves the workshop, takes new
// tiles when they come back, and is found again after the DM tab reloads.
// Opened on its own it explains itself. Chromium and WebKit, desktop and phone.
import assert from "node:assert/strict";
import { chromium, devices, webkit } from "playwright";
import { previewFixture } from "./preview-fixture.mjs";

const sizes = [
  ["desktop", { viewport: { width: 1440, height: 900 } }],
  ["tablet", { viewport: { width: 1024, height: 768 } }],
  ["phone", { ...devices["iPhone 15"], defaultBrowserType: undefined }],
];

for (const engine of [chromium, webkit]) {
  const { BASE, newContext, close } = await previewFixture(5887, engine);
  try {
    for (const [size, options] of sizes) {
      const context = await newContext(engine === webkit ? options : { ...options, isMobile: undefined, hasTouch: undefined });
      const errors = [];
      context.on("page", page => page.on("pageerror", error => errors.push(error.message)));
      const page = await context.newPage();
      const shot = (target, name) => target.screenshot({ path: `screenshots/cs-dm-screen-${engine.name()}-${size}-${name}.png` });
      const button = (name, root = page) => root.getByRole("button", { name, exact: true });
      const nav = page.getByRole("navigation", { name: "Campaign chapters" });
      const go = path => page.evaluate(path => { history.pushState({}, "", path); dispatchEvent(new PopStateEvent("popstate")); }, path);
      async function addEntry(title) {
        await button("Journal", nav).click();
        // A phone's controls sheet can cover the chapter: fold it first.
        const fold = page.getByRole("button", { name: "Collapse controls" });
        await page.waitForTimeout(300);
        if (!await button("New entry").first().isVisible() && await fold.isVisible()) await fold.click();
        // A phone keeps the last entry open: go back to the list.
        const list = page.getByRole("button", { name: /All entries/ });
        if (!await button("New entry").first().isVisible() && await list.isVisible()) await list.click();
        await button("New entry").first().click();
        await page.getByRole("textbox", { name: "Entry title", exact: true }).fill(title);
        await page.getByRole("textbox", { name: "Private notes", exact: true }).fill("Only the DM reads " + title);
        await button("Add to DM screen").click();
      }
      // Switching Controls between its pages is instant: no view transition,
      // and nothing in the desk starts animating (whatever the motion setting).
      async function still() {
        const moving = await page.evaluate(() => [
          ...(document.activeViewTransition ? ["view transition"] : []),
          ...document.getAnimations()
            .filter(a => a.effect?.getComputedTiming().iterations !== Infinity)
            .map(a => a.effect?.target)
            .filter(el => el?.closest?.(".campaign-desk"))
            .map(el => el.className || el.tagName),
        ]);
        assert.deepEqual(moving, [], "Nothing animates when Controls switches pages");
      }
      async function showControls() {
        const restore = page.getByRole("button", { name: "Show controls" });
        if (await restore.isVisible().catch(() => false)) await restore.click();
      }

      await page.goto(BASE + "/play/dm?preview=admin.dm&world=preview-world&session=preview-game");
      await page.getByRole("button", { name: /^DM screen/ }).first().waitFor({ state: "attached", timeout: 60000 });
      await addEntry("Secret plans");
      await page.getByRole("status").filter({ hasText: "Added Secret plans to DM screen" }).waitFor({ state: "attached" });
      await showControls();
      await page.getByRole("button", { name: /^DM screen/ }).click();
      await button("Open DM screen").waitFor();
      await still();
      await shot(page, "page");
      await button("Close DM screen").click();
      await page.getByRole("button", { name: /^DM screen/ }).waitFor();
      await still();
      await page.getByRole("button", { name: /^DM screen/ }).click();
      await button("Open DM screen").waitFor();

      let tabs = 0;
      context.on("page", () => { tabs++; });
      const [dm] = await Promise.all([context.waitForEvent("page"), button("Open DM screen").click()]);
      await dm.waitForURL(url => url.pathname === "/dm-screen.html");
      assert.equal(new URL(dm.url()).search, "", "No campaign or session ids in the DM screen's address");
      await button("Secret plans", dm).waitFor();
      assert.equal(await dm.title(), "DM screen · Private");
      if (size === "desktop") assert.equal(await dm.locator("#dm-screen-hint").isVisible(), true, "First launch shows the drag hint");
      await shot(dm, "tab");
      await button("Show DM screen").click();
      await page.waitForTimeout(300);
      assert.equal(tabs, 1, "A second click brings the tab forward instead of opening another");

      // Out of the workshop: the tab stays open and keeps its board.
      await page.getByRole("link", { name: "Campaigns" }).click();
      await page.getByRole("link", { name: "Back" }).click();
      await page.waitForURL(url => url.pathname === "/");
      await page.waitForTimeout(800);
      assert.equal(dm.isClosed(), false, "Leaving the workshop keeps the DM screen open");
      await button("Secret plans", dm).waitFor();
      await shot(dm, "away");

      // Back in: a new tile reaches the same tab.
      await go("/play/dm");
      await page.getByRole("navigation", { name: "Saved campaigns" }).getByRole("link").first().click();
      await addEntry("Bell tower");
      await button("Bell tower", dm).waitFor();
      assert.equal(await dm.getByRole("article").count(), 2);

      // A reload of the DM tab finds the same DM screen again, tiles and all.
      await page.reload();
      await button("Secret plans", dm).waitFor({ timeout: 60000 });
      await button("Bell tower", dm).waitFor();
      await showControls();
      await button("Show DM screen").waitFor();
      assert.equal(tabs, 1, "Re-attaching never opens another tab");
      await shot(page, "reattached");
      // The board's private text is never written to browser storage, in either tab.
      for (const target of [page, dm]) {
        assert.equal(await target.evaluate(() => JSON.stringify([localStorage, sessionStorage]).includes("Only the DM reads")), false);
      }

      // Opened by hand, the page explains itself.
      const alone = await context.newPage();
      await alone.goto(BASE + "/dm-screen.html");
      await alone.getByText("Open it from Controls in your campaign workshop.", { exact: false }).waitFor();
      await alone.close();
      assert.deepEqual(errors, []);
      await context.close();
      console.log(engine.name(), size, "DM screen opens as its own tab, survives leaving and reloading, and takes new tiles.");
    }
  } finally {
    await close();
  }
}
