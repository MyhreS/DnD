import { mkdir } from "node:fs/promises";
import { join } from "node:path";
import { previewFixture } from "./preview-fixture.mjs";

const { BASE, newContext, close } = await previewFixture(5202);

const SCREENSHOT_DIR = process.env.E2E_SCREENSHOT_DIR;
if (SCREENSHOT_DIR) await mkdir(SCREENSHOT_DIR, { recursive: true });
const viewports = [
  { name: "narrow", width: 320, height: 568 },
  { name: "mobile", width: 390, height: 844 },
  { name: "tablet", width: 768, height: 1024 },
  { name: "desktop", width: 1440, height: 900 },
  { name: "wide", width: 1920, height: 1080 },
];
const privateRoutes = ["/", "/character", "/play/hunter/games", "/codex", "/codex/documents", "/profile", "/status"];
const publicRoutes = ["/", "/codex", "/codex/documents"];
const privateExpected = {
  "/": "as hunter",
  "/character": "Choose a hunter",
  "/play/hunter/games": "The Sunless Vault",
  "/codex": "Codex",
  "/codex/documents": "Source library",
  "/profile": "Settings",
  "/status": "Exploration",
};
const publicExpected = {
  "/": "Sign in with Google to play",
  "/codex": "Codex",
  "/codex/documents": "Source library",
};
const errors = [];

async function capture(page, name) {
  if (!SCREENSHOT_DIR) return;
  const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  await page.screenshot({ path: join(SCREENSHOT_DIR, `${slug}.png`) });
}

function watch(page, label) {
  page.on("pageerror", (error) => errors.push(`${label}: page error: ${String(error)}`));
  page.on("console", (message) => {
    if (message.type() === "error" && !message.text().includes("Failed to load resource")) {
      errors.push(`${label}: console error: ${message.text()}`);
    }
  });
}

async function auditPage(page, label, mobile) {
  const report = await page.evaluate(({ checkMobileFonts }) => {
    // A full-screen sheet is in a portal, with the underlying route hidden.
    const root = document.querySelector('[role="dialog"][aria-label="Character sheet"]') ?? document.getElementById("root");
    const viewportWidth = document.documentElement.clientWidth;
    const visible = (element) => {
      if (element.closest(".hunt-world[aria-hidden=true]")) return false;
      const style = getComputedStyle(element);
      const rect = element.getBoundingClientRect();
      return style.display !== "none" && style.visibility !== "hidden" && rect.width > 0 && rect.height > 0;
    };
    const clipped = [...document.querySelectorAll("body *")]
      .filter(visible)
      .map((element) => {
        const rect = element.getBoundingClientRect();
        return {
          tag: element.tagName.toLowerCase(),
          className: typeof element.className === "string" ? element.className.slice(0, 80) : "",
          left: Math.round(rect.left),
          right: Math.round(rect.right),
          text: (element.textContent ?? "").trim().replace(/\s+/g, " ").slice(0, 60),
        };
      })
      .filter((item) => item.left < -1 || item.right > viewportWidth + 1)
      .slice(0, 8);
    const ids = [...document.querySelectorAll("[id]")].map((element) => element.id);
    const duplicateIds = [...new Set(ids.filter((id, index) => ids.indexOf(id) !== index))];
    const smallFormControls = checkMobileFonts
      ? [...document.querySelectorAll('input:not([type="checkbox"]):not([type="radio"]), select, textarea')]
        .filter(visible)
        .map((element) => ({
          name: element.getAttribute("aria-label") || element.getAttribute("name") || element.id || element.tagName,
          fontSize: Number.parseFloat(getComputedStyle(element).fontSize),
        }))
        .filter((item) => item.fontSize < 16)
      : [];
    return {
      rootTextLength: (root?.innerText ?? "").trim().length,
      documentWidth: document.documentElement.scrollWidth,
      bodyWidth: document.body.scrollWidth,
      viewportWidth,
      clipped,
      duplicateIds,
      smallFormControls,
    };
  }, { checkMobileFonts: mobile });

  if (report.rootTextLength === 0) errors.push(`${label}: blank app root`);
  if (report.documentWidth > report.viewportWidth || report.bodyWidth > report.viewportWidth) {
    errors.push(`${label}: horizontal overflow ${JSON.stringify(report)}`);
  }
  if (report.clipped.length > 0) errors.push(`${label}: clipped visible content ${JSON.stringify(report.clipped)}`);
  if (report.duplicateIds.length > 0) errors.push(`${label}: duplicate IDs ${report.duplicateIds.join(", ")}`);
  if (report.smallFormControls.length > 0) {
    errors.push(`${label}: mobile form controls below 16px ${JSON.stringify(report.smallFormControls.slice(0, 8))}`);
  }
}

async function openPreviewHunter(page) {
  await page.goto(`${BASE}/character?preview=user.player`, { waitUntil: "domcontentloaded" });
  await page.getByRole("button", { name: /Edit Eileen the Crow/ }).click();
  await page.getByTestId("app-character-sheet").waitFor();
  await page.getByTestId("character-sheet").waitFor();
}

