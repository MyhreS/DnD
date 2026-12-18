import { devices } from "playwright";
import { previewFixture } from "./preview-fixture.mjs";

const { BASE, newContext, close } = await previewFixture(5199);

function watch(page, errors) {
  page.on("pageerror", (error) => errors.push(String(error)));
  page.on("dialog", (dialog) => {
    errors.push(`Unexpected browser dialog: ${dialog.message()}`);
    void dialog.dismiss();
  });
  page.on("console", (message) => {
    if (message.type() === "error" && !message.text().includes("Failed to load resource")) errors.push(message.text());
  });
}

async function assertHunterLobby(page) {
  const lobby = page.getByRole("region", { name: "Live campaigns" });
  await lobby.getByRole("navigation", { name: "Current campaigns" }).waitFor({ state: "attached" });
  if (
    await lobby.getByRole("searchbox").count() ||
    await lobby.getByRole("button", { name: /previous campaigns/i }).count() ||
    await lobby.getByRole("link", { name: /play as DM/i }).count() ||
    await lobby.getByText("The Old Cathedral", { exact: true }).count()
  ) {
    throw new Error("The hunter lobby should show only invitations and current campaigns");
  }
}

async function assertRoomForInvitations(page, requests) {
  await page.setViewportSize({ width: 980, height: 540 });
  await page.evaluate(() => document.fonts.ready);
  // Stress the layout without adding invitations to the test player's account.
  const reachable = await requests.evaluate((list) => {
    const row = list.querySelector("article");
    const extra = Array.from({ length: 4 }, () => row.cloneNode(true));
    list.append(...extra);
    try {
      const title = document.querySelector(".game-card-title");
      const box = title.getBoundingClientRect();
      const visible = document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2);
      list.scrollTop = list.scrollHeight;
      return title.contains(visible) && extra.at(-1).getBoundingClientRect().bottom <= list.getBoundingClientRect().bottom + 1;
    } finally {
      extra.forEach((element) => element.remove());
      list.scrollTop = 0;
    }
  });
  if (!reachable) throw new Error("Invitations or the current campaign became unreachable on a small desktop");
  await page.setViewportSize({ width: 1440, height: 1000 });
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

async function assertDocumentScrolls(page, label) {
  await page.evaluate(() => {
    window.scrollTo(0, 0);
    const probe = document.createElement("div");
    probe.dataset.scrollProbe = "true";
    probe.style.height = "1200px";
    document.querySelector(".game-table")?.append(probe);
  });
  await page.mouse.wheel(0, 500);
  await page.waitForTimeout(100);
  const report = await page.evaluate(() => ({
    scrollY: window.scrollY,
    overflow: document.body.style.overflow,
  }));
  await page.evaluate(() => {
    document.querySelector('[data-scroll-probe="true"]')?.remove();
    window.scrollTo(0, 0);
  });
  if (report.overflow === "hidden" || report.scrollY === 0) {
    throw new Error(`${label} did not scroll: ${JSON.stringify(report)}`);
  }
}

