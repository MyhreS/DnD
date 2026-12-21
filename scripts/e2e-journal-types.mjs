import assert from "node:assert/strict";
import { chromium, webkit } from "playwright";
import { previewFixture } from "./preview-fixture.mjs";

const entries = [
  { kind: "npc", title: "The bell keeper", notes: "Guard at the café", pinned: true },
  { kind: "scene", title: "The last toll", notes: "Bell at the café" },
  { kind: "location", title: "The harbour", notes: "Silent at dawn" },
  { kind: "plan", title: "The first voyage", notes: "Begin in the harbour" },
  { kind: "note", title: "Tide chart", notes: "Check before sunset" },
  { kind: "lore", title: "Old vows", notes: "The first keeper" },
  { kind: "npc", title: "Ada", notes: "Captain", handout: "Two bells ring" },
];

for (const engine of [chromium, webkit]) {
  const { BASE, newContext, close } = await previewFixture(5486, engine);
  try {
    const context = await newContext({ viewport: { width: 1440, height: 900 } });
    const page = await context.newPage();
    const errors = [];
    page.on("pageerror", error => errors.push(error.message));
    const button = name => page.getByRole("button", { name, exact: true });
    const list = page.getByRole("group", { name: "Journal entries", exact: true });
    const titles = () => list.locator("strong").allTextContents();
    const headings = () => list.getByRole("heading").allTextContents();
    const search = page.getByRole("searchbox", { name: "Search journal" });
    const filter = page.getByRole("combobox", { name: "Filter by entry type" });
    const shot = name => page.screenshot({ path: "screenshots/journal-types-" + engine.name() + "-" + name + ".png" });
    const importEntries = async items => {
      await button("Import").click();
      await page.getByLabel("Journal file").setInputFiles({
        name: "journal.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(items)),
      });
      await button(items.length === 1 ? "Add 1 entry" : "Add " + items.length + " entries").click();
    };

    await page.goto(BASE + "/play/dm?preview=admin.dm");
    await page.getByLabel("New campaign").fill("The Drowned Gate");
    await button("Create campaign").click();
    await button("Journal").click();
    // A new quick start must be visible after discarding the last filtered draft.
    await button("New entry").click();
    await filter.selectOption("note");
    await button("Discard").click();
    await page.getByRole("dialog").getByRole("button", { name: "Discard" }).click();
    await page.getByRole("button", { name: /^Scene / }).click();
    assert.equal(await filter.inputValue(), "");
    assert.deepEqual(await titles(), ["Untitled entry"]);
    await button("Discard").click();
    await page.getByRole("dialog").getByRole("button", { name: "Discard" }).click();
    await importEntries(entries);
    await list.waitFor();
    assert.equal(await button("Recent").getAttribute("aria-pressed"), "true");
    const recent = await titles();
    assert.equal(recent[0], "The bell keeper");
    assert.equal(recent.length, entries.length);

    await button("By type").click();
    assert.deepEqual(await headings(), ["Plans 1", "Scenes 1", "NPCs 2", "Locations 1", "Lore 1", "Notes 1"]);
    assert.deepEqual(await titles(), [
      "The first voyage", "The last toll", "The bell keeper", "Ada", "The harbour", "Old vows", "Tide chart",
    ]);
    await shot("desktop");
    const rows = list.getByRole("button");
    await rows.nth(1).press("ArrowDown");
    assert.ok(await rows.nth(2).evaluate(el => document.activeElement === el));
    await page.keyboard.press("End");
    assert.ok(await rows.last().evaluate(el => document.activeElement === el));
    await page.keyboard.press("Home");
    assert.ok(await rows.first().evaluate(el => document.activeElement === el));
    await button("Recent").click();
    assert.deepEqual(await headings(), []);
    assert.deepEqual(await titles(), recent);
    await button("By type").click();

    if (await page.evaluate(() => matchMedia("(any-pointer: fine)").matches)) {
      await filter.click();
      await page.getByRole("listbox").getByRole("option", { name: "NPCs" }).click();
    } else {
      await filter.selectOption("npc");
    }
    await search.fill("CAFE bell");
    assert.deepEqual(await titles(), ["The bell keeper"]);
    assert.deepEqual(await headings(), ["NPCs 1"]);
    await search.fill("two bells");
    assert.deepEqual(await titles(), ["Ada"]);
    await search.fill("tide");
    assert.deepEqual(await headings(), []);
    await button("Clear filters").click();
    assert.equal(await filter.inputValue(), "");
    assert.equal(await search.inputValue(), "");
    assert.equal((await titles()).length, entries.length);

    for (const [width, height] of [[980, 620], [768, 1024], [390, 844], [320, 568]]) {
      await page.setViewportSize({ width, height });
      if (await button("All entries").isVisible()) await button("All entries").click();
      await filter.selectOption("location");
      assert.deepEqual(await titles(), ["The harbour"]);
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
      assert.ok(await filter.evaluate(select => {
        const style = getComputedStyle(select);
        const ctx = document.createElement("canvas").getContext("2d");
        ctx.font = style.font;
        return select.clientWidth >= ctx.measureText(select.selectedOptions[0].label).width +
          // A themed select reserves its chevron in its padding; a native one draws its arrow outside it.
          parseFloat(style.paddingLeft) + parseFloat(style.paddingRight) + (style.appearance === "none" ? 0 : 16);
      }), "The longest filter label must fit at " + width);
      assert.ok(await page.getByRole("group", { name: "Sort journal entries" })
        .evaluate(el => el.scrollWidth <= el.clientWidth + 1), "Both sort buttons fit at " + width);
      if (width === 980 || width === 320) await shot("filtered-" + width);
      await filter.selectOption("");
      await shot(width);
    }
    await filter.selectOption("npc");
    await search.fill("bells");
    await rows.first().click();
    assert.equal(await page.getByLabel("Entry title").inputValue(), "Ada");
    await button("All entries").click();
    assert.equal(await filter.inputValue(), "npc");
    assert.equal(await search.inputValue(), "bells");
    await button("New entry").click();
    assert.equal(await page.getByRole("combobox", { name: "Entry type", exact: true }).inputValue(), "npc");
    await page.getByLabel("Entry title").fill("Dockmaster");
    await button("All entries").click();
    assert.equal(await search.inputValue(), "");
    assert.deepEqual(await headings(), ["NPCs 3"]);
    await button("Sessions").click();
    await button("Journal").click();
    assert.equal(await filter.inputValue(), "npc");
    await importEntries([{ title: "New plan", kind: "plan", notes: "" }]);
    await button("All entries").click();
    assert.equal(await filter.inputValue(), "");
    assert.ok((await titles()).includes("Dockmaster"));
    assert.ok((await titles()).includes("New plan"));
    assert.deepEqual(errors, []);
    console.log(engine.name(), "passed journal filtering, grouping, navigation, drafts and imports.");
  } finally {
    await close();
  }
}
