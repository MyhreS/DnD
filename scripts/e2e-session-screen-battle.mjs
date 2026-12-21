// The public battle on the session screen, in an isolated preview: two
// Hunters and two enemies, one the DM hid (with a condition), one with default
// public stats, Bloodied, with HP and AC shown. Checks the TV at 1920×1080 and 1280×720 and the
// player's session-screen tile at 1440×900, and that hidden HP never shows.
// Then, in Chromium and WebKit, a roster of long enemy names: the header never
// overlaps the initiative order or leaves the stage, on the TV and expanded.
import assert from "node:assert/strict";
import { chromium, devices, webkit } from "playwright";
import { previewFixture } from "./preview-fixture.mjs";

const button = (root, name) => root.getByRole("button", { name, exact: true });
const hiddenHp = 137;

/** Replace the preview battle with the test roster. */
async function seed(page, { houndHp = 8, beastHp = 41, beastProne = false } = {}) {
  await page.evaluate(async ({ hiddenHp, houndHp, beastHp, beastProne }) => {
    const { useCombatStore } = await import(new URL("/src/features/play/store/combatStore.ts", location.origin).href);
    const { playerRow } = await import(new URL("/src/features/campaignDesk/battles/lib/battle.ts", location.origin).href);
    const { combatants, _publicView: publicView } = useCombatStore.getState();
    const eileen = combatants.find(c => c.name === "Eileen the Crow");
    const gascoigne = combatants.find(c => c.name === "Gascoigne");
    const now = Date.now();
    // A player's store holds sanitized rows, as the battleView projection does.
    const rows = [
      { ...combatants.find(c => c.name === "Cleric Beast"), maxHp: hiddenHp, currentHp: beastHp, tempHp: 0,
        hideHp: true, hideStats: true, defeated: false,
        conditions: beastProne ? ["poisoned", "prone"] : ["poisoned"], conditionSince: { poisoned: 1, prone: 2 } },
      { ...eileen, conditions: ["frightened"], conditionSince: { frightened: 2 } },
      { id: "e2e-hound", kind: "monster", name: "Grave Hound", characterId: null, initiative: 14, ac: 12, maxHp: 18,
        currentHp: houndHp, tempHp: 0, conditions: [], conditionSince: {}, note: "Bites ankles", createdAt: now },
      { ...gascoigne, conditions: [] },
    ];
    useCombatStore.setState({ combatants: publicView ? rows.map(playerRow) : rows });
  }, { hiddenHp, houndHp, beastHp, beastProne });
}

async function checkPublic(root, label) {
  const text = await root.innerText();
  for (const want of ["Now acting", "Up next", "Cleric Beast", "Grave Hound", "Eileen the Crow", "Gascoigne",
    "Poisoned", "Frightened", "HP hidden", "Bloodied", "8 / 18 HP", ...(label === "TV" ? ["12 AC"] : [])]) {
    assert.ok(text.toLowerCase().includes(want.toLowerCase()), `${label}: missing ${want}`);
  }
  const html = await root.innerHTML();
  assert.doesNotMatch(html, new RegExp(`\\b${hiddenHp}\\b|\\b41 / |\\b14 AC|Bites ankles|Claws|prev-monster-1`), `${label}: hidden enemy data leaked`);
}

