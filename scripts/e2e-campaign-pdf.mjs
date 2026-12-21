import assert from "node:assert/strict";
import { chromium, webkit } from "playwright";
import { previewFixture } from "./preview-fixture.mjs";

// Generate a small, searchable book entirely in memory. No real documents,
// Firebase account or external PDF service are involved.
async function sample(context) {
  const page = await context.newPage();
  try {
    await page.setContent(`<style>
      @page { size: 440px 580px; margin: 44px }
      body { font: 18px/1.4 Georgia, serif; color: #282018 }
      h1 { border-bottom: 2px solid #af8844; padding-bottom: 14px }
      section + section { break-before: page }
    </style>
    <section><h1>Harbour guide</h1><p>The lantern burns each evening at dusk.</p></section>
    <section><h1>Tide tables</h1><p>The ferry departs at noon.</p></section>
    <section><h1>Night watch</h1><p>Relight the lantern at midnight.</p></section>`);
    return await page.pdf({ preferCSSPageSize: true });
  } finally {
    await page.close();
  }
}

let pdf;
for (const engine of [chromium, webkit]) {
  const { BASE, newContext, close } = await previewFixture(5453, engine);
  try {
    const context = await newContext({ viewport: { width: 1280, height: 800 } });
    pdf ??= await sample(context);
    const page = await context.newPage();
    const errors = [];
    page.on("pageerror", error => errors.push(error.message));
    const button = name => page.getByRole("button", { name, exact: true });
    const click = name => button(name).click();
    const rendered = number => page.getByRole("region", { name: "Page " + number + " of 3" }).locator("canvas").waitFor();
    const shot = async name => {
      if (engine === chromium) await page.screenshot({ path: "screenshots/cs-pdf-" + name + ".png" });
    };
    await page.goto(BASE + "/play/dm?preview=admin.dm&world=preview-world");
    await button("Open session screen").waitFor({ timeout: 60000 });
    const popup = context.waitForEvent("page");
    await click("Open session screen");
    const sessionScreen = await popup;
    await click("Media");
    const upload = page.getByLabel("Choose media files");
    await upload.setInputFiles({ name: "Harbour guide.pdf", mimeType: "application/pdf", buffer: pdf });
    await click("PDFs");
    await page.getByRole("button", { name: /Harbour guide/ }).click();
    await rendered(1);
    assert.equal(await button("Show on session screen").count(), 0);
    assert.ok(await button("Previous page").isDisabled());
    const link = page.getByRole("link", { name: "Download PDF" });
    assert.equal(await link.getAttribute("download"), "Harbour guide.pdf");
    assert.deepEqual(await link.evaluate(async el => Array.from(new Uint8Array(await (await fetch(el.href)).arrayBuffer()))), [...pdf]);
    await shot("desktop");
    await click("Next page");
    await rendered(2);
    const jump = page.getByLabel("Go to page");
    await jump.fill("3");
    await jump.press("Enter");
    await rendered(3);
    assert.ok(await button("Next page").isDisabled());
    await click("Previous page");
    await rendered(2);
    await click("Zoom in");
    await page.waitForFunction(() => document.querySelector(".pdf-scroll canvas").offsetWidth > document.querySelector(".pdf-scroll").clientWidth);
    await click("Fit width");
    await page.waitForFunction(() => document.querySelector(".pdf-scroll canvas").offsetWidth === document.querySelector(".pdf-scroll").clientWidth);
    await click("Expand PDF");
    await rendered(2);
    const search = page.getByRole("searchbox", { name: "Find in PDF" });
    await search.fill("LANTERN");
    await search.press("Enter");
    await rendered(3);
    await click("Next matching page");
    await rendered(1);
    await click("Previous matching page");
    await rendered(3);
    await search.fill("forest");
    await search.press("Enter");
    await page.getByText("No matching text").waitFor();
    await shot("expanded");
    for (const [width, height] of [[390, 844], [320, 568], [844, 390], [980, 540]]) {
      await page.setViewportSize({ width, height });
      await page.waitForFunction(() => document.querySelector(".pdf-scroll canvas").offsetWidth === document.querySelector(".pdf-scroll").clientWidth);
      const fits = await page.locator(".pdf-dialog").evaluate(el =>
        el.clientWidth >= el.scrollWidth && el.scrollHeight <= el.clientHeight + 1 && el.querySelector(".pdf-scroll").clientHeight > 140);
      assert.ok(fits, "Expanded reader should fit " + width + "×" + height);
      await shot(String(width));
    }
    await page.setViewportSize({ width: 390, height: 844 });
    await click("Close");
    await rendered(3);
    await shot("phone");
    await click("Expand PDF");
    await rendered(3);
    await page.keyboard.press("Escape");
    await page.getByRole("dialog").waitFor({ state: "hidden" });
    await rendered(3);
    await click("Back to files");
    assert.doesNotMatch(await sessionScreen.content(), /Harbour guide|lantern|Night watch|pdf-reader/);
    await upload.setInputFiles({ name: "Broken.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF-1.7\ninvalid\n%%EOF\n") });
    await page.getByRole("button", { name: /Broken/ }).click();
    await page.getByText(/Couldn’t read this PDF/).waitFor();
    await link.waitFor();
    await click("Back to files");
    await page.getByRole("button", { name: /Harbour guide/ }).click();
    await rendered(1);
    assert.deepEqual(errors, []);
    console.log(engine.name(), "PDF preview, search, page controls, zoom, screen sizes, recovery and session screen isolation passed.");
  } finally {
    await close();
  }
}
