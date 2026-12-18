import { previewFixture } from "./preview-fixture.mjs";

const { BASE, newContext, close } = await previewFixture(5220);

async function setAbilityScore(page, ability, target) {
  const score = page.getByLabel(`${ability} base score`, { exact: true });
  let current = Number(await score.textContent());
  const button = page.getByRole("button", { name: `${target < current ? "Decrease" : "Increase"} ${ability} score`, exact: true });
  while (current !== Number(target)) {
    await button.click();
    current = Number(await score.textContent());
  }
}

async function completeBruteCreation(viewport, suffix) {
  const context = await newContext({ viewport, reducedMotion: "no-preference" });
  await context.addInitScript(() => {
    localStorage.setItem("cs-theme", "dark");
  });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (error) => errors.push(String(error)));
  page.on("console", (message) => {
    if (message.type() === "error" && !message.text().includes("Failed to load resource")) errors.push(message.text());
  });

  await page.goto(`${BASE}/character?preview=user.player`, { waitUntil: "domcontentloaded" });
  await page.getByRole("heading", { name: "Choose a hunter", exact: true }).waitFor({ timeout: 20_000 });
  await page.getByRole("button", { name: "Create hunter", exact: true }).click();
  await page.locator('.artwork-world[data-room="sheet"]:not([data-moving])').waitFor();
  await page.locator("body > .creating-hunter:not([inert])").waitFor();
  const next = page.getByRole("button", { name: "Next", exact: true });
  await page.getByRole("heading", { name: "Create hunter", exact: true }).waitFor();
  if (await page.getByTestId("character-sheet").count()) {
    throw new Error("A blank character sheet appeared before guided creation finished");
  }

  await page.getByRole("heading", { name: "Name your hunter", exact: true }).waitFor();
  if (!await next.isDisabled()) throw new Error("A new hunter could skip their name");
  await page.screenshot({ path: `screenshots/creation-name-${suffix}.png`, fullPage: true });
  await page.getByRole("button", { name: "Change appearance" }).click();
  const picker = page.getByRole("dialog", { name: "Hunter appearance" });
  await picker.getByRole("button", { name: "Ironwright Brute" }).click();
  await picker.getByRole("button", { name: "Use appearance" }).click();
  await page.getByLabel("Hunter name", { exact: true }).fill(`Brute ${suffix}`);
  await next.click();

  await page.getByRole("heading", { name: "Choose class", exact: true }).waitFor();
  if (!await next.isDisabled()) throw new Error("A new hunter could skip the required class decision");
  await page.getByRole("button", { name: "Hunter Brute", exact: true }).click();
  await page.screenshot({ path: `screenshots/creation-class-${suffix}.png`, fullPage: true, animations: "disabled" });
  if (await next.isDisabled()) throw new Error("The class step stayed blocked after selecting Hunter Brute");
  await next.click();

  await page.getByRole("heading", { name: "Choose background", exact: true }).waitFor();
  await page.getByRole("radio", { name: "Noble", exact: true }).check();
  await next.click();

  await page.getByRole("heading", { name: "Set ability scores", exact: true }).waitFor();
  if (!await next.isDisabled()) throw new Error("A new hunter could skip unspent ability points");
  const standardMethod = page.getByRole("button", { name: "Standard 27 points", exact: true });
  const alternativeMethod = page.getByRole("button", { name: "Alternative point buy 57 points", exact: true });
  if (await standardMethod.getAttribute("aria-pressed") !== "true") throw new Error("Standard point buy was not selected by default");
  await page.waitForTimeout(250);
  await page.locator(".character-sheet-upgrade-step").evaluate((element) => { element.scrollTop = 0; });
  await page.screenshot({ path: `screenshots/creation-abilities-start-${suffix}.png`, fullPage: true });
  await alternativeMethod.click();
  if (await alternativeMethod.getAttribute("aria-pressed") !== "true") throw new Error("Alternative point buy could not be selected");
  await page.locator(".appsheet-ability-budget strong", { hasText: "15 points left" }).waitFor();
  for (const [ability, score] of [["Wisdom", "6"], ["Charisma", "3"], ["Strength", "16"], ["Dexterity", "15"], ["Constitution", "13"], ["Intelligence", "13"]]) {
    await setAbilityScore(page, ability, score);
  }
  await page.locator(".appsheet-ability-budget strong", { hasText: "0 points left" }).waitFor();
  if (await next.isDisabled()) throw new Error("The ability step stayed blocked after spending the full Alternative point buy budget");
  await page.screenshot({ path: `screenshots/creation-abilities-alternative-${suffix}.png`, fullPage: true });
  await standardMethod.click();
  for (const [ability, score] of [["Intelligence", "8"], ["Wisdom", "8"], ["Charisma", "8"], ["Strength", "15"], ["Dexterity", "15"], ["Constitution", "15"]]) {
    await setAbilityScore(page, ability, score);
  }
  await page.locator(".appsheet-ability-budget strong", { hasText: "0 points left" }).waitFor();
  if (await next.isDisabled()) throw new Error("The ability step stayed blocked after spending the full Standard budget");
  await page.waitForTimeout(250);
  await page.locator(".character-sheet-upgrade-step").evaluate((element) => { element.scrollTop = 0; });
  await page.screenshot({ path: `screenshots/creation-abilities-${suffix}.png`, fullPage: true });
  await next.click();
  await page.getByRole("heading", { name: "Background abilities", exact: true }).waitFor();
  if (!await next.isDisabled()) throw new Error("A new hunter could skip background ability points");
  await page.getByRole("button", { name: "Strength background bonus +2", exact: true }).click();
  await page.getByRole("button", { name: "Intelligence background bonus +1", exact: true }).click();
  await page.getByText("Modifier improves from +2 to +3.", { exact: true }).waitFor();
  await page.getByText("Class focus", { exact: true }).waitFor();
  await page.screenshot({ path: `screenshots/background-abilities-guidance-${suffix}.png`, fullPage: true });
  await next.click();
  await page.getByRole("heading", { name: "Class skills", exact: true }).waitFor();
  await page.getByText("Climb, jump, grapple, escape physical holds, and force obstacles.", { exact: true }).first().waitFor();
  await page.getByText("+3 now; +5 trained", { exact: true }).first().waitFor();
  await page.waitForTimeout(250);
  await page.screenshot({ path: `screenshots/class-skill-guidance-${suffix}.png`, fullPage: true });
  await page.getByLabel("Athletics", { exact: true }).check();
  await page.getByLabel("Perception", { exact: true }).check();
  await next.click();

  await page.getByRole("heading", { name: "Weapon mastery", exact: true }).waitFor();
  await page.getByText("3 weapons needed", { exact: true }).first().waitFor();
  await page.getByText("Mastery unlocks the special effect shown for each one", { exact: false }).first().waitFor();
  await page.getByText("On a miss, deal damage equal to the ability modifier", { exact: false }).first().waitFor();
  await page.getByText("After a melee hit, make one extra attack", { exact: false }).first().waitFor();
  await page.getByText("On a hit, the target has Disadvantage on its next attack", { exact: false }).first().waitFor();
  const choices = await page.locator(".character-sheet-mastery-effect").evaluateAll(elements =>
    elements.map(element => [element.querySelector("strong")?.textContent, element.querySelector("span")?.textContent]),
  );
  if (!choices.length || choices.some(([name, description]) => !name || !description || (name === "DM-set" && !description.includes("DM")))) {
    throw new Error("A weapon has no mastery guidance.");
  }
  if (!await next.isDisabled()) throw new Error("Weapon Mastery could be skipped with three choices missing");
  const masteryOverflow = await page.locator(".character-sheet-upgrade-step").evaluate((element) => element.scrollWidth > element.clientWidth);
  if (masteryOverflow) throw new Error(`Weapon Mastery guidance overflows the ${suffix} creation page`);
  await page.waitForTimeout(250);
  await page.screenshot({ path: `screenshots/upgrade-required-choices-${suffix}.png`, fullPage: true });
  await page.locator(".character-sheet-upgrade-step").evaluate((element) => { element.scrollTop = element.scrollHeight; });
  await page.screenshot({ path: `screenshots/weapon-mastery-bottom-${suffix}.png`, fullPage: true });
  await page.locator(".character-sheet-upgrade-step").evaluate((element) => { element.scrollTop = 0; });
  await page.getByLabel(/^Greatsword/).check();
  await page.getByLabel(/^Greataxe/).check();
  await page.getByLabel(/^Longsword/).check();
  await page.getByText("3 / 3 chosen", { exact: true }).first().waitFor();
  if (!await page.getByLabel("Shortsword", { exact: true }).isDisabled()) throw new Error("A fourth Weapon Mastery choice remained enabled");
  await page.screenshot({ path: `screenshots/weapon-mastery-selected-${suffix}.png`, fullPage: true });
  if (await next.isDisabled()) throw new Error("Weapon Mastery stayed blocked after three selections");
  await next.click();

  await page.getByRole("heading", { name: "Fighting Style", exact: true }).waitFor();
  if (!await next.isDisabled()) throw new Error("The level-one Fighting Style choice was not required");
  await page.getByRole("radio", { name: "Defense", exact: true }).check();
  if (await next.isDisabled()) throw new Error("Fighting Style stayed blocked after choosing Defense");
  await next.click();

  await page.getByRole("heading", { name: "Armor & carrying", exact: true }).waitFor();
  await page.getByText("Carried weight", { exact: true }).waitFor();
  await page.getByText("Load effect", { exact: true }).waitFor();
  await page.locator('.character-sheet-creation-equipment .character-sheet-figure[src="/world/ironwright.webp"]').first().waitFor();
  const creationEquipmentSummary = page.locator(".character-sheet-creation-equipment .character-sheet-equipment-summary");
  const creationSummaryPosition = await creationEquipmentSummary.evaluate((element) => getComputedStyle(element).position);
  if (creationSummaryPosition !== "static") {
    throw new Error(`The character-creation equipment summary still floats while scrolling: ${creationSummaryPosition}`);
  }
  await page.waitForTimeout(250);
  await page.screenshot({ path: `screenshots/creation-armor-start-${suffix}.png`, fullPage: true });
  const creationLayer = page.locator('[data-page-id="create-hunter"]');
  await creationLayer.evaluate((element) => { element.dataset.mountMark = "preserved"; });
  const mainArmor = page.locator(".character-sheet-equip-main .character-sheet-equipment-socket");
  await mainArmor.click();
  await page.getByRole("heading", { name: "Main armor", exact: true }).waitFor();
  if (await page.locator(".character-sheet-page-layer").count() !== 2) throw new Error("The equipment picker did not layer over its parent page");
  if (await creationLayer.getAttribute("aria-hidden") !== "true") throw new Error("The covered parent page stayed active");
  await page.locator(".character-sheet-page-stack").getByRole("button", { name: "Back", exact: true }).click();
  await page.locator('[data-page-id^="equipment-picker-"]').evaluate((element) => {
    if (!element.classList.contains("is-exiting")) throw new Error("The nested page did not start moving down");
  });
  await page.waitForTimeout(100);
  await page.screenshot({ path: `screenshots/nested-page-return-${suffix}.png`, fullPage: true });
  await page.locator('[data-page-id^="equipment-picker-"]').waitFor({ state: "detached" });
  if (await creationLayer.getAttribute("data-mount-mark") !== "preserved") throw new Error("Returning from a nested page remounted its parent");

  await mainArmor.click();
  await page.locator(".character-sheet-slot-option-list > button").filter({ has: page.locator("strong", { hasText: /^Hunter Leather Vest$/ }) }).click();
  await page.locator('[data-page-id^="equipment-picker-"]').waitFor({ state: "detached" });
  await page.getByRole("heading", { name: "Armor & carrying", exact: true }).waitFor();
  await page.getByText("Hunter Leather Vest", { exact: true }).first().waitFor();
  await page.waitForTimeout(250);
  await page.screenshot({ path: `screenshots/creation-armor-${suffix}.png`, fullPage: true });
  await next.click();

  await page.getByRole("heading", { name: "Review your hunter", exact: true }).waitFor();
  await page.getByText("Ready to create", { exact: true }).waitFor();
  await page.locator(".character-sheet-upgrade-review-values").getByText("Ironwright", { exact: true }).waitFor();
  const save = creationLayer.getByRole("button", { name: "Create hunter", exact: true });
  if (await save.isDisabled()) throw new Error("The completed creation flow could not create the hunter");
  if (await page.getByRole("region", { name: "Required decisions", exact: true }).count()) {
    throw new Error("The review still listed required decisions after every choice was completed");
  }
  await page.waitForTimeout(250);
  await page.screenshot({ path: `screenshots/creation-review-${suffix}.png`, fullPage: true });
  await save.click();
  const sheet = page.getByTestId("character-sheet");
  await sheet.waitFor();
  await page.locator('.artwork-panel[data-active] canvas[data-hunter="ironwright"]').waitFor({ state: "attached" });

  await sheet.getByRole("button", { name: /Hunter & build/ }).click();
  await page.getByRole("heading", { name: "Hunter & build", exact: true }).waitFor();
  if (await page.locator(".character-sheet-hunter-build-grid :is(select, .sheet-choices)").count()) throw new Error("Creation selectors remained inside the completed character sheet");
  await page.locator(".character-sheet-hunter-build-grid").getByText("Hunter Brute", { exact: true }).waitFor();
  await page.locator(".character-sheet-page-shell").last().evaluate((node) =>
    Promise.allSettled(node.getAnimations().map((animation) => animation.finished)));
  const hunterBuildLayout = await page.locator(".character-sheet-hunter-build").evaluate((element) => {
    function rect(target) {
      const bounds = target.getBoundingClientRect();
      return { left: bounds.left, top: bounds.top, right: bounds.right, bottom: bounds.bottom, width: bounds.width };
    }
    const name = element.querySelector(".character-sheet-hunter-name");
    const nameInput = element.querySelector(".character-sheet-hunter-name input");
    const fields = [...element.querySelectorAll(".character-sheet-hunter-build-value")];
    const fieldValues = fields.map((field) => field.querySelector("strong"));
    const panels = [...element.querySelectorAll(".character-sheet-hunter-feats-tools > .appsheet-panel")];
    const referenceLists = [...element.querySelectorAll(".character-sheet-reference-list")];
    const articles = [...element.querySelectorAll(".character-sheet-reference-list article")];
    if (!name || !nameInput || fieldValues.some((value) => !value)) throw new Error("Hunter build fields are incomplete");
    return {
      profile: [name, ...fields].map(rect),
      training: panels.map(rect),
      overflow: element.closest(".character-sheet-page-content").scrollHeight - element.closest(".character-sheet-page-content").clientHeight,
      dividers: [
        getComputedStyle(nameInput).borderBottomWidth,
        ...fieldValues.map((value) => getComputedStyle(value).borderBottomWidth),
        ...panels.map((panel) => getComputedStyle(panel).borderBottomWidth),
        ...referenceLists.map((list) => getComputedStyle(list).borderTopWidth),
        ...articles.map((article) => getComputedStyle(article).borderBottomWidth),
      ],
    };
  });
  const { profile, training, overflow } = hunterBuildLayout;
  const columns = suffix === "desktop" ? [profile, training] : [[...profile, ...training]];
  for (const column of columns) {
    if (!column.length) throw new Error("Empty Hunter & build column");
    for (let index = 1; index < column.length; index += 1) {
      const previous = column[index - 1];
      const current = column[index];
      if (current.top < previous.bottom - 1 || Math.abs(current.left - previous.left) > 2 || Math.abs(current.width - previous.width) > 2) {
        throw new Error(`${suffix} Hunter & build sections overlap or drift in their column: ${JSON.stringify(column)}`);
      }
    }
  }
  if (suffix === "desktop") {
    if (overflow > 2 || training[0].left <= profile[0].right || columns.some((column) => column[0].width > 700)) {
      throw new Error(`Desktop Hunter & build must fit in two readable columns: ${JSON.stringify(hunterBuildLayout)}`);
    }
    if (hunterBuildLayout.dividers.some((width) => width !== "0px")) {
      throw new Error(`Desktop Hunter & build still has content dividers: ${JSON.stringify(hunterBuildLayout.dividers)}`);
    }
  }
  await page.screenshot({ path: `screenshots/hunter-build-${suffix}.png`, fullPage: true, animations: "disabled" });
  await page.locator(".character-sheet-page-stack").getByRole("button", { name: "Back", exact: true }).click();
  await sheet.getByRole("button", { name: /^Abilities/ }).click();
  await page.getByRole("heading", { name: "Abilities", exact: true }).waitFor();
  if (await page.locator(".ability-purchase").count()) throw new Error("The creation score builder remained inside the completed character sheet");
  await page.locator(".character-sheet-page-stack").getByRole("button", { name: "Back", exact: true }).click();

  await sheet.getByRole("button", { name: /Madness/ }).click();
  await page.getByRole("heading", { name: "Madness", exact: true }).waitFor();
  await page.getByText("Madness works like damage against your Max Sanity.", { exact: true }).waitFor();
  const madness = page.getByRole("status", { name: "Madness", exact: true });
  const madnessBefore = Number(await madness.innerText());
  await page.getByRole("button", { name: "Increase Madness", exact: true }).click();
  await page.getByRole("status", { name: "Madness", exact: true }).getByText(String(madnessBefore + 1), { exact: true }).waitFor();
  if (await page.getByText("Review changes").count()) throw new Error("Sheet edits must save at once, without a Review changes bar");
  await page.screenshot({ path: `screenshots/sanity-independent-${suffix}.png`, fullPage: true, animations: "disabled" });
  await page.getByRole("button", { name: "Decrease Madness", exact: true }).click();
  await page.locator(".character-sheet-page-stack").getByRole("button", { name: "Back", exact: true }).click();

  await sheet.getByRole("button", { name: /^Resources/ }).click();
  await page.getByRole("heading", { name: "Resources", exact: true }).waitFor();
  await page.getByRole("tab", { name: "Bonuses", exact: true }).click();
  const bonuses = page.getByRole("tabpanel", { name: "Bonuses" });
  await bonuses.getByText("Sanity dice", { exact: true }).waitFor();
  await bonuses.locator(".character-sheet-resource").filter({ hasText: "Sanity dice" }).getByText("2d6", { exact: true }).waitFor();
  await page.screenshot({ path: `screenshots/source-sheet-values-${suffix}.png`, fullPage: true, animations: "disabled" });
  await page.locator(".character-sheet-page-stack").getByRole("button", { name: "Back", exact: true }).click();
  await page.waitForTimeout(250);
  await page.screenshot({ path: `screenshots/creation-complete-${suffix}.png`, fullPage: true });

  await sheet.locator(".ledger-progress").click();
  await page.getByRole("heading", { name: "Insight & level", exact: true }).waitFor();
  for (let award = 0; award < 6; award += 1) {
    await page.getByRole("button", { name: "Increase Insight", exact: true }).click();
  }
  const progressPage = page.locator(".character-sheet-progress-page");
  const progressLayout = await progressPage.evaluate((element) => {
    const resource = element.querySelector(".character-sheet-resource")?.getBoundingClientRect();
    const upgrade = element.querySelector(".character-sheet-upgrade-launch")?.getBoundingClientRect();
    if (!resource || !upgrade) throw new Error("Insight controls or upgrade action are missing");
    return {
      resource: { left: resource.left, right: resource.right, top: resource.top, bottom: resource.bottom, width: resource.width },
      upgrade: { left: upgrade.left, right: upgrade.right, top: upgrade.top, bottom: upgrade.bottom, width: upgrade.width },
    };
  });
  if (suffix === "desktop") {
    const resourceCenter = (progressLayout.resource.top + progressLayout.resource.bottom) / 2;
    const upgradeCenter = (progressLayout.upgrade.top + progressLayout.upgrade.bottom) / 2;
    const horizontalGap = progressLayout.upgrade.left - progressLayout.resource.right;
    if (Math.abs(resourceCenter - upgradeCenter) > 3 || horizontalGap < 20 || horizontalGap > 80) {
      throw new Error(`Desktop upgrade action is not aligned beside the Insight control: ${JSON.stringify(progressLayout)}`);
    }
  } else if (
    progressLayout.upgrade.top < progressLayout.resource.bottom
    || Math.abs(progressLayout.upgrade.left - progressLayout.resource.left) > 2
    || Math.abs(progressLayout.upgrade.width - progressLayout.resource.width) > 2
  ) {
    throw new Error(`Mobile upgrade action layout changed: ${JSON.stringify(progressLayout)}`);
  }
  await page.screenshot({ path: `screenshots/insight-upgrade-${suffix}.png`, fullPage: true, animations: "disabled" });
  await progressPage.locator(".character-sheet-upgrade-launch").click();
  await page.locator('.character-sheet-page-stack[data-panel="upgrade"]').waitFor();
  await page.locator(".character-sheet-page-stack").getByRole("button", { name: "Back", exact: true }).click();
  await progressPage.waitFor();

  if (errors.length) throw new Error(`Browser errors (${suffix}): ${errors.join(" | ")}`);
  await context.close();
}