const { BASE, newContext, close } = await previewFixture(5233);
const errors = [];
try {
  const context = await newContext({ viewport: { width: 1280, height: 720 }, reducedMotion: "no-preference" });
  context.on("page", page => page.on("pageerror", error => errors.push(error.message)));
  const page = await context.newPage();
  await page.goto(BASE + "/play/dm?preview=admin.dm&world=preview-world&session=preview-game&game=history");
  await button(page, "Collapse controls").waitFor({ timeout: 60_000 });
  const opened = context.waitForEvent("page");
  await button(page, "Open session screen").click();
  const screen = await opened;
  await screen.locator(".table-ready").waitFor();
  await button(page, "Show battle on session screen").click();
  await screen.locator(".table-battle").waitFor();
  await seed(page);
  const battle = screen.locator(".table-battle");
  await battle.getByText("Grave Hound").first().waitFor();
  await checkPublic(battle, "TV");
  // Damage the shown enemy; drop the hidden one to 0 HP without the DM
  // marking it defeated, and knock it Prone. Only public changes reach the feed.
  await seed(page, { houndHp: 3, beastHp: 0, beastProne: true });
  const feed = screen.getByRole("list", { name: "Recent events" });
  await feed.getByText("Grave Hound takes 5 damage").waitFor();
  await feed.getByText("Cleric Beast is Prone").waitFor();
  assert.doesNotMatch(await feed.innerText(), /Cleric Beast (takes|heals|is defeated|is down)/,
    "Hidden HP never produces a damage, heal or defeat line");
  assert.equal(await screen.locator(".table-turn[data-out]").count(), 0, "Hidden HP never greys a row");
  // Back to the consistent battle the screenshots show.
  await seed(page);
  await feed.getByText("Grave Hound heals 5").waitFor();
  await feed.getByText("Prone ends on Cleric Beast").waitFor();
  assert.doesNotMatch(await feed.innerText(), /defeated/);
  for (const [width, height] of [[1920, 1080], [1280, 720]]) {
    await screen.setViewportSize({ width, height });
    await screen.waitForFunction(() => [...document.querySelectorAll(".table-turn")].every(el => {
      const rect = el.getBoundingClientRect();
      return rect.top >= 0 && rect.bottom <= innerHeight + 1 && rect.right <= innerWidth + 1
        && el.scrollWidth <= el.clientWidth + 1;
    }));
    await screen.waitForTimeout(500);
    await screen.screenshot({ path: `screenshots/session-screen-battle-${width}x${height}.png` });
  }

  // The player's tile, in the session panel beside the Hunter's sheet.
  const player = await context.newPage();
  await player.setViewportSize({ width: 1440, height: 900 });
  await player.goto(BASE + "/play/hunter/games?preview=user.player&game=battle&campaign=sample");
  const toggle = button(player, "Session screen");
  await toggle.waitFor({ timeout: 60_000 });
  await toggle.click();
  const tile = player.getByRole("region", { name: "Session screen" });
  await tile.locator(".table-battle.is-compact").waitFor();
  await seed(player);
  await tile.getByText("Grave Hound").first().waitFor();
  await checkPublic(tile.locator(".table-battle"), "Tile");
  await player.waitForTimeout(500);
  await player.screenshot({ path: "screenshots/session-screen-battle-tile-1440x900.png" });
  await button(player, "Expand session screen").click().catch(() => button(player, "Expand screen").click());
  await player.waitForTimeout(600);
  await player.screenshot({ path: "screenshots/session-screen-battle-tile-expanded-1440x900.png" });
  await player.keyboard.press("Escape");

  // The panel's Battle section: round and turn during a battle, "No battle"
  // when it ends, back again when it resumes, all without a reload.
  const section = player.locator('.session-section[data-section="battle"]');
  await section.getByText("Round 2").waitFor();
  const summary = await section.innerText();
  assert.match(summary, /up next/i);
  for (const want of ["Now acting", "Cleric Beast", "Grave Hound", "Eileen the Crow", "Gascoigne", "8 / 18"]) {
    assert.ok(summary.includes(want), `Battle section: missing ${want}`);
  }
  assert.doesNotMatch(await section.innerHTML(), new RegExp(`\\b${hiddenHp}\\b|\\b41\\b|Bites ankles|HP hidden`),
    "Battle section: hidden enemy data leaked");
  await player.waitForTimeout(300);
  await section.screenshot({ path: "screenshots/session-panel-battle-1440x900.png" });
  const store = new URL("/src/features/play/store/combatStore.ts", BASE).href;
  await player.evaluate(async href => {
    const { useCombatStore } = await import(href);
    window.__keptRows = useCombatStore.getState().combatants;
    useCombatStore.setState({ combatants: [] });
  }, store);
  await section.getByText("No battle", { exact: true }).waitFor();
  await player.evaluate(async href => (await import(href)).useCombatStore.setState({ combatants: window.__keptRows }), store);
  await section.getByText("Round 2").waitFor();
  await button(player, "Collapse the session panel").click();
  await player.waitForTimeout(400);
  await player.screenshot({ path: "screenshots/session-panel-battle-collapsed-1440x900.png" });
  await button(player, "Battle").click();
  await section.getByText("Now acting").waitFor();
  for (const [width, height] of [[1024, 768], [393, 852]]) {
    await player.setViewportSize({ width, height });
    if (width < 900) {
      await player.waitForTimeout(400);
      await button(player, "Battle").click();
      await section.getByText("Round 2").waitFor();
    }
    await player.waitForTimeout(500);
    await player.screenshot({ path: `screenshots/session-panel-battle-${width}x${height}.png` });
  }
  assert.deepEqual(errors, []);
} finally {
  await close();
}

