# Catacombs & Starspawns

[Open C&S](https://dandd-ea955.web.app) to choose a hunter, join a campaign or look up a rule. The Codex is public. Both Play choices stay visible while signed out and require Google sign-in.

## Play as hunter

1. Select a hunter to see your campaigns, or choose **Create hunter**. The guide takes you through class, background, ability scores, training and equipment. Review your choices before saving.
2. Use **Edit** beside a hunter to open the full sheet. Drag the figure to turn it. Choose **Hit points** or **Madness** to update your condition. Select a stat to see how it was calculated.
3. In **Campaigns**, type the six letters and numbers from your DM and choose **Join campaign**. The dash appears automatically. You can also paste the whole code. Next time, open the saved campaign. Your hunter stays editable while you wait and the session opens when your DM starts it.
4. In a live session, tap any shared map to enlarge it. Choose **Enable sound** to hear the DM’s audio when you play remotely. Leave it off if you can already hear the music in the room.
5. In battle, the turn order shows who is acting. **Your battle** lists your health, armor class and initiative and tells you when you’re next. Choose **Sheet** to open your character.
6. **Back** returns one step. From the campaign list it returns to **Choose a hunter**.

Choose **Change figure** beside any saved hunter on **Choose a hunter**. You can also open **Edit** and select the portrait icon at the top right. During creation or under **Hunter & build**, choose **Change appearance**.

Drag the figure to turn it, or use the arrow keys. The magnifying glass shows a close-up. Choose **Use appearance** to keep a look across class changes. To follow your class again, select **Class default** and then **Use appearance**. Changing your appearance leaves your class, abilities and gear alone.

The gallery shows your class first. Each hunter breathes and shifts their weight as a breeze catches their clothes. The six mages also cast spells, and any class can choose one. Tap a spell symbol to play it, or hover over it to see its name. Cinder Magus can throw a phoenix, wield twin flames or summon a firestorm.

These actions are cosmetic. With Reduce Motion enabled, hunters stay still and tapping a symbol shows a still pose. Devices without 3D support show the illustrated portrait.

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

The campaign code stays at the top right of the desk and the session screen. Select the code on the desk to copy it. Open **Controls → Players** to see everyone who has joined, check who is in the current session and read their character sheets. Create a session and choose **Start session** when the table is ready.

To try both roles online, use two browser profiles with different accounts. Sign in as DM in one. In the other, choose **Play as Hunter**, select a hunter and join with the DM’s code. Each account can play in one live session at a time.

The DM can open a shop during a session. Choose **Shop & loot → Open shop**, search the catalogue or add custom items, then set the prices and notes. The hunter can **Ask to buy**. On approval the hunter pays the listed price and receives the item. Live purchases change the hunter’s saved gold and inventory. Use the [local arena](#play-both-sides-locally) for a disposable game.

In your campaign, open **Media** and select **PDFs** to find a book or sheet. Use **Upload files** to add one. Select a PDF to read it, turn pages, enter a page number or zoom in. **Expand PDF** opens the full reader, where you can search pages that contain text. Scans without a text layer can still be read and zoomed. PDFs stay on the DM’s screen.

In **Sessions**, create a session or choose one from the list. Add media, journal entries and prepared encounters, or make an artifact or a note. **Organize** lets you reorder or remove materials. Your prep is private, stays with that session after a reload and is available during play. **Start session** lets Hunters in. Saving an item never starts playback or shares anything.

**Controls** stays open beside your work or below it on a phone. Choose **Collapse** to hide it and **Controls** to bring it back. Switch between the **Session screen** (what the table sees and hears) and your private **DM screen** at the top. On the Session screen, **Overview** has four sections: **On the session screen**, **Video**, **Audio** and **Battle**. **Handout** gives you room to write a message for the table. You can switch to **Players** to check a sheet and come back to your draft.

- **On the session screen** shows what the audience sees. Choose **Open session screen** to put the hall and campaign code in a separate window. Move that window to the TV and use the window controls for full screen. The **×** clears the session screen back to the hall. Closing the window leaves audio playing too.
- **Audio** plays one sound at a time through the DM’s device and any connected Hunters who have enabled sound. You can play, pause, loop, seek, mute and change the volume with the session screen closed. Select the **Audio** heading to open Media.
- **Battle** shows the current turn, even while the session screen shows a map. Use the arrows to step through turns. Enter an amount to deal damage, heal, grant temporary HP or adjust a Hunter’s Madness. An empty amount means one. Choose **Conditions** to add or remove an effect. Changes to a Hunter’s health and Madness also update their sheet.

Select the **Battle** heading to open **Battles**. Choose **Review** on a prepared encounter and **Start battle** when ready. During a fight, select a name in the turn order to jump to that turn in the same round. Drag the numbered grip in either list to reorder, or focus a name in the turn order and use Alt with an arrow key. The current turn and initiative rolls stay the same. Choose **Battle options → Restore initiative order** to return to the rolled order.

Choose **Show on session screen** to present the battle. The session screen shows the current turn, the full lineup and public stats. Keep private notes on the desk and use the enemy’s menu to choose whether to show HP or armor class.

Use the filters in **Journal** and **Media** to narrow the list or choose **By type** to group it. Open a file for a private preview. Choose **Save to session** to keep it handy. The action beside each file starts it immediately and brings its controls into view. Playing a new sound replaces the previous one. Images and video use the session screen separately.

Check the audience beside the action before sharing. Connected Hunters can follow along without a session screen window. When you present a journal entry, artifact or note, the audience sees only the player handout.

## Install on a phone

Open C&S in Safari on iPhone or Chrome on Android. Use **Share → Add to Home Screen** on iPhone or the browser's **Add to Home screen** or **Install app** command on Android. Launch **C&S** from the new icon. See the [phone test checklist](docs/STYLE.md#phone-checks) for installed-app testing.

## Development

### Play both sides locally

With Node 22, Bun, the Firebase CLI and Java 21 installed, run `bun install --frozen-lockfile` and `npm ci --prefix functions` in the checkout. No Google sign-in, cloud project or secrets are needed for the arena.

1. Run `bun run arena`. Open the two addresses printed in the terminal in separate tabs of the same browser.
2. On port 5461, choose **Play as DM** and **The Last Ferry · Test**. Choose **Journal → Start here · The Last Ferry** for a walkthrough.
3. On port 5462, choose **Play as Hunter** and open **Silas Reed**.
4. Enter the DM’s campaign code in the hunter tab. Open **Players** on the DM’s desk to check Silas’s sheet. Create and start the session as DM.
5. Send a handout, try a purchase, or open **Battles → 01 · Something on the line → Review**. **Open session screen** presents a separate window for the players. Clearing it returns to Silas in the hall with the join code.

The two local test accounts share a temporary set of Firebase emulators. Stop with Ctrl+C. Restart for a fresh adventure. Only one emulator suite can use these ports at a time.

For an automated walkthrough, stop the interactive arena and run `bunx playwright install chromium webkit` once. Run `bun run e2e:arena` for Chromium or `bun run e2e:arena --webkit` for WebKit. Both exercise the two roles and a separate session screen window. Check the screenshots in `screenshots/arena/`.

### References

- [Visual style and testing](docs/STYLE.md) covers artwork, responsive screens, motion and controls.
- [Project instructions](CLAUDE.md) cover local setup, architecture and release.
- [Rules transcriptions](docs/rules/) are the reference for the rule engine. Only player sources belong in the Codex. Keep the hidden condition sheet out of player builds.
- [Session availability](docs/ADR-001-single-active-session.md) records the original decision to reserve a single active seat per user.

Run `bun run check` before opening a pull request. Use the [isolated hunter tests](scripts/e2e-hunter-folio.mjs) to check both sheet layouts without signing in or modifying saved hunters. Run `bun run e2e:hunter-appearance` for the appearance picker, 3D figures, portrait fallback and creation flow on desktop and phone.