async function inspectExpertiseGuidance(viewport, suffix) {
  const context = await newContext({ viewport, reducedMotion: "no-preference" });
  await context.addInitScript(() => {
    localStorage.setItem("cs-theme", "dark");
  });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (error) => errors.push(String(error)));
  page.on("console", (message) => {
    if (message.type() === "error" && !message.text().includes("Failed to load resource")) errors.push(message.text());
  });
  await page.goto(`${BASE}/character?preview=user.player`, { waitUntil: "domcontentloaded" });
  await page.getByRole("heading", { name: "Choose a hunter", exact: true }).waitFor({ timeout: 20_000 });
  await page.getByRole("button", { name: "Create hunter", exact: true }).click();
  await page.locator('.artwork-world[data-room="sheet"]:not([data-moving])').waitFor();
  await page.locator("body > .creating-hunter:not([inert])").waitFor();
  const next = page.getByRole("button", { name: "Next", exact: true });

  await page.getByLabel("Hunter name", { exact: true }).fill(`Stalker ${suffix}`);
  await next.click();
  await page.getByRole("button", { name: "Hunter Stalker", exact: true }).click();
  await next.click();
  await page.getByRole("radio", { name: "Criminal", exact: true }).check();
  await next.click();
  for (const [ability, score] of [["Intelligence", "8"], ["Wisdom", "8"], ["Charisma", "8"], ["Strength", "15"], ["Dexterity", "15"], ["Constitution", "15"]]) {
    await setAbilityScore(page, ability, score);
  }
  await next.click();
  await page.getByRole("button", { name: "Dexterity background bonus +2", exact: true }).click();
  await page.getByRole("button", { name: "Constitution background bonus +1", exact: true }).click();
  await next.click();

  await page.getByRole("heading", { name: "Class skills", exact: true }).waitFor();
  if (!await page.getByLabel("Stealth", { exact: true }).isDisabled()) throw new Error("A background skill could be chosen again as a class skill");
  await page.getByText("From Criminal", { exact: true }).first().waitFor();
  await page.getByLabel("Athletics", { exact: true }).check();
  await page.getByLabel("Perception", { exact: true }).check();
  await page.waitForTimeout(100);
  await page.screenshot({ path: `screenshots/class-skill-guidance-selected-${suffix}.png`, fullPage: true });
  await next.click();

  await page.getByRole("heading", { name: "Choose Expertise", exact: true }).waitFor();
  await page.getByText("Expertise adds your +2 proficiency bonus a second time.", { exact: false }).waitFor();
  await page.getByText("+4 trained to +6 expert", { exact: true }).first().waitFor();
  await page.waitForTimeout(250);
  await page.screenshot({ path: `screenshots/expertise-guidance-${suffix}.png`, fullPage: true });
  await page.getByLabel("Stealth", { exact: true }).check();
  await page.getByLabel("Perception", { exact: true }).check();
  if (await next.isDisabled()) throw new Error("Expertise stayed blocked after the required choices");
  const horizontalOverflow = await page.locator(".character-sheet-upgrade-step").evaluate((element) => element.scrollWidth > element.clientWidth);
  if (horizontalOverflow) throw new Error(`Expertise guidance overflows the ${suffix} creation page`);
  await page.waitForTimeout(100);
  await page.screenshot({ path: `screenshots/expertise-guidance-selected-${suffix}.png`, fullPage: true });
  if (errors.length) throw new Error(`Browser errors (${suffix} expertise): ${errors.join(" | ")}`);
  await context.close();
}

try {
  await completeBruteCreation({ width: 390, height: 844 }, "mobile");
  await completeBruteCreation({ width: 1440, height: 900 }, "desktop");
  await inspectExpertiseGuidance({ width: 390, height: 844 }, "mobile");
  await inspectExpertiseGuidance({ width: 1440, height: 900 }, "desktop");
  console.log("Upgrade required-choice Playwright checks passed.");
} finally {
  await close();
}
