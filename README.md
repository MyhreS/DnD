# Catacombs & Starspawns

[Open C&S](https://dandd-ea955.web.app) to choose a hunter, join a campaign or look up a rule. The Codex is public. Both Play choices stay visible while signed out and require Google sign-in.

## Play as hunter

1. Select a hunter to see your campaigns, or choose **Create hunter**. The guide takes you through class, background, ability scores, training and equipment. Review your choices before saving.
2. Use **Edit** beside a hunter to open the full sheet. Drag the figure to turn it. Choose **Hit points** or **Madness** to update your condition. Select a stat to see how it was calculated.
3. In **Campaigns**, accept an invitation or open a current session. Your selected hunter stays editable beside the list on desktop and below it on a phone.
4. **Back** returns one step. From the campaign list it returns to **Choose a hunter**.

Choose **Change appearance** when naming a hunter or reviewing your choices. For a saved hunter, open **Edit** and select the portrait icon at the top right. You can also find **Change appearance** under **Hunter & build**.

Drag the figure to turn it, or use the arrow keys. The magnifying glass shows a close-up. Choose **Use appearance** to keep a look across class changes. To follow your class again, select **Class default** and then **Use appearance**. Changing your appearance leaves your class, abilities and gear alone.

| Chapter | What to look for |
| --- | --- |
| Hunter | Vitals, resources, combat stats, level and Insight |
| Skills | Ability scores, saves, skills and proficiency |
| Talents | Class abilities, feats, training and Whispers |
| Armor | Worn armor, add-ons, carrying slots and armor rules |
| Pack | Inventory, weight, storage and gold |
| Journal | Personal writing and session notes |
| Origin | Class, background and build |

Ordinary edits save automatically. Earned levels can wait. Select the level seal to review your Insight, complete choices and save the upgrade. **Settings** contains **Log out**.

## Campaigns

A campaign can contain many sessions. A session can include multiple battles. Choose **Play as DM** from the main menu to create or continue a campaign. Under **My sessions**, you can search by campaign, session or DM and choose **Previous** to revisit earlier sessions.

In your campaign, open **Media** and select **PDFs** to find a book or sheet. Use **Upload files** to add one. Select a PDF to read it, turn pages, enter a page number or zoom in. **Expand PDF** opens the full reader, where you can search pages that contain text. Scans without a text layer can still be read and zoomed. PDFs stay on the DM’s screen.

Choose **Open TV** and move the second window to the table display. **Table display ready** means it’s connected and waiting. Click the window or press **F** for full screen. Keep the DM tab visible while sharing. **Blank TV** brings back the welcome screen. **Blackout** turns the screen completely black. Both stop video and keep audio playing.

In **Media**, select a file to preview it privately. **Add to queue** lines up an image, video or sound without changing the TV. For audio, choose music, ambience or effect. Use **Queue** to change the order or remove files. **Show next** or **Play next** sends one file at a time from any campaign chapter. The queue stays available if you close the TV and clears when you leave or reload the campaign.

## Install on a phone

Open C&S in Safari on iPhone or Chrome on Android. Use **Share → Add to Home Screen** on iPhone or the browser's **Add to Home screen** or **Install app** command on Android. Launch **C&S** from the new icon. See the [phone test checklist](docs/STYLE.md#phone-checks) for installed-app testing.

## Development

- [Visual style and testing](docs/STYLE.md) covers artwork, responsive screens, motion and controls.
- [Project instructions](CLAUDE.md) cover local setup, architecture and release.
- [Rules transcriptions](docs/rules/) are the reference for the rule engine. Only player sources belong in the Codex. Keep the hidden condition sheet out of player builds.
- [Session availability](docs/ADR-001-single-active-session.md) records the original decision to reserve a single active seat per user.

Run `bun run check` before opening a pull request. Use the [isolated hunter tests](scripts/e2e-hunter-folio.mjs) to check both sheet layouts without signing in or modifying saved hunters. Run `bun run e2e:hunter-appearance` for the appearance picker, 3D figures, portrait fallback and creation flow on desktop and phone.
