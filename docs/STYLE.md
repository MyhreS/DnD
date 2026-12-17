# C&S visual style

The game opens like an illustrated book. Give the player a clear view of the scene and a single obvious next action. In the chapel, the brightest elements should be the hunter in the window light, their current condition and the selected chapter.

## Composition

- **Main menu.** Keep the painted skyline visible. Frame the title above the two Play choices and Codex. On a phone, center the title in the usable width and account for the cutout in landscape. Keep sign-in and unavailable actions understandable.
- **Choose a hunter.** Ground the figure, contact shadow and reflection together. Let a short roster end just below Create hunter. Constrain long rosters so the creation action stays within reach.
- **Hunter sheet.** Keep the seven chapters in the same order in both layouts. On desktop the left and right pages frame the standing hunter. On phones the portrait leads and the chapter controls stay within reach at the bottom. Keep text off the hunter's hands and face.
- **Campaign selection.** On desktop keep the selected hunter on the left and campaigns on the right. Switch between the two sides of a chapter in the narrow editor. On phones show the campaigns first. Searching or switching between current and previous sessions should preserve edits.
- **Codex.** Show where a rule comes from. Keep the desktop topic list beside the reading page. On phones allow the reader to scroll through the entry.

## Color and typography

Use [global typography](../src/styles/global.css) and the [realm colors](../src/styles/realm.css). The game uses the dark palette across all screens. Print styles can use white paper.

| Material | Use |
| --- | --- |
| Cinzel, `--font-display` | Chapter titles, short actions and large numbers |
| EB Garamond, `--font-body` | Descriptions, rule text, names and inputs |
| `--ink` and `--ink-dim` | Ivory for values and softer text for secondary information |
| `--gold` and `--gold-dim` | Selected actions, seals, keyboard focus, dividers and fine corner details |
| `--blood` and `--blood-deep` | Health, danger and deliberate primary actions |
| `--veil` and `--veil-strong` | Translucent blue-black surfaces that let the painted light through |

Keep ordinary rows transparent. Use a single fine border to frame a group. Reserve solid color for emphasis. A general button selector must never fill the chapter navigation, meters or stat readouts. Give each meter a symbol, a current value and a maximum. Use ruby for hit points and violet for Madness. A [level seal](../src/features/hunter/components/appsheet/HunterInsignia.tsx) tracks Insight. Show earned levels with a short action, and keep progression reachable after dismissal.

## Sizing and navigation

- At **980 CSS pixels and above**, fit the game in the visible desktop height. Only bounded lists and long text fields should scroll. Keep headings, totals, navigation and action buttons outside those lists. Use a detail page for an extended task. Hiding overflow alone can strand a button below the screen.
- Below 980 pixels, allow vertical scrolling. Leave room for the top safe area, keyboard, bottom chapter bar and home indicator. Keep phone text inputs at least 16px and aim for 44px touch targets.
- Reuse [HunterBook](../src/features/hunter/components/appsheet/HunterBook.tsx) and [SheetSpread](../src/features/hunter/components/appsheet/SheetSpread.tsx) for both the full sheet and the [compact sheet](../src/features/hunter/components/LiveHunterSheet.tsx). Keep one editor mounted while turning chapters. Use [SheetSections](../src/features/hunter/components/character-sheet/SheetSections.tsx) for related choices within a detail page.
- Place **Back** at the upper left. Step out one level at a time. Preserve focus, draft values and the hunter's angle. Save indicators must not push the sheet down. Label icon buttons, make focus visible and give each dialog a keyboard exit.

## Movement

Anchor rain, mist and firelight to the [painting](../src/world/artwork/LivingPaint.tsx). The effects and the painting must crop together. Turn the page forward when opening a location and back when leaving it. Keep the outgoing controls visible until the fold covers them, then reveal the incoming controls at their final position. Changing a stat, typing or receiving a live update should leave the page still.

Drag horizontally on [the figure](../src/world/TurnHunter.tsx) to rotate. With the figure focused, Left and Right turn it by 15 degrees. Home, Enter or a double-click faces forward. Keep vertical scrolling available to touch users. Respect Reduce Motion and provide a still portrait when WebGL is unavailable.

## Regression checks

Use synthetic profiles. Run `bun run check`, `bun run e2e:hunter-folio`, `bun run e2e:upgrade`, `bun run e2e:artwork` and `bun run e2e:audit`. The hunter test runs Chromium and WebKit. Both Playwright engines must be installed.

- Test 980 × 540, 1024 × 600, 1280 × 720 and 1440 × 900. Check both sides of the 980px breakpoint, a long inventory and the smallest phone layout.
- Visit every chapter in both layouts. Open equipment, confirm the armor slots and carrying points never overlap, and navigate tabs with the arrow keys.
- Change HP in the campaign list, return to the roster and open the full sheet. Check the updated value, the save indicator and the pending upgrade path.
- Test a forward and reverse page turn, an immediate reversal, a resize, keyboard navigation and Reduce Motion.

## Phone checks

Test in the browser **and from an installed Home Screen icon** on each supported phone platform. Browser viewport tests alone cannot verify the status bar, safe areas or standalone launch.

1. Open the test build in Safari on iPhone or Chrome on Android. Choose **Add to Home Screen** or **Install app**.
2. Leave the browser and launch **C&S** from the icon. Check the splash, title centering, sign-in and top controls in standalone mode.
3. Choose a hunter, turn the figure, edit a value and open a detail page. Check the on-screen keyboard, chapter bar, Back, safe areas and home indicator.
4. Where orientation is supported, rotate and return to portrait. Background and reopen the app. Verify the sheet height, scroll position, edits and page turns after returning.
5. Repeat with Reduce Motion. Record the device, OS, browser and standalone results separately.