/** Rename every enemy to a long name and fill the roster to `count` rows. */
async function seedLong(page, count) {
  await page.evaluate(async count => {
    const { useCombatStore } = await import(new URL("/src/features/play/store/combatStore.ts", location.origin).href);
    const { playerRow } = await import(new URL("/src/features/campaignDesk/battles/lib/battle.ts", location.origin).href);
    const { combatants, _publicView: publicView } = useCombatStore.getState();
    const base = combatants.find(c => c.kind === "monster");
    let n = 0;
    const enemy = row => ({ ...row, name: `Caller of Dagon — Undertow of the Drowned Choir ${++n}`, hideHp: false, hideStats: false, maxHp: 45, currentHp: 14, ac: 13 });
    const rows = combatants.map(c => c.kind === "pc" ? c : enemy(c));
    while (rows.length < count) rows.push(enemy({ ...base, id: `e2e-long-${rows.length}`, initiative: 2, conditions: [], conditionSince: {} }));
    useCombatStore.setState({ combatants: (publicView ? rows.map(playerRow) : rows).slice(0, count) });
  }, count);
}

/** The header stays inside the stage, clear of the order's heading and first
 * row, and the acting name takes at most two lines. */
async function assertHeaderClear(page, root, label, lines = 2) {
  const problems = await page.evaluate(([root, lines]) => {
    const art = document.querySelector(root + " .table-battle");
    const stage = art.getBoundingClientRect();
    const parts = [...art.querySelectorAll(".table-acting :is(span, strong)")].map(el => el.getBoundingClientRect())
      .filter(rect => rect.width && rect.height);
    const below = [art.querySelector(".table-order-heading"), art.querySelector(".table-turn")].map(el => el.getBoundingClientRect());
    const out = [];
    for (const rect of parts) {
      if (rect.top < stage.top - 1 || rect.bottom > stage.bottom + 1) out.push("header leaves the stage");
      for (const other of below) {
        if (rect.left < other.right && other.left < rect.right && rect.top < other.bottom - 1 && other.top < rect.bottom - 1) {
          out.push("header overlaps the initiative order");
        }
      }
    }
    for (const name of art.querySelectorAll(".table-acting strong")) {
      const line = parseFloat(getComputedStyle(name).lineHeight) || parseFloat(getComputedStyle(name).fontSize) * 1.1;
      if (name.getBoundingClientRect().height > line * (lines + .2)) out.push(`a name takes more than ${lines} lines`);
    }
    return [...new Set(out)];
  }, [root, lines]);
  assert.deepEqual(problems, [], label);
}

