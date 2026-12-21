// A dark session screen shows the hall in the player's session panel: the
// seated Hunters standing in the gathering painting, not an empty box.
// Checks the desktop panel (1440×900, 1024×768) and the phone tile, and that
// the expanded screen opens centred over the whole window, not the panel.
import assert from "node:assert/strict";
import { devices } from "playwright";
import { previewFixture } from "./preview-fixture.mjs";

const button = (root, name) => root.getByRole("button", { name, exact: true });

/** Expands the screen: centred in the viewport (±2px), inside it, focus held
 * in it; Escape minimizes it and hands focus back to the expand button. */
async function expanded(page, tile, name) {
  const expand = button(tile, "Expand session screen");
  await expand.click();
  const minimize = button(tile, "Minimize session screen");
  await minimize.waitFor();
  await page.waitForTimeout(400);
  const view = page.viewportSize();
  const box = await tile.boundingBox();
  assert.ok(box, "The expanded screen has a box");
  assert.ok(Math.abs(box.x + box.width / 2 - view.width / 2) <= 2, `Centred across at ${name}: ${JSON.stringify(box)}`);
  assert.ok(Math.abs(box.y + box.height / 2 - view.height / 2) <= 2, `Centred down at ${name}: ${JSON.stringify(box)}`);
  assert.ok(box.x >= 0 && box.y >= 0 && box.x + box.width <= view.width && box.y + box.height <= view.height,
    `Inside the window at ${name}`);
  // Nearly the whole window (96% × 94%), with a margin left for the backdrop.
  assert.ok(box.width <= view.width * .96 + 1 && box.height <= view.height * .94 + 1, `Fits the window at ${name}`);
  assert.ok(box.width >= view.width * .9 && box.height >= view.height * .85, `Fills most of the window at ${name}`);
  assert.ok(await tile.evaluate(node => node.contains(document.activeElement)), "Focus moves into the screen");
  await page.screenshot({ path: `screenshots/session-screen-lobby-${name}-expanded.png` });
  await page.keyboard.press("Escape");
  await button(tile, "Expand session screen").waitFor();
  assert.ok(await expand.evaluate(node => node === document.activeElement), "Focus returns to the expand button");
}
const { BASE, newContext, close } = await previewFixture(5234);
const errors = [];
try {
  for (const [name, options] of [
    ["1440x900", { viewport: { width: 1440, height: 900 } }],
    ["1024x768", { viewport: { width: 1024, height: 768 } }],
    ["iphone15", devices["iPhone 15"]],
  ]) {
    const context = await newContext(options);
    const page = await context.newPage();
    page.on("pageerror", error => errors.push(error.message));
    await page.goto(BASE + "/play/hunter/games?preview=user.player&game=live&campaign=sample");
    const toggle = button(page, "Session screen");
    await toggle.waitFor({ timeout: 60_000 });
    await toggle.click();
    const tile = page.getByRole("region", { name: "Session screen" });
    const hall = tile.locator(".session-screen-lobby");
    await hall.waitFor();
    assert.equal(await tile.getByText("The session screen is dark").count(), 0, "A dark screen shows the hall");
    assert.equal(await tile.getByRole("status").first().innerText(), "Hall");
    await hall.locator(".desk-session-screen-hall i").first().waitFor();
    const box = await hall.boundingBox();
    assert.ok(box && box.width > 150 && box.height > 80, "The hall fills the frame");
    await page.waitForTimeout(400);
    await page.screenshot({ path: `screenshots/session-screen-lobby-${name}.png` });
    await expanded(page, tile, name);
    await context.close();
  }
  assert.deepEqual(errors, []);
  console.log("Session screen lobby e2e passed.");
} finally {
  await close();
}