async function auditCharacterPanels(page, viewport) {
  await openPreviewHunter(page);
  await capture(page, `${viewport.name}-character-home`);
  const root = page.getByTestId("character-sheet");
  const launches = [
    ["Hunter & build", /Hunter & build/], ["Abilities", /^Abilities/],
    ["Skills", /Skill details/], ["Class abilities", /Class abilities/],
    ["Armor Class", /Armor class/], ["Speed", /Speed/], ["Passive Perception", /Passive/],
    ["Initiative", /Initiative/], ["Inventory", /Inventory/],
    ["Equipment", /Open equipment slots/], ["Health", /Hit points/], ["Madness", /Madness/],
    ["Insight & level", /Insight & level/], ["Resources", /Resources/],
  ];

  for (const [title, name] of launches) {
    await root.getByRole("navigation", { name: "Hunter sheet" })
      .getByRole("button", { name: title === "Skills" ? "Skills" : "Hunter", exact: true }).click();
    const launch = { title, button: root.getByRole("button", { name }) };
    await launch.button.click();
    const dialog = page.locator('.character-sheet-page-stack[role="dialog"]');
    await dialog.getByRole("heading", { name: launch.title, exact: true }).first().waitFor();
    await page.waitForTimeout(400);
    await auditPage(page, `${viewport.name} character/${launch.title}`, viewport.width <= 390);
    await capture(page, `${viewport.name}-character-${launch.title}`);
    await dialog.getByRole("button", { name: "Back", exact: true }).first().click();
    await dialog.waitFor({ state: "detached" });
  }

  // The personal journal is inline on the Journal chapter; session notes live in the session panel.
  await root.getByRole("navigation", { name: "Hunter sheet" }).getByRole("button", { name: "Journal", exact: true }).click();
  await root.getByRole("textbox", { name: "Personal journal", exact: true }).waitFor();
  await auditPage(page, `${viewport.name} character/Journal`, viewport.width <= 390);
  await capture(page, `${viewport.name}-character-Journal`);
  await root.getByRole("navigation", { name: "Hunter sheet" }).getByRole("button", { name: "Hunter", exact: true }).click();

  await root.locator(".ledger-progress").click();
  const progress = page.locator('.character-sheet-page-stack[data-panel="progress"]');
  const upgrade = progress.getByRole("button", { name: /Upgrade character/ });
  if (await upgrade.isEnabled()) {
    await upgrade.click();
    const dialog = page.locator('.character-sheet-page-stack[data-panel="upgrade"]');
    await dialog.getByRole("heading", { name: "Upgrade character", exact: true }).waitFor();
    await page.waitForTimeout(400);
    await auditPage(page, `${viewport.name} character/Upgrade character`, viewport.width <= 390);
    await capture(page, `${viewport.name}-character-upgrade`);
  }
}

try {
  for (const viewport of viewports) {
    const privateContext = await newContext({ viewport: { width: viewport.width, height: viewport.height } });
    const privatePage = await privateContext.newPage();
    watch(privatePage, `private/${viewport.name}`);
    for (const route of privateRoutes) {
      await privatePage.goto(`${BASE}${route}?preview=user.player`, { waitUntil: "domcontentloaded" });
      await privatePage.getByText(privateExpected[route], { exact: route !== "/" }).first().waitFor();
      if (route === "/status") {
        await privatePage.getByRole("region", { name: "Shop" }).getByText(/The Grey Market/).waitFor();
        await privatePage.getByRole("region", { name: "Party vitals" }).waitFor();
      }
      if (route === "/profile") {
        await privatePage.getByRole("button", { name: "Log out", exact: true }).waitFor();
        const controls = privatePage.locator(".account-panel :is(button,input,select,a,textarea)");
        if (await controls.count() !== 1 || await privatePage.locator("html").getAttribute("data-theme") !== "dark") {
          errors.push(`${viewport.name} /profile: settings must stay dark and offer only Log out`);
        }
      }
      await privatePage.evaluate(() => document.fonts.ready);
      await auditPage(privatePage, `${viewport.name} ${route}`, viewport.width <= 390);
      if (viewport.name === "mobile" || viewport.name === "desktop") await capture(privatePage, `${viewport.name}-route-${route}`);
    }
    if (viewport.width <= 390) {
      await openPreviewHunter(privatePage);
      await auditPage(privatePage, `${viewport.name} character sheet`, true);
    }
    if (viewport.name === "mobile" || viewport.name === "desktop") {
      await auditCharacterPanels(privatePage, viewport);
    }
    await privateContext.close();

    const publicContext = await newContext({ viewport: { width: viewport.width, height: viewport.height } });
    const publicPage = await publicContext.newPage();
    watch(publicPage, `public/${viewport.name}`);
    for (const route of publicRoutes) {
      await publicPage.goto(`${BASE}${route}?preview=off`, { waitUntil: "domcontentloaded" });
      await publicPage.getByText(publicExpected[route], { exact: true }).first().waitFor();
      await publicPage.evaluate(() => document.fonts.ready);
      await auditPage(publicPage, `${viewport.name} public ${route}`, viewport.width <= 390);
    }
    await publicContext.close();
  }

  if (errors.length > 0) throw new Error(`App audit found ${errors.length} issue(s):\n${[...new Set(errors)].join("\n")}`);
  console.log(`App edge audit passed: ${viewports.length} viewports, ${privateRoutes.length} authenticated routes, ${publicRoutes.length} public routes, and every Hunter panel on mobile + desktop.`);
} finally {
  await close();
}