for (const [engine, port] of [[chromium, 5235], [webkit, 5236]]) {
  const run = await previewFixture(port, engine);
  try {
    const context = await run.newContext({ viewport: { width: 1280, height: 720 } });
    // The real display font: the overlap only showed with its wide capitals.
    await context.route(/^https:\/\/fonts\.(googleapis|gstatic)\.com\//, route => route.continue());
    context.on("page", page => page.on("pageerror", error => errors.push(error.message)));
    const page = await context.newPage();
    await page.goto(run.BASE + "/play/dm?preview=admin.dm&world=preview-world&session=preview-game&game=history");
    await button(page, "Collapse controls").waitFor({ timeout: 60_000 });
    const opened = context.waitForEvent("page");
    await button(page, "Open session screen").click();
    const screen = await opened;
    await screen.locator(".table-ready").waitFor();
    await button(page, "Show battle on session screen").click();
    await screen.locator(".table-battle").waitFor();
    const player = await context.newPage();
    await player.setViewportSize({ width: 1000, height: 625 });
    await player.goto(run.BASE + "/play/hunter/games?preview=user.player&game=battle&campaign=sample");
    await button(player, "Session screen").click();
    await player.locator(".table-battle.is-compact").waitFor();
    await button(player, "Expand session screen").click();
    await player.locator("dialog[data-expanded] .table-battle").waitFor();
    for (const count of [13, 5]) {
      await seedLong(page, count);
      await seedLong(player, count);
      const last = `Choir ${count - 2}`;
      await screen.locator(".table-turn", { hasText: last }).waitFor();
      await player.locator("dialog .table-turn", { hasText: last }).waitFor();
      for (const [width, height] of [[1920, 1080], [1440, 900], [1280, 720], [1024, 768]]) {
        await screen.setViewportSize({ width, height });
        await screen.waitForTimeout(300);
        await assertHeaderClear(screen, "body", `${engine.name()} TV ${width}×${height}, ${count} rows`);
      }
      for (const [width, height] of [[1000, 625], [1280, 720], [1440, 900], [1920, 1080]]) {
        await player.setViewportSize({ width, height });
        await player.waitForTimeout(300);
        await assertHeaderClear(player, "dialog[data-expanded]", `${engine.name()} expanded ${width}×${height}, ${count} rows`);
        const box = await player.locator("dialog[data-expanded]").boundingBox();
        assert.ok(box.width >= width * .95 && box.height >= height * .93, "The expanded screen fills ~96% × 94% of the window");
      }
      await player.screenshot({ path: `screenshots/session-screen-battle-expanded-long-${count}-${engine.name()}.png` });
      // A stage sized only by aspect-ratio (as the expanded frame once was):
      // WebKit then sized the header's row from the order and the name spilled over it.
      await player.setViewportSize({ width: 1440, height: 900 });
      const ratio = await player.addStyleTag({ content: `dialog[data-expanded]:modal { width: 1000px; height: fit-content; }
        dialog[data-expanded] .session-screen-frame { flex: none; aspect-ratio: 16 / 9; }` });
      await player.waitForTimeout(300);
      await assertHeaderClear(player, "dialog[data-expanded]", `${engine.name()} 16:9 frame, ${count} rows`);
      await ratio.evaluate(style => style.remove());
    }
    // The phone's floating tile (iPhone Safari is WebKit), then expanded.
    const { isMobile, hasTouch, ...iphone } = devices["iPhone 15"];
    const phoneContext = await run.newContext(engine === webkit ? { ...iphone, isMobile, hasTouch } : iphone);
    await phoneContext.route(/^https:\/\/fonts\.(googleapis|gstatic)\.com\//, route => route.continue());
    const phone = await phoneContext.newPage();
    phone.on("pageerror", error => errors.push(error.message));
    await phone.goto(run.BASE + "/play/hunter/games?preview=user.player&game=battle&campaign=sample");
    await button(phone, "Session screen").click();
    await phone.locator(".table-battle.is-compact").waitFor();
    await seedLong(phone, 13);
    await phone.locator(".session-screen .table-turn", { hasText: "Choir 1" }).first().waitFor();
    await phone.waitForTimeout(300);
    await assertHeaderClear(phone, ".session-screen", `${engine.name()} phone tile`, 3);
    await button(phone, "Expand session screen").click();
    await phone.waitForTimeout(400);
    await assertHeaderClear(phone, "dialog[data-expanded]", `${engine.name()} phone expanded`, 3);
    await phone.screenshot({ path: `screenshots/session-screen-battle-phone-expanded-${engine.name()}.png` });
  } finally {
    await run.close();
  }
}
assert.deepEqual(errors, []);
console.log("Session screen battle e2e passed.");
