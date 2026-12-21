// Exercise the library and its session screen shortcuts with in-memory fixtures only.
import assert from "node:assert/strict";
import { chromium, webkit } from "playwright";
import { previewFixture } from "./preview-fixture.mjs";
import { film, silence } from "./campaign-media-fixtures.mjs";

let guide;
for (const engine of [chromium, webkit]) {
  const { BASE, newContext, close } = await previewFixture(5873, engine);
  try {
    const context = await newContext({ viewport: { width: 1440, height: 900 } });
    const errors = [];
    context.on("page", page => page.on("pageerror", error => errors.push(error.message)));
    const page = await context.newPage();
    await page.setContent("<h1>Harbour guide</h1>");
    guide ??= await page.pdf();
    await page.setContent("<h1>Ferry crossing</h1>");
    const chart = await page.screenshot({ clip: { x: 0, y: 0, width: 320, height: 160 } });
    const button = name => page.getByRole("button", { name, exact: true });
    const click = name => button(name).click();
    const shot = async name => {
      await page.screenshot({ path: "screenshots/cs-media-types-" + engine.name() + "-" + name + ".png" });
    };
    async function size(width, height, name = width) {
      await page.setViewportSize({ width, height });
      await search.scrollIntoViewIfNeeded();
      assert.ok(await page.locator(".media-find").evaluate(el =>
        el.scrollWidth <= el.clientWidth + 1 && document.documentElement.scrollWidth <= innerWidth));
      await shot(name);
    }
    const files = page.getByRole("group", { name: "Media files" });
    const titles = () => files.getByRole("button", { name: /^Open / }).evaluateAll(rows =>
      rows.map(row => row.getAttribute("aria-label").slice(5)));
    const headings = () => files.getByRole("heading").allTextContents();
    const search = page.getByRole("searchbox", { name: "Search media" });
    const folder = page.getByLabel("Media folder");
    const upload = page.getByLabel("Choose media files");

    await page.goto(BASE + "/play/dm?preview=admin.dm&world=preview-world");
    await button("Open session screen").waitFor({ timeout: 60000 });
    const popup = context.waitForEvent("page");
    await click("Open session screen");
    const sessionScreen = await popup;
    await click("Media");
    await upload.setInputFiles([
      silence(), { name: "Harbour guide.pdf", mimeType: "application/pdf", buffer: guide },
      { name: "Harbour chart.png", mimeType: "image/png", buffer: chart }, await film(page),
    ]);
    await page.getByText("4 files added.").waitFor();
    await upload.setInputFiles({ ...silence(), name: "Harbour bells.wav" });
    await page.getByText("File added.").waitFor();
    await click("Dismiss");
    const recent = await titles();
    assert.equal(recent[0], "Harbour bells");
    assert.equal(await button("Recent").getAttribute("aria-pressed"), "true");
    assert.deepEqual(await headings(), []);

    await size(320, 568, "no-folders");
    await page.setViewportSize({ width: 1440, height: 900 });
    await click("By type");
    const groups = ["Images 1", "Audio 2", "Videos 1", "PDFs 1"];
    assert.deepEqual(await headings(), groups);
    assert.deepEqual(await titles(), ["Harbour chart", "Harbour bells", "Private-cue", "Hidden-storm", "Harbour guide"]);
    const pdf = files.getByRole("group", { name: "Harbour guide" });
    assert.equal(await pdf.getByRole("button", { name: /^(Show|Play)/ }).count(), 0);
    await click("Open Harbour bells");
    await click("Recent");
    await button("Back to files").waitFor();
    assert.deepEqual(await titles(), recent);
    await click("By type");
    await click("Organize");
    await page.getByLabel("Folder", { exact: true }).fill("The docks");
    await click("Save changes");
    await folder.waitFor();
    await shot("preview");
    await click("Back to files");
    assert.equal(await sessionScreen.locator("img,video,audio").count(), 0);
    for (const [width, height] of [[1440, 900], [1024, 600], [393, 852], [320, 568]]) await size(width, height);
    await page.setViewportSize({ width: 393, height: 852 });
    await search.fill("HARBOUR");
    assert.deepEqual(await headings(), ["Images 1", "Audio 1", "PDFs 1"]);
    await page.getByRole("group", { name: "Filter media" }).getByRole("button", { name: "Audio" }).click();
    assert.deepEqual(await titles(), ["Harbour bells"]);
    await folder.selectOption({ label: "The docks" });
    await search.clear();
    assert.deepEqual(await titles(), ["Harbour bells"]);
    await search.fill("docks");
    assert.deepEqual(await titles(), ["Harbour bells"]);
    await shot("filtered");
    await click("Videos");
    assert.deepEqual(await headings(), []);
    await click("Clear filters");
    assert.deepEqual(await headings(), groups);
    assert.equal(await folder.inputValue(), "");
    assert.equal(await search.inputValue(), "");
    await click("Recent");
    assert.deepEqual(await titles(), recent);

    await click("By type");
    await click("Images");
    await click("Open Harbour chart");
    await page.getByRole("region", { name: "Private preview" }).locator("img").waitFor();
    assert.equal(await sessionScreen.locator("img,video,audio").count(), 0);
    await click("Back to files");
    assert.deepEqual(await headings(), ["Images 1"]);
    await click("Show image now");
    await sessionScreen.waitForFunction(() => document.querySelector("img")?.naturalWidth === 320);
    await click("Videos");
    await click("Play video now");
    await sessionScreen.waitForFunction(() => document.querySelector("video")?.videoWidth === 128);
    assert.doesNotMatch(await sessionScreen.content(), /Harbour guide|Harbour chart|The docks|Hidden-storm/);
    assert.deepEqual(errors, []);
    console.log(engine.name(), "media sorting, type, search and folder filters, preview and session screen actions passed.");
  } finally {
    await close();
  }
}
