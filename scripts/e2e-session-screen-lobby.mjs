// A dark session screen shows the hall in the player's session panel: the
// seated Hunters standing in the gathering painting, not an empty box.
// Checks the desktop panel (1440×900, 1024×768) and the phone tile.
import assert from "node:assert/strict";
import { devices } from "playwright";
import { previewFixture } from "./preview-fixture.mjs";

const button = (root, name) => root.getByRole("button", { name, exact: true });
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
    await context.close();
  }
  assert.deepEqual(errors, []);
  console.log("Session screen lobby e2e passed.");
} finally {
  await close();
}
