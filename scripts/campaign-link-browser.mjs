import assert from "node:assert/strict";
import { chromium } from "playwright";
import { previewFixture } from "./preview-fixture.mjs";

// Use the emulator's Google provider. The live popup needs third-party
// scripts, and this fixture blocks all traffic beyond the local emulators.
export async function campaignLinkBrowser({ db, owner, player, title, origin, marker, signedOut }) {
  assert.equal(process.env.GCLOUD_PROJECT, "demo-protected");
  assert.equal(process.env.FIREBASE_AUTH_EMULATOR_HOST, "127.0.0.1:9099");
  assert.equal(origin, "https://fixture-secure.web.app");
  const { BASE, newContext, close } = await previewFixture(5462, chromium, true);
  async function play(user, isOwner) {
    const context = await newContext({ viewport: { width: isOwner ? 1280 : 390, height: 800 } });
    // WebChannel can run this connectivity probe when a listener closes.
    await context.route("https://www.google.com/images/cleardot.gif*", route => route.abort());
    context.setDefaultTimeout(20000);
    const profile = db.doc("users/" + user.uid);
    await profile.set({ email: user.email, firstName: "Sample", lastName: "Keeper" });
    if (!isOwner) await profile.collection("worlds").add({ name: title, createdAt: new Date() });
    const page = await context.newPage();
    const errors = [];
    page.on("pageerror", () => errors.push("page error"));
    page.on("console", message => { if (message.text().includes(marker)) errors.push("console"); });
    await page.goto(BASE);
    await page.getByRole("button", { name: /Sign in with Google/ }).waitFor();
    await page.evaluate(async googleToken => {
      const { auth } = await import(new URL("/src/lib/firebase.ts", location.origin).href);
      const sdk = performance.getEntriesByType("resource").find(e => e.name.split("?")[0].endsWith("/firebase_auth.js"));
      if (!sdk || new URL(sdk.name).origin !== location.origin || auth.app.options.projectId !== "demo-protected" ||
          auth.emulatorConfig?.host !== "127.0.0.1" || auth.emulatorConfig?.port !== 9099) throw new Error("Use local Auth only.");
      const { signInWithCredential, GoogleAuthProvider } = await import(sdk.name);
      await signInWithCredential(auth, GoogleAuthProvider.credential(googleToken));
    }, user.googleToken);
    const response = page.waitForResponse(r => r.url().endsWith("/getCampaignCompanion") && r.request().method() === "POST");
    await page.getByRole("link", { name: /as DM/i }).click();
    const found = await response;
    assert.equal(found.status(), 200);
    assert.match(found.headers()["cache-control"], /no-store/);
    assert.equal((await found.json()).result.available, isOwner);
    await page.getByRole("link", { name: title }).click();
    await page.getByRole("button", { name: "New session" }).waitFor();
    const link = page.getByRole("link", { name: /Private collection/ });
    assert.ok(!(await page.content()).includes(marker));
    if (!isOwner) {
      assert.equal(await link.count(), 0);
      assert.ok(!(await page.content()).includes(origin));
    } else {
      await link.waitFor();
      assert.equal(await link.getAttribute("href"), origin + "/#campaign");
      await page.getByRole("navigation", { name: "Prepare your first session" }).waitFor();
      if (!process.env.CI) await page.screenshot({ path: "screenshots/desk-collection.png" });
      const chapter = name => page.getByRole("navigation", { name: "Campaign chapters" }).getByRole("button", { name }).click();
      await chapter("Display");
      const cue = "The bell stops.";
      await page.getByLabel("Handout text").fill(cue);
      const screen = context.waitForEvent("page");
      await page.getByRole("button", { name: "Show handout" }).click();
      const tv = await screen;
      await tv.getByText(cue, { exact: true }).waitFor();
      await page.bringToFront();
      await chapter("Journal");
      for (const width of [980, 1024, 1141, 1280]) {
        await page.setViewportSize({ width, height: 800 });
        assert.ok(await page.evaluate(() => document.querySelector(".desk-bar").scrollWidth <= document.querySelector(".desk-bar").clientWidth + 1));
      }
      await context.route(origin + "/**", route => route.fulfill({ contentType: "text/html", body: "<title>Fixture only</title>" }));
      const opened = context.waitForEvent("page");
      await link.click();
      const receiver = await opened;
      await receiver.waitForURL(origin + "/#campaign");
      assert.ok(await receiver.evaluate(() => !window.opener && !document.referrer));
      assert.equal((await tv.locator("body").innerText()).trim(), cue);
      assert.ok(!(await tv.content()).includes(origin));
      await receiver.close();
      await page.bringToFront();
      await tv.close();
      await chapter("Sessions");
      await page.setViewportSize({ width: 320, height: 568 });
      await link.waitFor();
      if (!process.env.CI) await page.screenshot({ path: "screenshots/desk-collection-mobile.png", fullPage: true });
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      await context.setOffline(true);
      await link.waitFor({ state: "detached" });
      await context.setOffline(false);
      await link.waitFor();
      await page.getByRole("link", { name: /Campaigns/ }).click();
      await page.getByLabel("New campaign").fill("Different realm");
      await page.getByRole("button", { name: "Create campaign" }).click();
      await page.getByRole("heading", { name: "Different realm" }).waitFor();
      assert.equal(await link.count(), 0);
    }
    await page.getByRole("link", { name: /Campaigns/ }).click();
    await page.getByRole("link", { name: "Back" }).click();
    await page.getByRole("link", { name: "Settings" }).click();
    await page.waitForURL(BASE + "/profile");
    // No custom claim. The app must still revoke the separate session
    // after losing all in-memory state and loading Settings directly.
    await page.reload();
    const logout = page.getByRole("button", { name: "Log out", exact: true });
    if (isOwner) {
      const url = "**/revokePrivateWorkspaceSessions";
      const fail = route => route.abort("internetdisconnected");
      await context.route(url, fail);
      await logout.click();
      await page.getByRole("alert").filter({ hasText: "Could not log out" }).waitFor();
      assert.ok(await logout.isEnabled(), "Failed lock must offer a retry without discarding the sign-in");
      await context.unroute(url, fail);
    }
    await logout.click();
    await page.getByRole("button", { name: /Sign in with Google/ }).waitFor();
    await signedOut(isOwner);
    assert.deepEqual(errors, []);
    await context.close();
  }
  try {
    await play(player, false);
    await play(owner, true);
    console.log("Demo Google sign-in, campaign isolation, separate windows, offline clearing, logout after reload and lock retry passed.");
  } finally {
    await close();
  }
}
