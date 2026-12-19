import assert from "node:assert/strict";
import { chromium } from "playwright";
import { previewFixture } from "./preview-fixture.mjs";

// Real touch events catch native scrolling taking over a drag on the numbered
// grip. Desktop pointer and keyboard behavior is covered by table-battle.mjs.
const { BASE, newContext, close } = await previewFixture(5465, chromium);
try {
  const context = await newContext({ viewport: { width: 402, height: 840 }, isMobile: true, hasTouch: true });
  const page = await context.newPage();
  const input = await context.newCDPSession(page);
  await page.goto(BASE + "/play/dm?preview=admin.dm&world=preview-world&session=preview-game&game=history");
  const button = name => page.getByRole("button", { name, exact: true });
  await button("Battles").tap({ timeout: 60_000 });
  await button("Collapse controls").tap();
  const rail = page.getByRole("navigation", { name: "Turn order overview" });
  const handles = rail.locator("[data-grip]");
  const rows = page.locator(".battle-order [data-grip]");
  const names = () => rail.locator("button > span:last-of-type").allTextContents();
  const selected = () => page.locator(".battle-live-status strong").textContent();
  const send = (type, touchPoints) => input.send("Input.dispatchTouchEvent", { type, touchPoints });
  async function drag(from, to, cancel = false) {
    await from.scrollIntoViewIfNeeded();
    const a = await from.boundingBox();
    const b = to ? await to.boundingBox() : { x: a.x, y: 831, width: a.width, height: 0 };
    const point = f => ({
      x: Math.round((a.x + a.width / 2) * (1 - f) + (b.x + b.width / 2) * f),
      y: Math.round((a.y + a.height / 2) * (1 - f) + (b.y + b.height / 2) * f), id: 1,
    });
    await send("touchStart", [point(0)]);
    for (let i = 1; i <= 12; i++) await send("touchMove", [point(i / 12)]);
    if (!to) await page.locator(".battle-row[data-drop]").filter({ hasText: "Gascoigne" }).waitFor();
    await send(cancel ? "touchCancel" : "touchEnd", []);
    await page.locator("[data-dragging], [data-drop]").waitFor({ state: "detached" });
  }
  await drag(handles.nth(1), handles.first());
  assert.deepEqual(await names(), ["Eileen the Crow", "Cleric Beast", "Gascoigne"]);
  assert.equal(await selected(), "Cleric Beast");
  await rail.getByRole("button", { name: /Eileen/ }).tap();
  assert.equal(await selected(), "Eileen the Crow");
  await drag(rows.first(), rows.nth(1), true);
  assert.deepEqual(await names(), ["Eileen the Crow", "Cleric Beast", "Gascoigne"]);
  await drag(rows.first(), rows.nth(1));
  assert.deepEqual(await names(), ["Cleric Beast", "Eileen the Crow", "Gascoigne"]);
  await drag(rows.first(), null);
  assert.deepEqual(await names(), ["Eileen the Crow", "Gascoigne", "Cleric Beast"]);
  assert.equal(await selected(), "Eileen the Crow");
  console.log("Touch reordering, cancellation, edge scrolling and tap to jump passed.");
} finally {
  await close();
}
