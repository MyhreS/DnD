// The Session screen opens as a normal browser tab, never a popup: a popup
// (any window.open features string) gets a minimal URL bar and a macOS green
// button that only zooms. BarProp.visible is false exactly for popups.
// A reloaded DM tab must re-attach to the same tab instead of opening another.
import assert from "node:assert/strict";
import { chromium, webkit } from "playwright";
import { previewFixture } from "./preview-fixture.mjs";

for (const engine of [chromium, webkit]) {
  const { BASE, newContext, close } = await previewFixture(5878, engine);
  try {
    const context = await newContext({ viewport: { width: 1280, height: 720 } });
    const errors = [];
    context.on("page", page => page.on("pageerror", error => errors.push(error.message)));
    const page = await context.newPage();
    await page.goto(BASE + "/play/dm?preview=admin.dm&world=preview-world");
    const open = page.getByRole("button", { name: "Open screen" });
    await open.waitFor({ timeout: 60000 });
    const opened = context.waitForEvent("page");
    await open.click();
    const tv = await opened;
    await tv.locator(".table-ready").waitFor();
    assert.equal(await tv.evaluate(() => location.pathname), "/screen.html");
    assert.deepEqual(await tv.evaluate(() => ({
      toolbar: window.toolbar.visible, locationbar: window.locationbar.visible, menubar: window.menubar.visible,
    })), { toolbar: true, locationbar: true, menubar: true }, "The screen is a normal window or tab, not a popup");
    assert.equal(await tv.evaluate(() => window.name), "cs-table-screen");
    await tv.getByText("Drag the Session screen onto your TV display, then use the green button for fullscreen.").waitFor();

    // The browser owns fullscreen now: no in-page fullscreen chrome or shortcuts.
    assert.equal(await tv.locator(".screen-controls button").count(), 0);
    await tv.evaluate(() => {
      document.documentElement.requestFullscreen = async () => { window.fullscreenRequested = true; };
    });
    await tv.mouse.dblclick(640, 400);
    await tv.keyboard.press("f");
    assert.equal(await tv.evaluate(() => !!window.fullscreenRequested), false, "Fullscreen is the browser's own");
    await tv.locator("#screen-hint").waitFor({ state: "hidden" });

    // A DM reload re-attaches to the same tab: no second screen opens.
    let extra = 0;
    context.on("page", () => { extra++; });
    await tv.evaluate(() => { window.keepMe = true; });
    await page.reload();
    await page.getByRole("button", { name: "Collapse controls" }).waitFor({ timeout: 60000 });
    await page.getByRole("region", { name: "Table display" }).getByRole("status")
      .filter({ hasText: /^Live/ }).waitFor({ timeout: 15000 });
    assert.equal(extra, 0, "Reloading the DM tab must not open another screen");
    assert.equal(await tv.evaluate(() => window.keepMe), true, "The same screen document is reused");
    await tv.locator(".table-ready").waitFor();
    assert.equal(tv.isClosed(), false);
    assert.equal(context.pages().length, 2);
    assert.deepEqual(errors, []);
    console.log(engine.name(), "screen opens as a normal tab with browser-owned fullscreen, and a DM reload re-attaches.");
  } finally {
    await close();
  }
}
