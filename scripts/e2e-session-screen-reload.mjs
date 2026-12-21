// Whatever the DM put on the session screen survives a reload: of the TV tab,
// of the DM's workshop tab (a plain refresh and the app-update reload), and of
// both at once. Covers the battle, a handout, and the DM's explicit "clear".
// A player who reloads mid-battle gets the battle tile back too.
import assert from "node:assert/strict";
import { chromium, webkit } from "playwright";
import { previewFixture } from "./preview-fixture.mjs";

const button = (root, name) => root.getByRole("button", { name, exact: true });
const deskUrl = "/play/dm?preview=admin.dm&world=preview-world&session=preview-game&game=history";

for (const engine of [chromium, webkit]) {
const { BASE, newContext, close } = await previewFixture(5236, engine);
const errors = [];
try {
  const context = await newContext({ viewport: { width: 1280, height: 720 } });
  context.on("page", page => page.on("pageerror", error => errors.push(error.message)));
  let page = await context.newPage();
  await page.goto(BASE + deskUrl);
  await button(page, "Collapse controls").waitFor({ timeout: 60_000 });
  const opened = context.waitForEvent("page");
  await button(page, "Open session screen").click();
  let screen = await opened;
  await screen.locator(".table-ready").waitFor();
  await button(page, "Show battle on session screen").click();
  await screen.locator(".table-battle").waitFor();

  const deskReady = async () => {
    await button(page, "Collapse controls").waitFor({ timeout: 60_000 });
  };
  const expectBattle = async (label) => {
    await screen.locator(".table-battle").waitFor({ timeout: 15_000 })
      .catch(() => { throw new Error(label + ": the battle is gone from the session screen"); });
    assert.equal(await screen.locator(".table-ready").count(), 0, label + ": hall shown over the battle");
    assert.equal(screen.isClosed(), false);
    assert.equal(context.pages().length, 2, label + ": no extra screen window");
  };

  // WebKit: one click opens the screen again with what was on it; the old
  // tab retires, so there is never a second screen.
  const reopen = async () => {
    const button = page.getByRole("button", { name: "Reopen session screen", exact: true }).first();
    await button.waitFor({ timeout: 15_000 });
    await page.screenshot({ path: "screenshots/session-screen-reopen-notice-1280x720.png" });
    let extra = null;
    const watch = next => { extra = next; };
    context.on("page", watch);
    await button.click();
    await page.waitForTimeout(1000);
    context.off("page", watch);
    if (extra) screen = extra;
    console.log(engine.name(), extra ? "reopened in a new tab" : "reattached the same tab");
  };

  // (a) The TV tab reloads (a refresh, a crash recovery).
  await screen.reload();
  await expectBattle("Session screen reload");

  // (b) The DM's tab reloads.
  await page.reload();
  await deskReady();
  await expectBattle("DM reload");

  // (c) Both reload at once. WebKit drops the screen's opener with the DM
  // page, so the browser will not hand the window back without a click:
  // the desk says so, and reopening brings the battle straight back.
  await Promise.all([page.reload(), screen.reload()]);
  await deskReady();
  if (engine === webkit) await reopen();
  await expectBattle("Both reloaded");

  // (d) A new deploy: the PWA update reload, the same path the update pill
  // and the idle auto-update take.
  await page.evaluate(async href => (await import(href)).usePwaUpdate.getState().update(),
    new URL("/src/app/pwaUpdates.ts", BASE).href);
  await page.waitForEvent("load");
  await deskReady();
  await expectBattle("App update reload");
  await screen.screenshot({ path: "screenshots/session-screen-reload-battle-1280x720.png" });

  // A handout comes back as well.
  await button(page, "Handout").click();
  const text = "The bells of the Cathedral Ward ring thrice.";
  await page.getByRole("textbox", { name: "Handout text" }).fill(text);
  await button(page, "Show handout").click();
  await screen.getByText(text).waitFor();
  await page.reload();
  await deskReady();
  await screen.getByText(text).waitFor({ timeout: 15_000 });
  await screen.reload();
  if (engine === webkit) await reopen();
  await screen.getByText(text).waitFor({ timeout: 15_000 });

  // An explicit clear stays cleared, even while a battle runs.
  await button(page, "Session screen").first().click();
  await button(page, "Clear session screen").click();
  await screen.locator(".table-ready").waitFor();
  await page.reload();
  await deskReady();
  await screen.waitForTimeout(1500);
  assert.equal(await screen.locator(".table-battle").count(), 0, "A cleared screen must not jump back to the battle");
  await screen.locator(".table-ready").waitFor();

  // The player's tile after a player reload.
  const player = await context.newPage();
  await player.setViewportSize({ width: 1440, height: 900 });
  await player.goto(BASE + "/play/hunter/games?preview=user.player&game=battle&campaign=sample");
  const toggle = () => button(player, "Session screen");
  await toggle().waitFor({ timeout: 60_000 });
  await toggle().click();
  const tile = player.getByRole("region", { name: "Session screen" });
  await tile.locator(".table-battle").waitFor();
  await player.reload();
  await toggle().waitFor({ timeout: 60_000 });
  if (!await tile.isVisible()) await toggle().click();
  await tile.locator(".table-battle").waitFor({ timeout: 15_000 });

  assert.deepEqual(errors, []);
  console.log(engine.name(), "session screen restores the battle, a handout and a clear after every reload.");
} finally {
  await close();
}
}
