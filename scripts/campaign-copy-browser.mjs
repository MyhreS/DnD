import assert from "node:assert/strict";
import { chromium } from "playwright";

// Exercise the production entry bundle with a session established by the
// emulator's Google + password flow. Every browser request is intercepted.
export async function campaignCopyBrowser({ origin, call, cookie, title, finish, marker }) {
  assert.equal(origin, "https://fixture-secure.web.app");
  assert.equal(process.env.GCLOUD_PROJECT, "demo-protected");
  const browser = await chromium.launch({ headless: true, executablePath: process.env.CHROME_PATH || undefined });
  const context = await browser.newContext({ serviceWorkers: "block", viewport: { width: 1024, height: 650 } });
  context.setDefaultTimeout(9000);
  let leaks = 0;
  let outside = 0;
  let unexpected = 0;
  let copied = false;
  let offline = false;
  try {
    const [name, value] = cookie.split("=");
    await context.addCookies([{ name, value, url: origin + "/", secure: true, httpOnly: true, sameSite: "Strict" }]);
    await context.route("**/*", async route => {
      const request = route.request(), url = new URL(request.url());
      if (url.origin !== origin) { outside++; return route.abort(); }
      if (offline) return route.abort("internetdisconnected");
      if (url.href.includes(marker)) leaks++;
      const headers = await request.allHeaders();
      const forward = {};
      for (const key of ["Content-Type", "X-Workspace-Action", "If-Match", "Origin"]) {
        if (key.toLowerCase() in headers) forward[key] = headers[key.toLowerCase()];
      }
      const options = { method: request.method(), body: request.postData() ? request.postDataJSON() : undefined,
        cookie: headers.cookie, headers: forward };
      const path = url.pathname + url.search;
      const duplicate = path === "/api/book/copy" && !copied;
      if (duplicate) copied = true;
      const [response] = await Promise.all([call(path, options), duplicate && finish()]);
      const body = Buffer.from(await response.arrayBuffer());
      if (body.includes(Buffer.from(marker)) && !["/api/book/state", "/book/"].includes(path)) leaks++;
      const safeHeaders = {};
      for (const key of ["cache-control", "content-type", "content-security-policy", "referrer-policy",
        "x-robots-tag", "x-content-type-options", "cross-origin-opener-policy", "permissions-policy", "set-cookie"]) {
        const header = response.headers.get(key);
        if (header) safeHeaders[key] = header;
      }
      await route.fulfill({ status: response.status, headers: safeHeaders, body }).catch(() => {});
    });
    const page = await context.newPage();
    page.on("console", message => { if (message.text().includes(marker)) leaks++; });
    page.on("pageerror", () => { unexpected++; });
    await page.goto(origin + "/#campaign");
    await page.getByRole("heading", { name: title }).waitFor();
    const action = page.getByRole("button", { name: "Copy and verify" });
    await action.waitFor();
    if (!process.env.CI) await page.screenshot({ path: "screenshots/desk-consent.png" });
    assert.equal(copied, false, "Opening the campaign cannot authorize a copy");
    const copyResponse = page.waitForResponse(origin + "/api/book/copy");
    await action.click();
    assert.equal((await copyResponse).status(), 200);
    await page.getByRole("link", { name: "Open campaign tools" }).waitFor();
    assert.ok(copied);
    await page.getByRole("button", { name: "Browse saved reference edits" }).click();
    await page.getByText("Aster", { exact: true }).waitFor();
    await page.getByLabel("Search saved edits").fill("No such item");
    await page.getByText("No saved edits match your search.").waitFor();
    await page.getByLabel("Search saved edits").fill("Shell");
    assert.equal(await page.getByText("Aster", { exact: true }).isVisible(), false);
    await page.getByText("Shell", { exact: true }).waitFor();
    await page.setViewportSize({ width: 320, height: 568 });
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    assert.ok(await page.evaluate(() => document.querySelector("body > button").getBoundingClientRect().bottom <=
      document.querySelector("main").getBoundingClientRect().top));
    if (!process.env.CI) await page.screenshot({ path: "screenshots/desk-saved.png", fullPage: true });
    await page.getByRole("link", { name: "Open campaign tools" }).click();
    await page.waitForFunction(() => window.protectedWorkspace && window.fixture && document.documentElement.style.visibility === "visible");
    assert.equal(await page.evaluate(() => window.fixture[1]), "/api/book/state");
    assert.ok(await page.evaluate(() => fetch("/api/state").then(() => false, () => true)),
      "Copied tools must not use the original save endpoint");
    assert.ok((await page.locator("body").innerText()).includes(marker));
    assert.ok(await page.evaluate(async m => {
      const stores = [localStorage, sessionStorage];
      return !stores.some(store => JSON.stringify(store).includes(m)) && (await caches.keys()).length === 0 &&
        (await indexedDB.databases()).every(db => !db.name?.includes(m)) && !location.href.includes(m);
    }, marker));
    const blocked = page.waitForRequest(origin + "/");
    offline = true;
    await context.setOffline(true);
    await blocked;
    await context.clearCookies();
    offline = false;
    await context.setOffline(false);
    const denied = await page.goto(origin + "/book/");
    assert.equal(denied.status(), 404);
    assert.ok(!(await page.content()).includes(marker));
    await page.goBack({ waitUntil: "domcontentloaded" }).catch(() => {});
    assert.ok(!(await page.content()).includes(marker));
    assert.equal(leaks, 0);
    assert.equal(outside, 0);
    assert.equal(unexpected, 0);
  } finally {
    await browser.close();
  }
  console.log("Protected browser passed password-session handoff, explicit consent, private reading, offline and signed-out cache checks.");
}