const errors = [];
try {

  const ownerContext = await newContext({ viewport: { width: 1440, height: 1000 } });
  await ownerContext.addInitScript(() => {
    localStorage.setItem("cs-theme", "dark");
  });
  const owner = await ownerContext.newPage();
  watch(owner, errors);
  await owner.goto(`${BASE}/play/hunter/games?preview=user.player&game=invite`, { waitUntil: "domcontentloaded" });
  const desktopRequest = owner.getByRole("region", { name: "Session requests" });
  await desktopRequest.getByText("The Ashen Cathedral", { exact: true }).waitFor();
  await desktopRequest.getByText("Second DM invited you. Accepting will leave your current session.", { exact: true }).waitFor();
  await assertHunterLobby(owner);
  await assertNoHorizontalOverflow(owner, "Desktop session request");
  await owner.screenshot({ path: "screenshots/session-switch-request-desktop.png", fullPage: true });
  await assertRoomForInvitations(owner, desktopRequest);
  await desktopRequest.getByRole("button", { name: "Decline", exact: true }).click();
  await desktopRequest.waitFor({ state: "detached" });
  await owner.goto(`${BASE}/play/hunter/games?preview=user.player&game=empty`, { waitUntil: "domcontentloaded" });
  await owner.getByRole("heading", { name: "Campaigns", exact: true }).waitFor();
  await owner.getByText("No current campaigns.", { exact: true }).waitFor();
  await assertHunterLobby(owner);
  if (await owner.getByRole("button", { name: "Create session", exact: true }).count()) {
    throw new Error("Sessions must belong to a saved campaign");
  }
  await owner.locator(".games-menu").evaluate((element) => Promise.all(element.getAnimations().map((animation) => animation.finished)));
  await assertNoHorizontalOverflow(owner, "Desktop Games menu");
  await owner.screenshot({ path: "screenshots/games-menu-empty-desktop.png", fullPage: true });

  await owner.setViewportSize({ width: 390, height: 844 });
  await assertNoHorizontalOverflow(owner, "Mobile Games menu");
  await owner.screenshot({ path: "screenshots/games-menu-empty-mobile.png", fullPage: true });
  await owner.setViewportSize({ width: 1440, height: 1000 });

  await owner.getByRole("link", { name: "Back", exact: true }).click();
  await owner.getByRole("heading", { name: "Choose a hunter" }).waitFor();
  await owner.getByRole("link", { name: "Back", exact: true }).click();
  await owner.waitForURL(`${BASE}/`);
  const menu = owner.getByRole("navigation", { name: "Main menu" });
  await menu.getByRole("link", { name: /as hunter/i }).waitFor();
  await menu.getByRole("link", { name: /as DM/i }).waitFor();
  await menu.getByRole("link", { name: "Codex" }).waitFor();
  await owner.screenshot({ path: "screenshots/main-menu-desktop.png", fullPage: true });
  await menu.getByRole("link", { name: /as DM/i }).click();
  await owner.getByLabel("New campaign").fill("The Long Night");
  await owner.getByRole("button", { name: "Create campaign", exact: true }).click();
  await owner.getByRole("button", { name: "New session", exact: true }).click();
  await owner.getByLabel("Session name").fill("Night of the Pale Moon");
  const search = owner.getByLabel("Search for a player or Hunter");
  await search.fill("Eileen");
  const searchResults = owner.getByLabel("Hunter search results");
  await searchResults.getByText("No matching Hunters.", { exact: true }).waitFor();
  if (await searchResults.getByRole("button", { name: /Eileen the Crow/ }).count()) {
    throw new Error("Session creator can add their own Hunter");
  }
  await search.fill("Gascoigne");
  const gascoigne = searchResults.getByRole("button", { name: /Gascoigne/ });
  await gascoigne.waitFor();
  await gascoigne.getByText("Preview Hunter · Bloodbound · Level 3", { exact: true }).waitFor();
  await gascoigne.click();
  await owner.getByRole("button", { name: "Create session", exact: true }).click();
  await owner.getByRole("heading", { name: "Night of the Pale Moon" }).waitFor();
  await owner.getByRole("button", { name: /‹ Sessions$/ }).click();
  const currentGames = owner.getByRole("navigation", { name: "Saved sessions" });
  const currentGameRow = currentGames.getByRole("button", { name: /Night of the Pale Moon/ });
  await currentGameRow.waitFor();
  await owner.screenshot({ path: "screenshots/games-menu-current-desktop.png", fullPage: true });
  await currentGameRow.click();
  if (await owner.getByText(/player ready|players ready|View party|Add players/).count()) {
    throw new Error("DM session body duplicates player management");
  }
  if (await owner.getByRole("button", { name: "Create session", exact: true }).count()) {
    throw new Error("Session owner can create a second active session");
  }

  const waitingRoom = owner.getByRole("region", { name: "Waiting room" });
  await waitingRoom.getByRole("heading", { name: "Hunters", exact: true }).waitFor();
  await waitingRoom.getByText("1 Hunter joined", { exact: true }).waitFor();
  const managePlayersButton = owner.getByRole("button", { name: "Manage players", exact: true });
  if (await managePlayersButton.count() !== 1) throw new Error("DM should have exactly one Manage players entry point");
  const discardSessionButton = waitingRoom.getByRole("button", { name: "Discard session", exact: true });
  const discardPresentation = await discardSessionButton.evaluate((button) => {
    const box = button.getBoundingClientRect();
    return {
      text: button.textContent?.trim(),
      svgCount: button.querySelectorAll("svg").length,
      width: box.width,
      height: box.height,
      dangerClass: button.classList.contains("btn-danger"),
    };
  });
  if (discardPresentation.text || discardPresentation.svgCount !== 1 || discardPresentation.dangerClass
      || Math.abs(discardPresentation.width - discardPresentation.height) > 1) {
    throw new Error(`Discard session should be a square, icon-only control: ${JSON.stringify(discardPresentation)}`);
  }
  if (await owner.getByRole("region", { name: "Session notes" }).count()) {
    throw new Error("Session notes remain on the game page instead of the Hunter sheet");
  }
  // A session sheet closes without changing the URL. The departing page
  // should still carry that party member's name and matching portrait.
  await owner.emulateMedia({ reducedMotion: "no-preference" });
  await waitingRoom.getByRole("button", { name: "Open Gascoigne character sheet", exact: true }).click();
  const waitingRoomSheet = owner.getByRole("dialog", { name: "Character sheet" });
  await waitingRoomSheet.waitFor();
  await owner.locator('.artwork-world[data-room="sheet"]:not([data-moving])').evaluate((stage) => {
    const hunter = stage.querySelector('[data-place="sheet"] .hunter-render').dataset.hunter;
    const observer = new MutationObserver(() => {
      observer.disconnect();
      const front = stage.querySelector("[data-front]");
      window.sheetReturn = stage.dataset.direction === "backward" &&
        front?.querySelector(".hunter-render")?.dataset.hunter === hunter &&
        front.querySelector("[data-ink] .hunter-stage h1")?.textContent === "Gascoigne" &&
        document.querySelector("#root > .campaign-desk")?.checkVisibility({ visibilityProperty: true });
    });
    observer.observe(stage, { attributeFilter: ["data-direction"] });
  });
  await waitingRoomSheet.getByRole("button", { name: /Back/ }).click();
  await waitingRoomSheet.waitFor({ state: "hidden" });
  await owner.locator('.artwork-world[data-room="council"]:not([data-moving])').waitFor();
  if (!await owner.evaluate(() => window.sheetReturn)) throw new Error("Session sheet lost its contents during Back");
  await owner.emulateMedia({ reducedMotion: "reduce" });
  await managePlayersButton.click();
  const managePlayers = owner.getByRole("dialog", { name: "Manage players" });
  await managePlayers.getByText("Preview Hunter · Bloodbound · Level 3", { exact: true }).waitFor();
  await owner.screenshot({ path: "screenshots/manage-players-desktop.png" });
  await managePlayers.getByRole("button", { name: /Gascoigne/ }).click();
  const characterSheet = owner.getByRole("dialog", { name: "Character sheet" });
  await characterSheet.waitFor();
  await characterSheet.getByRole("button", { name: /Back/ }).click();
  await characterSheet.waitFor({ state: "hidden" });

  await managePlayers.getByPlaceholder("Search player or Hunter…").fill("Eileen");
  if (await managePlayers.getByRole("button", { name: /Eileen the Crow/ }).count()) {
    throw new Error("Session creator can add their own Hunter after session creation");
  }
  await managePlayers.getByRole("button", { name: "Done", exact: true }).click();
  await assertNoHorizontalOverflow(owner, "Desktop waiting room");
  await owner.screenshot({ path: "screenshots/game-waiting-room-desktop.png", fullPage: true });

  await owner.setViewportSize({ width: 390, height: 844 });
  await managePlayersButton.click();
  await managePlayers.getByText("Preview Hunter · Bloodbound · Level 3", { exact: true }).waitFor();
  await assertNoHorizontalOverflow(owner, "Mobile Manage players dialog");
  await owner.screenshot({ path: "screenshots/manage-players-mobile.png" });
  const rosterSearch = managePlayers.getByPlaceholder("Search player or Hunter…");
  await rosterSearch.fill("Henryk");
  await managePlayers.getByRole("button", { name: "Invite Henryk", exact: true }).click();
  const cancelInvite = managePlayers.getByRole("button", { name: "Cancel request" });
  await cancelInvite.waitFor();
  if (await rosterSearch.inputValue()) throw new Error("An invitation left an empty search result over the roster.");
  await cancelInvite.click();
  await cancelInvite.waitFor({ state: "detached" });
  await managePlayers.getByRole("button", { name: "Done", exact: true }).click();
  if (await owner.evaluate(() => document.body.style.overflow === "hidden")) {
    throw new Error("Closing the session roster left document scrolling locked");
  }
  await assertNoHorizontalOverflow(owner, "Mobile waiting room");
  await owner.screenshot({ path: "screenshots/game-waiting-room-mobile.png", fullPage: true });
  await owner.setViewportSize({ width: 1440, height: 1000 });

  await owner.getByRole("button", { name: "Start session" }).click();
  if (await owner.getByRole("region", { name: "Session notes" }).count()) {
    throw new Error("Session notes remain on the active game page instead of the Hunter sheet");
  }
  if (await owner.getByTestId("session-clock").count()) throw new Error("Session timer is still visible.");
  if (await owner.getByRole("button", { name: /^(Pause|Resume)$/ }).count()) throw new Error("Session timer controls are still visible.");
  await owner.getByRole("heading", { name: "Ready for battle", exact: true }).waitFor();
  const sessionOptions = owner.getByLabel("Session options", { exact: true });
  for (const label of ["Manage players", "Create item", "Manage enemies", "End session"]) {
    if (await owner.getByRole("button", { name: label, exact: true }).isVisible()) {
      throw new Error(`${label} should stay hidden until Session options is opened`);
    }
  }
  await assertNoHorizontalOverflow(owner, "Desktop active session");
  await owner.screenshot({ path: "screenshots/game-active-session-desktop.png", fullPage: true });
  await owner.setViewportSize({ width: 390, height: 844 });
  await assertNoHorizontalOverflow(owner, "Mobile active session");
  await assertDocumentScrolls(owner, "Mobile active session");
  await owner.screenshot({ path: "screenshots/game-active-session-mobile.png", fullPage: true });
  await owner.setViewportSize({ width: 1440, height: 1000 });
  await sessionOptions.click();
  await owner.getByRole("button", { name: "Manage players", exact: true }).waitFor();
  await owner.getByRole("button", { name: "Create item", exact: true }).waitFor();
  await owner.getByRole("button", { name: "End session", exact: true }).waitFor();
  await owner.screenshot({ path: "screenshots/game-session-options-desktop.png", fullPage: true });
  await owner.setViewportSize({ width: 390, height: 844 });
  await assertNoHorizontalOverflow(owner, "Mobile session options");
  await owner.screenshot({ path: "screenshots/game-session-options-mobile.png", fullPage: true });
  await owner.setViewportSize({ width: 1440, height: 1000 });
  await owner.getByRole("button", { name: "Manage enemies", exact: true }).click();
  const enemyLibrary = owner.getByRole("dialog", { name: "Manage enemies" });
  await enemyLibrary.getByRole("button", { name: "New enemy" }).click();
  const enemyEditor = owner.getByRole("dialog", { name: "New enemy" });
  await enemyEditor.getByLabel("Name").fill("Moon Beast");
  await enemyEditor.getByLabel("Max HP").fill("30");
  await enemyEditor.getByRole("spinbutton", { name: "Initiative", exact: true }).fill("16");
  await enemyEditor.getByRole("spinbutton", { name: "AC", exact: true }).fill("14");
  await enemyEditor.getByLabel("Private notes").fill("Howls when bloodied.");
  const hideEnemyHp = enemyEditor.getByLabel("Hide exact HP from players");
  if (!await hideEnemyHp.isChecked()) throw new Error("New enemies should hide exact HP by default");
  await hideEnemyHp.uncheck();
  await hideEnemyHp.check();
  await assertNoHorizontalOverflow(owner, "Enemy editor desktop");
  await owner.screenshot({ path: "screenshots/enemy-editor-desktop.png" });
  await owner.setViewportSize({ width: 390, height: 844 });
  await assertNoHorizontalOverflow(owner, "Enemy editor mobile");
  await owner.screenshot({ path: "screenshots/enemy-editor-mobile.png" });
  await owner.setViewportSize({ width: 1440, height: 1000 });
  await enemyEditor.getByLabel("Add to the current battle after saving").check();
  await enemyEditor.getByRole("button", { name: "Save enemy", exact: true }).click();
  await enemyLibrary.getByText("Moon Beast", { exact: true }).waitFor();
  await assertNoHorizontalOverflow(owner, "Enemy library desktop");
  await owner.screenshot({ path: "screenshots/enemy-library-desktop.png", fullPage: true });
  await owner.setViewportSize({ width: 390, height: 844 });
  await assertNoHorizontalOverflow(owner, "Enemy library mobile");
  await owner.screenshot({ path: "screenshots/enemy-library-mobile.png", fullPage: true });
  await owner.setViewportSize({ width: 1440, height: 1000 });
  await enemyLibrary.getByRole("button", { name: "Done", exact: true }).click();
  await owner.getByRole("button", { name: "Start battle", exact: true }).click();
  const battlePicker = owner.getByRole("dialog", { name: "Choose enemies" });
  await owner.screenshot({ path: "screenshots/start-battle-picker-desktop.png", fullPage: true });
  await owner.setViewportSize({ width: 390, height: 844 });
  await assertNoHorizontalOverflow(owner, "Start battle picker mobile");
  await owner.screenshot({ path: "screenshots/start-battle-picker-mobile.png", fullPage: true });
  await owner.setViewportSize({ width: 1440, height: 1000 });
  await battlePicker.getByRole("button", { name: "Start battle", exact: true }).click();
  await owner.getByTestId("session-battle-screen").waitFor();
  await owner.locator(".battle-name").getByText("Moon Beast", { exact: true }).waitFor();
  await owner.getByRole("button", { name: /Session$/ }).click();
  await owner.getByRole("button", { name: "Return to battle", exact: true }).waitFor();
  await owner.getByRole("button", { name: "Return to battle", exact: true }).click();
  await owner.getByTestId("session-battle-screen").waitFor();
  await owner.getByLabel("Battle options").click();
  await owner.getByRole("button", { name: "End battle", exact: true }).click();
  const endBattleDialog = owner.getByRole("alertdialog", { name: "End battle?" });
  await endBattleDialog.getByText("Everyone will return to the session view. Initiative, conditions, enemies, and damage stay saved.", { exact: true }).waitFor();
  if (!await endBattleDialog.getByRole("button", { name: "Keep battling" }).evaluate((element) => element === document.activeElement)) {
    throw new Error("Battle confirmation did not focus its safe action");
  }
  await owner.locator(".confirm-dialog-backdrop").evaluate((element) => Promise.all(
    element.getAnimations({ subtree: true }).map((animation) => animation.finished),
  ));
  await owner.screenshot({ path: "screenshots/end-battle-confirmation-desktop.png" });
  await owner.setViewportSize({ width: 390, height: 844 });
  await assertNoHorizontalOverflow(owner, "Mobile end-battle confirmation");
  await owner.screenshot({ path: "screenshots/end-battle-confirmation-mobile.png" });
  await owner.setViewportSize({ width: 1440, height: 1000 });
  await endBattleDialog.getByRole("button", { name: "Keep battling" }).click();
  await endBattleDialog.waitFor({ state: "detached" });
  await owner.getByTestId("session-battle-screen").waitFor();
  await owner.getByLabel("Battle options").click();
  await owner.getByRole("button", { name: "End battle", exact: true }).click();
  await owner.getByRole("alertdialog", { name: "End battle?" }).getByRole("button", { name: "End battle" }).click();
  await owner.getByTestId("session-battle-screen").waitFor({ state: "detached" });

  await sessionOptions.click();
  await owner.getByRole("button", { name: "End session" }).click();
  const endSessionDialog = owner.getByRole("alertdialog", { name: "End session?" });
  await endSessionDialog.getByText("The party, enemies, and damage will be saved in session history.", { exact: true }).waitFor();
  await owner.keyboard.press("Escape");
  await endSessionDialog.waitFor({ state: "detached" });
  await sessionOptions.click();
  await owner.getByRole("button", { name: "End session" }).click();
  await owner.getByRole("alertdialog", { name: "End session?" }).getByRole("button", { name: "End session" }).click();
  await owner.getByText("Session history", { exact: true }).waitFor();
  await owner.getByText("1 player attended", { exact: true }).waitFor();
  await owner.getByRole("button", { name: "Resume session", exact: true }).waitFor();
  await owner.getByRole("button", { name: /‹ Sessions$/ }).click();
  await currentGameRow.getByText(/Ended/).waitFor();
  await owner.screenshot({ path: "screenshots/games-menu-previous-desktop.png", fullPage: true });
  await owner.getByRole("button", { name: "New session", exact: true }).click();
  await owner.getByLabel("Session name").fill("Throwaway lobby");
  await owner.getByRole("button", { name: "Create session", exact: true }).click();
  await owner.getByRole("heading", { name: "Throwaway lobby" }).waitFor();
  await owner.getByRole("region", { name: "Waiting room" }).getByText("No Hunters have joined yet.", { exact: true }).waitFor();
  // Directly seating a player records attendance. Keep that action in the
  // disposable lobby, separate from the one-player session history check.
  await owner.setViewportSize({ width: 320, height: 568 });
  await managePlayersButton.click();
  await rosterSearch.fill("Henryk");
  const addNow = managePlayers.getByRole("button", { name: "Add Henryk now", exact: true });
  await addNow.waitFor();
  await assertNoHorizontalOverflow(owner, "Mobile invitation and direct add");
  await addNow.click();
  const seated = managePlayers.locator(".game-dialog-player").filter({ hasText: "Henryk" });
  await seated.getByRole("button", { name: "Remove", exact: true }).click();
  await seated.waitFor({ state: "detached" });
  await managePlayers.getByRole("button", { name: "Done", exact: true }).click();
  await owner.setViewportSize({ width: 1440, height: 1000 });
  await owner.getByRole("button", { name: "Discard session" }).waitFor();
  await owner.getByRole("button", { name: "Discard session" }).click();
  const discardSessionDialog = owner.getByRole("alertdialog", { name: "Discard session?" });
  await discardSessionDialog.getByText("This unstarted session will be removed and will not appear in session history.", { exact: true }).waitFor();
  await discardSessionDialog.getByRole("button", { name: "Discard session" }).click();
  await currentGameRow.waitFor();
  if (await owner.getByText("Throwaway lobby", { exact: true }).count()) {
    throw new Error("Discarded lobby was retained in session history");
  }
  await owner.screenshot({ path: "screenshots/game-page-owner-history-desktop.png", fullPage: true });

  const playerContext = await newContext({ ...devices["iPhone 13"] });
  await playerContext.addInitScript(() => {
    localStorage.setItem("cs-theme", "light");
  });
  const player = await playerContext.newPage();
  watch(player, errors);
  await player.goto(`${BASE}/play/hunter/games?preview=user.player&game=invite`, { waitUntil: "domcontentloaded" });
  const mobileRequest = player.getByRole("region", { name: "Session requests" });
  await mobileRequest.getByRole("button", { name: "Join and switch", exact: true }).waitFor();
  await assertNoHorizontalOverflow(player, "Mobile session request");
  await player.screenshot({ path: "screenshots/session-switch-request-mobile.png", fullPage: true });
  await mobileRequest.getByRole("button", { name: "Join and switch", exact: true }).click();
  await player.getByRole("heading", { name: "The Ashen Cathedral", exact: true }).waitFor();
  await mobileRequest.waitFor({ state: "detached" });
  await player.goto(`${BASE}/play/hunter/games?preview=user.player`, { waitUntil: "domcontentloaded" });
  await player.getByRole("heading", { name: "Campaigns", exact: true }).waitFor();
  await player.getByRole("navigation", { name: "Current campaigns" }).getByRole("button", { name: /The Sunless Vault/ }).waitFor();
  await player.waitForTimeout(400);
  await assertNoHorizontalOverflow(player, "Mobile current Games menu");
  await player.screenshot({ path: "screenshots/games-menu-current-mobile.png", fullPage: true });
  const playerLinks = await player.getByRole("banner").getByRole("link").allTextContents();
  if (playerLinks.includes("Menu")) throw new Error(`Landing page remains in mobile navigation: ${JSON.stringify(playerLinks)}`);
  if (playerLinks.includes("DM")) throw new Error(`Legacy DM page remains in player navigation: ${JSON.stringify(playerLinks)}`);
  await player.getByRole("link", { name: "Back", exact: true }).click();
  await player.getByRole("heading", { name: "Choose a hunter" }).waitFor();
  await player.getByRole("link", { name: "Back", exact: true }).click();
  await player.waitForURL(`${BASE}/`);
  await player.getByRole("navigation", { name: "Main menu" }).waitFor();
  await player.screenshot({ path: "screenshots/main-menu-mobile.png", fullPage: true });
  await player.goto(`${BASE}/play/hunter/games?preview=user.player&game=history`, { waitUntil: "domcontentloaded" });
  await player.getByRole("heading", { name: "Campaigns", exact: true }).waitFor();
  await player.getByRole("navigation", { name: "Current campaigns" }).getByRole("button", { name: /The Sunless Vault/ }).click();
  await player.getByRole("heading", { name: "The Sunless Vault", exact: true }).waitFor();
  const liveBattle = player.getByTestId("session-battle-screen");
  await liveBattle.getByRole("button", { name: "Session", exact: true }).click();
  await player.getByRole("button", { name: "Return to battle", exact: true }).click();
  await liveBattle.getByRole("button", { name: "Session", exact: true }).click();
  await player.getByText("Your Hunter", { exact: true }).waitFor();
  if (await player.getByRole("region", { name: "Session notes" }).count()) {
    throw new Error("The player game page still duplicates notes from the Hunter sheet");
  }
  await player.getByRole("button", { name: "Open sheet", exact: true }).click();
  const playerSheet = player.getByRole("dialog", { name: "Character sheet" });
  await playerSheet.waitFor();
  await playerSheet.getByRole("button", { name: /Back/ }).click();
  await playerSheet.waitFor({ state: "hidden" });
  if (await player.getByText("The Old Cathedral", { exact: true }).count()) {
    throw new Error("A previous session is visible on the active Hunter screen");
  }
  if (await player.getByText("Cleric Beast", { exact: true }).count()) throw new Error("Normal player session page exposes the encounter roster");
  if (await player.getByText("Players", { exact: true }).count()) throw new Error("Normal player session page exposes the party roster");
  await player.getByRole("link", { name: "Campaigns", exact: true }).click();
  await player.getByRole("navigation", { name: "Current campaigns" }).getByRole("button", { name: /The Sunless Vault/ }).waitFor();
  await assertHunterLobby(player);
  await assertNoHorizontalOverflow(player, "Mobile Hunter lobby");
  await player.screenshot({ path: "screenshots/games-menu-current-only-mobile.png", fullPage: true });

  // The DM's My sessions link is still a complete session browser.
  await player.goto(`${BASE}/game?preview=user.player&game=history`, { waitUntil: "domcontentloaded" });
  await player.getByRole("link", { name: /Play as DM/ }).waitFor();
  const campaignSearch = player.getByRole("searchbox", { name: "Search campaigns" });
  const activeSession = player.getByRole("button", { name: /The Sunless Vault/ });
  await activeSession.waitFor();
  await campaignSearch.fill("no match");
  await activeSession.waitFor({ state: "hidden" });
  await campaignSearch.clear();
  await activeSession.waitFor();
  await player.getByRole("button", { name: "Show previous campaigns", exact: true }).click();
  await player.getByRole("navigation", { name: "Previous campaigns" }).getByRole("button", { name: /The Old Cathedral/ }).waitFor();
  await assertNoHorizontalOverflow(player, "Mobile previous Games menu");
  await player.screenshot({ path: "screenshots/games-menu-previous-mobile.png", fullPage: true });
  await player.getByText("The Old Cathedral", { exact: true }).click();
  await player.getByText("Session history", { exact: true }).waitFor();
  if (await player.getByRole("button", { name: "Return to battle", exact: true }).count()) {
    throw new Error("A previous game should not offer a return to its ended battle");
  }
  await assertNoHorizontalOverflow(player, "Mobile Game page");
  await player.screenshot({ path: "screenshots/game-page-player-mobile.png", fullPage: true });

  await player.goto(`${BASE}/dm?preview=user.player`, { waitUntil: "domcontentloaded" });
  await player.waitForURL(/\/play\/dm(?:\?|$)/);
  await player.goto(`${BASE}/profile?preview=user.player`, { waitUntil: "domcontentloaded" });
  await player.getByRole("button", { name: "Log out", exact: true }).waitFor();
  const profileText = await player.locator("main").innerText();
  for (const removed of ["Dungeon Master mode", "Role switcher", "Admin · Party access"]) {
    if (profileText.includes(removed)) throw new Error(`Removed settings UI is still visible: ${removed}`);
  }
  await playerContext.close();
  await ownerContext.close();

  if (errors.length) throw new Error(`Browser errors:\n${errors.join("\n")}`);
  console.log("Games page E2E passed: compact menus, scrollable active sessions, progressive session controls, battle flow, saved history, player visibility, and responsive layout.");
} finally {
  await close();
}
