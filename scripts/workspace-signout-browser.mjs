import assert from "node:assert/strict";
import { chromium } from "playwright";
import { previewFixture } from "./preview-fixture.mjs";

// Use the emulator's Google provider. The live popup needs third-party
// scripts, and this fixture blocks all traffic beyond the local emulators.
export async function workspaceSignoutBrowser({ db, owner, player, origin, signedOut }) {
  assert.equal(process.env.GCLOUD_PROJECT, "demo-protected");
  assert.equal(process.env.FIREBASE_AUTH_EMULATOR_HOST, "127.0.0.1:9099");
  assert.equal(origin, "https://fixture-secure.web.app");
  const { BASE, newContext, close } = await previewFixture(5462, chromium, true);
  async function play(user, isOwner) {
    const context = await newContext({ viewport: { width: isOwner ? 1280 : 390, height: 800 } });
    const profile = db.doc("users/" + user.uid);
    await profile.set({ email: user.email, firstName: "Sample", lastName: "Keeper" });
    const worlds = profile.collection("worlds");
    assert.equal((await worlds.get()).size, 0);
    const page = await context.newPage();
    const errors = [];
    page.on("pageerror", () => errors.push("page error"));
    page.on("request", request => {
      const url = new URL(request.url());
      if (url.origin === origin || url.pathname.endsWith("/getPrivateWorkspaceAccess") ||
          url.pathname.endsWith("/getCampaignCompanion") ||
          url.pathname.includes("/api/book/")) errors.push("Unexpected workspace request");
    });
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
    const play = page.getByRole("link", { name: /as DM/i });
    await play.waitFor();
    assert.equal(await page.locator(`a[href^="${origin}"]`).count(), 0, "The main menu has no workspace shortcut");
    await play.click();
    const campaignName = page.getByRole("textbox", { name: "New campaign", exact: true });
    await campaignName.waitFor();
    assert.equal(await page.getByRole("navigation", { name: "Saved campaigns" }).count(), 0);
    assert.equal((await worlds.get()).size, 0, "Opening the library cannot provision a campaign");
    const title = "The quiet shore";
    await campaignName.fill(title);
    await page.getByRole("button", { name: "Create campaign" }).click();
    // One account already runs a session elsewhere. Both can prepare a campaign.
    await page.getByRole("heading", { name: title, exact: true }).waitFor();
    await page.reload();
    const sessions = page.getByRole("navigation", { name: "Saved sessions" });
    await sessions.getByText("No sessions yet.", { exact: true }).waitFor();
    assert.equal(await sessions.getByRole("button").count(), 0);
    await page.getByRole("complementary", { name: "Presentation controls" }).waitFor();
    const checkDesk = async () => {
      assert.doesNotMatch(await page.locator("body").innerText(), /Private collection|Bring over my workspace|Copy and verify/);
      assert.ok(!(await page.content()).includes(origin));
    };
    await checkDesk();
    const chapters = page.getByRole("navigation", { name: "Campaign chapters" });
    await chapters.getByRole("button", { name: "Journal" }).click();
    await checkDesk();
    const saved = await worlds.get();
    assert.equal(saved.size, 1);
    assert.equal(saved.docs[0].get("name"), title);
    assert.deepEqual(await saved.docs[0].ref.listCollections(), []);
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
    console.log("Empty campaigns, independent workspaces, logout after reload and lock retry passed.");
  } finally {
    await close();
  }
}
