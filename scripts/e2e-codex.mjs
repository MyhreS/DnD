import { devices } from "playwright";
import { previewFixture } from "./preview-fixture.mjs";

const { BASE, newContext, close } = await previewFixture(5208);

const errors = [];

function watch(page) {
  page.on("pageerror", (error) => errors.push(String(error)));
  page.on("console", (message) => {
    if (message.type() === "error" && !message.text().includes("Failed to load resource")) errors.push(message.text());
  });
}

async function assertNoHorizontalOverflow(page, label) {
  const report = await page.evaluate(() => ({
    viewport: document.documentElement.clientWidth,
    document: document.documentElement.scrollWidth,
    body: document.body.scrollWidth,
  }));
  if (report.document > report.viewport || report.body > report.viewport) {
    throw new Error(`${label} overflows horizontally: ${JSON.stringify(report)}`);
  }
}

try {
  const desktop = await (await newContext({ viewport: { width: 1440, height: 1000 } })).newPage();
  watch(desktop);
  await desktop.goto(`${BASE}/codex`, { waitUntil: "domcontentloaded" });
  await desktop.getByRole("heading", { name: "Codex", exact: true }).waitFor();
  await desktop.getByText(/5 sources.*5 documents/).waitFor();
  await desktop.getByRole("link", { name: /Source library/ }).click();
  await desktop.waitForURL(/\/codex\/documents$/);
  await desktop.getByRole("heading", { name: "Source library", exact: true }).waitFor();
  const documents = desktop.getByTestId("codex-document");
  if (await documents.count() !== 5) throw new Error("Player source library must contain exactly five documents");
  const titles = await documents.getByRole("heading").allTextContents();
  const expectedTitles = [
    "C&S Core Rulebook",
    "C&S Book of the Deepcaller",
    "C&S Character Sheet",
    "C&S Whispers Sheet",
    "C&S Players Card",
  ];
  if (JSON.stringify(titles) !== JSON.stringify(expectedTitles)) throw new Error(`Unexpected source order: ${JSON.stringify(titles)}`);
  const downloads = documents.locator("a[download]");
  if (await downloads.count() !== 5) throw new Error("Each player document must have exactly one download");
  for (const path of await downloads.evaluateAll((links) => links.map((link) => link.getAttribute("href")))) {
    const response = await desktop.request.get(new URL(path, BASE).href);
    if (!response.ok() || !(await response.body()).length) {
      throw new Error(`Broken source document: ${path}`);
    }
  }
  await desktop.screenshot({ path: "screenshots/codex-documents-desktop.png", fullPage: true });

  await desktop.goto(`${BASE}/codex`, { waitUntil: "domcontentloaded" });
  const search = desktop.getByLabel("Search every rule and reference");
  await search.fill("Eldritch Rebuke");
  const rebuke = desktop.getByTestId("codex-topic").filter({ hasText: "Eldritch Rebuke" }).first();
  await rebuke.waitFor();
  await desktop.locator("#codex-reader").getByText("2d10 Fire damage", { exact: false }).first().waitFor();
  await search.fill("Grit");
  await desktop.getByTestId("codex-topic").filter({ hasText: "Abilities & Skills" }).first().waitFor();
  await search.fill("Old One Vessel");
  await desktop.getByTestId("codex-empty").waitFor();
  await desktop.screenshot({ path: "screenshots/codex-search-desktop.png", fullPage: true });

  const mobileContext = await newContext({ ...devices["iPhone 13"] });
  const mobile = await mobileContext.newPage();
  watch(mobile);
  await mobile.goto(`${BASE}/codex/documents`, { waitUntil: "domcontentloaded" });
  await mobile.getByRole("heading", { name: "Source library", exact: true }).waitFor();
  if (await mobile.getByTestId("codex-document").count() !== 5) throw new Error("Mobile player source library is incomplete");
  await assertNoHorizontalOverflow(mobile, "Mobile source library");
  await mobile.screenshot({ path: "screenshots/codex-documents-mobile.png", fullPage: true });
  await mobile.goto(`${BASE}/codex`, { waitUntil: "domcontentloaded" });
  const mobileSearch = mobile.getByLabel("Search every rule and reference");
  await mobileSearch.fill("Eldritch Blast");
  const blast = mobile.getByTestId("codex-topic").filter({ hasText: "Eldritch Blast" }).first();
  await blast.getByText("ranged rite attack", { exact: false }).waitFor();
  await blast.getByText("creates two beams", { exact: false }).waitFor();
  await assertNoHorizontalOverflow(mobile, "Mobile Codex results");
  await mobile.screenshot({ path: "screenshots/codex-search-mobile.png", fullPage: true });
  await mobileContext.close();

  if (errors.length) throw new Error(`Browser errors:\n${errors.join("\n")}`);
  console.log("Current-source Codex E2E passed: five public documents, hidden-source exclusion, and desktop/mobile search verified.");
} finally {
  await close();
}
