// Leaving the DM workshop keeps the Session screen running: the window stays
// open on the same document, the video keeps playing and the music keeps
// going. Coming back lands on the live session (not the Sessions list) and
// re-attaches to the same window, with no second one. Back from the session
// still reaches the list. Screenshots at 1440×900 and iPhone 15.
import assert from "node:assert/strict";
import { chromium, devices, webkit } from "playwright";
import { previewFixture } from "./preview-fixture.mjs";
import { film, silence } from "./campaign-media-fixtures.mjs";

const sizes = [
  ["desktop", { viewport: { width: 1440, height: 900 } }],
  ["phone", { ...devices["iPhone 15"], defaultBrowserType: undefined }],
];

for (const engine of [chromium, webkit]) {
  const { BASE, newContext, close } = await previewFixture(5884, engine);
  try {
    for (const [size, options] of sizes) {
      // Chromium cannot emulate a touch phone's isMobile alongside popups well; keep the size, drop isMobile.
      const context = await newContext(engine === webkit ? options : { ...options, isMobile: undefined, hasTouch: undefined });
      const errors = [];
      context.on("page", page => page.on("pageerror", error => errors.push(error.message)));
      const page = await context.newPage();
      const shot = name => page.screenshot({ path: `screenshots/cs-screen-leave-${engine.name()}-${size}-${name}.png` });
      const button = name => page.getByRole("button", { name, exact: true });
      const preview = page.getByRole("region", { name: "Private preview" });
      const search = () => new URL(page.url()).searchParams;
      const go = path => page.evaluate(path => {
        history.pushState({}, "", path);
        dispatchEvent(new PopStateEvent("popstate"));
      }, path);

      // Entering a campaign with a live session goes straight into it.
      await page.goto(BASE + "/play/dm?preview=admin.dm&world=preview-world");
      await page.waitForFunction(() => new URLSearchParams(location.search).get("session") === "preview-game", null, { timeout: 60000 });
      await button("‹ Sessions").waitFor();

      // Phones have no room for the controls column: open them if collapsed.
      const restore = page.getByRole("button", { name: "Show controls" });
      if (await restore.isVisible().catch(() => false)) await restore.click();
      await button("Open session screen").waitFor();
      const opened = context.waitForEvent("page");
      await button("Open session screen").click();
      const sessionScreen = await opened;
      await sessionScreen.locator(".table-ready").waitFor();
      await sessionScreen.evaluate(() => { window.keepMe = true; });

      await button("Media").click();
      await page.getByLabel("Choose media files").setInputFiles([silence(), await film(page)]);
      await page.getByText("2 files added.").waitFor();
      await button("Dismiss").click();
      await button("Open Private-cue").click();
      await preview.getByRole("button", { name: "Play", exact: true }).click();
      await page.waitForFunction(() => [...window.__loopTracks].some(track => !track.paused));
      await button("Back to files").click();
      await button("Open Hidden-storm").click();
      await preview.getByRole("button", { name: "Show on session screen" }).click();
      await sessionScreen.waitForFunction(() => !document.querySelector("video")?.paused);
      // The fixture film is 1.5 s long: loop it so "still playing" means something.
      await sessionScreen.waitForFunction(() => {
        const video = document.querySelector("video");
        if (video) video.loop = true;
        return video?.loop && !video.paused;
      });
      await shot("presenting");
      await page.getByRole("navigation", { name: "Campaign chapters" }).getByRole("button", { name: "Sessions" }).click();

      // Out of the workshop the way a DM does it: Campaigns, then Back to the main menu.
      let extra = 0;
      context.on("page", () => { extra++; });
      await page.getByRole("link", { name: "Campaigns" }).click();
      await page.getByRole("heading", { name: "Campaigns" }).waitFor();
      await page.getByRole("link", { name: "Back" }).click();
      await page.waitForURL(url => url.pathname === "/");
      await page.waitForTimeout(1500);
      await shot("main-menu");
      assert.equal(sessionScreen.isClosed(), false, "The Session screen stays open");
      assert.equal(await sessionScreen.evaluate(() => window.keepMe), true, "Same session screen document, not reloaded");
      const before = await sessionScreen.evaluate(() => document.querySelector("video")?.currentTime ?? -1);
      await sessionScreen.waitForFunction(t => {
        const video = document.querySelector("video");
        return video && !video.paused && video.currentTime !== t && !document.getElementById("table").hidden;
      }, before);
      assert.equal(await page.evaluate(() => [...window.__loopTracks].some(track => !track.paused)), true,
        "The music keeps playing");
      await sessionScreen.screenshot({ path: `screenshots/cs-screen-leave-${engine.name()}-${size}-tv-away.png` });

      // Back in: straight to the live session, same window, nothing reopened.
      await go("/play/dm");
      await page.getByRole("navigation", { name: "Saved campaigns" }).getByRole("link").first().click();
      await page.waitForFunction(() => new URLSearchParams(location.search).get("session") === "preview-game");
      await button("‹ Sessions").waitFor();
      await page.getByRole("region", { name: "Session screen" }).getByRole("status").filter({ hasText: /^Live/ }).waitFor();
      assert.equal(extra, 0, "Coming back must not open another session screen");
      assert.equal(await sessionScreen.evaluate(() => window.keepMe), true);
      assert.equal(await sessionScreen.evaluate(() => !document.querySelector("video")?.paused), true, "Still showing the video");
      assert.equal(context.pages().length, 2);
      await shot("back");

      // The DM screen (inline in Controls) is still open after a trip out.
      await page.getByRole("button", { name: /^DM screen/ }).click();
      await button("Close DM screen").waitFor();
      await page.getByRole("link", { name: "Campaigns" }).click();
      await page.getByRole("link", { name: "Back" }).click();
      await page.waitForURL(url => url.pathname === "/");
      await go("/play/dm");
      await page.getByRole("navigation", { name: "Saved campaigns" }).getByRole("link").first().click();
      await button("Close DM screen").waitFor();
      assert.equal(extra, 0);
      await shot("dm-screen");
      await button("Close DM screen").click();

      // Back from the session reaches the list, and stays there.
      await button("‹ Sessions").click();
      await page.getByRole("navigation", { name: "Saved sessions" }).waitFor();
      await page.waitForTimeout(500);
      assert.equal(search().get("session"), null, "The list is not skipped after Back");

      // A deep link to the campaign also resumes the live session.
      await page.goto(BASE + "/play/dm?world=preview-world");
      await page.waitForFunction(() => new URLSearchParams(location.search).get("session") === "preview-game");
      assert.deepEqual(errors, []);
      await context.close();
      console.log(engine.name(), size, "screen keeps running outside the workshop; coming back resumes the live session.");
    }
  } finally {
    await close();
  }
}
