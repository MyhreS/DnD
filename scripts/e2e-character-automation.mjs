import { previewFixture } from "./preview-fixture.mjs";

const { BASE, newContext, close } = await previewFixture(Number(process.env.E2E_PORT ?? 5197));

const errors = [];
try {
    const context = await newContext({ viewport: { width: 1440, height: 1000 } });
  await context.addInitScript(() => {
    localStorage.setItem("cs-theme", "light");
  });
  const page = await context.newPage();
  page.on("pageerror", (error) => errors.push(String(error)));
  page.on("console", (message) => {
    if (message.type() === "error" && !message.text().includes("Failed to load resource")) errors.push(message.text());
  });

  await page.goto(`${BASE}/character?preview=user.player`, { waitUntil: "domcontentloaded" });
  await page.getByRole("heading", { name: "Choose a hunter", exact: true }).waitFor({ timeout: 20_000 });
  if (await page.getByRole("button", { name: "Create hunter", exact: true }).count() !== 1) {
    throw new Error("Hunter list must expose exactly one Create hunter action");
  }

  await page.getByRole("button", { name: "Create hunter", exact: true }).click();
  await page.locator('.artwork-world[data-room="sheet"]:not([data-moving])').waitFor();
  await page.locator("body > .creating-hunter:not([inert])").waitFor();
  await page.getByTestId("app-character-sheet").waitFor();
  await page.getByRole("heading", { name: "Create hunter", exact: true }).waitFor();
  await page.getByText("Character creation · Step 1", { exact: true }).waitFor();
  await page.getByRole("textbox", { name: "Hunter name", exact: true }).fill("Restored Deepcaller");
  await page.getByRole("button", { name: "Next", exact: true }).click();
  await page.getByText("Character creation · Step 2", { exact: true }).waitFor();
  const classButton = page.getByRole("button", { name: "Hunter Deepcaller", exact: true });
  await classButton.click();
  if (await classButton.getAttribute("aria-pressed") !== "true") throw new Error("Deepcaller was not selected");
  await page.getByRole("button", { name: "Next", exact: true }).click();
  await page.getByRole("heading", { name: "Choose background", exact: true }).waitFor();
  if (await page.getByText("Current source character sheet", { exact: false }).count()) {
    throw new Error("The replacement PDF-style character editor is still visible");
  }

  await page.getByRole("button", { name: "Back", exact: true }).click();
  await page.getByRole("button", { name: "Discard changes", exact: true }).click();
  await page.getByRole("button", { name: /Edit Eileen the Crow/ }).click();
  await page.getByTestId("app-character-sheet").waitFor();
  await page.getByRole("heading", { name: "Eileen the Crow", exact: true }).waitFor();
  for (const section of ["Hunter", "Abilities", "Skills", "Class abilities", "Journal", "Resources"]) {
    // Journal is both a page tab and a Progression link, so look for presence.
    if (await page.getByRole("button", { name: section, exact: true }).count() === 0) {
      throw new Error(`Restored Hunter character sheet is missing its ${section} section`);
    }
  }
  if (await page.getByRole("button", { name: "Open equipment slots", exact: true }).count() !== 1) {
    throw new Error("Restored Hunter character sheet is missing equipment");
  }

  await page.goto(`${BASE}/codex?q=Call%20Starborn%20Horror&preview=user.player`, { waitUntil: "domcontentloaded" });
  await page.getByText("Call Starborn Horror", { exact: true }).first().waitFor();
  if (errors.length) throw new Error(`Character E2E browser errors:\n${errors.join("\n")}`);
  console.log("Guided Hunter creation, restored Hunter sheet, and current Deepcaller source checks passed.");
} finally {
  await close();
}
