# Beta V4.0 — what changed from V3.1, and what the app does about it

Christoffer published **Beta V4.0** in December 2026. This report lists every
difference between the documents the app used (the V3.1 transcriptions in
`docs/rules/`) and the V4.0 PDFs, grouped by document and area. Each change
gives old → new, the page, what in the app it touches, and what we did.

The app supports only the current version. The V3.1 transcriptions were
replaced, not kept alongside.

## How the diff was made

1. **Text.** Each PDF was extracted with `pdftotext -layout` and without it.
   The font maps no glyph for the fi/fl/ff ligatures, so words such as
   "Significant", "modifier" and "flames" came out with gaps. A repair pass
   restored 229 words in the Core Rulebook, checked against a dictionary and
   the V3.1 vocabulary.
2. **OCR for image text.** Every page was rendered at 150 dpi and run through
   macOS Vision OCR. Pages where the OCR held words the text layer lacked were
   transcribed by hand. In the Core Rulebook these are the table of contents
   (p. 3), two text boxes (Cover Features, p. 13; Distance Features, p. 13‑2),
   the armour and weapon plates, the class artwork and the Chapter 3 opener.
3. **Word diff.** Both versions were split into columns at the page gutter,
   normalised (whitespace, hyphenation, page furniture) and compared word by
   word with `difflib`. Each hunk was classified by hand.
4. **Pictures.** Pages with tables and every page with a large hunk were
   rendered and read directly: the chase tables, the Main Actions table, the
   vision and cover table, the Deepcaller table, the Item Cost pages and the
   character sheet.

**Page numbers.** V4.0 adds two pages to the Core Rulebook without
renumbering the rest. They are printed **13‑2** (chases) and **16‑2** (the
second half of the Main Actions table); page 13 is printed "13‑1" and page 16
"16‑1". Every other printed page number matches V3.1, so
`docs/rules/core-rulebook.txt` keys its `[page N]` markers by the **printed**
number. The PDF has 128 pages, and its PDF page index runs two ahead of the
printed number from page 17 on. All the app's existing `[page N]` citations
stay valid. Page references below are printed page numbers.

## Summary

| Document | V3.1 → V4.0 | Size of change |
|---|---|---|
| Core Rulebook | 126 → 128 PDF pages (two inserted) | **Large**: initiative, chases, the Main Actions table, vision, Deepcaller Strains and Braced Mind, several class features, gear durations, damage types |
| Book of the Deepcaller | 13 → 15 pages, 21 → 23 Rites | **Large**: two new Rites; most Rites now print their own Madness cost; Arms of Hastur moves to level 2 |
| Whispers Sheet | 6 → 7 Whispers | Small: new Shadow Step; Eldritch Lightning radius 5 → 15 ft |
| Players Card | **new** (4 pages) | New quick-reference document. It is now a Codex source |
| Character Sheet | unchanged | The same print of the app's own sheet (created 22 Jul 2026). The text is identical |
| Item Cost | unchanged | All prices, weights and categories are identical. Only the page break moved |
| Hidden Condition Sheet | no new version | Kept as is (DM-only, never public) |

The PDF metadata of the Deepcaller book and the Whispers sheet still says
"Beta V3.3", but the file names and contents are V4.0.

---

## 1. Core Rulebook

### 1.1 Playing the game (pp. 11–13‑2)

| # | Page | Old (V3.1) | New (V4.0) | Kind | App impact / action |
|---|---|---|---|---|---|
| C1 | 11 | Blood Nature: identify blood, transformations or Dreadblood anatomy | Adds: "Proficiency also lets you Help a Dying creature with a Death Saving Throw." | New rule | Codex (skill text). Rules only, no automation |
| C2 | 13 | Combat: "roll Initiative, and take turns" | "resolve opening turns, then use the group Initiative rules on p. 15" | Changed rule | Codex |
| C3 | 13 | — | **Delve** (new scene type): turns are measured in **Stretches** of 10 minutes; 6 Stretches = 1 hour. Each hour needs 10 minutes of rest or the Hunter gains 1 Exhaustion; each 10‑minute rest removes 1 | New rule | New Codex entry **Delve** |
| C4 | 13 | Chase: participants may Dash safely 3 + CON mod times, minimum once; each further Dash needs a DC 10 CON check or the participant gains 1 Exhaustion. Roll Mens Rea or Wilderness complications at the start of each turn. | Rewritten: keep any existing encounter order; for a new chase use the recorded Hunter totals and roll for pursuers or quarry in groups. No opening turns. A participant may take any action, most likely Sprint or Dash. The DM rolls a complication **when a creature tries to Sprint**, then resolves it before the Sprint moves. | Changed rule | New Codex entry **Chases** |
| C5 | 13‑2 *(new page)* | — | Chase tracking from a **zero point** (the quarry's start for social or exploration scenes, the battlemap edge it left for combat). Escape at round end only if unseen, with Stealth against the highest pursuer Passive Perception **once the pursuers catch up**. **Distance Features** box: Sparse 500 ft, Normal 300 ft, Dense 100 ft. | New rule | Codex **Chases** |
| C6 | 13 | — | **Cover Features** box (set as an image): Open = no cover; Normal = half cover beyond 30 ft and three‑quarters beyond 100 ft; Cluttered = three‑quarters cover against all ranged attacks | New rule | Codex **Difficult Shots** |
| C7 | 14 | Mens Rea Chase Complications (10 rows) | Rewritten and reordered. The new list: 1 crowd blocking (DC 15 Deception/Intimidation/Persuasion or −30 ft); 2 barricade (DC 15 Athletics/Acrobatics or **−30 ft**, was −10); 3 collapse (DC 15 DEX or **1d12** Bludgeoning + Prone, was 1d6); 4 maze (DC 10 **Investigation only**, **−25 ft**, was Investigation or Acrobatics −10); 5 flooded gap (unchanged); 6 rotten door (unchanged); 7 panicked crowd (**−15 ft**, was −10); 8 slick ground (unchanged); 9 chains (unchanged); 10 **rotted boards: −15 ft detour or 1d10 Bludgeoning**. **Removed:** "patrol or guarded barrier" and "local threat makes one melee attack". | Changed numbers and rows | Codex (the full table is in the transcription). There is no chase automation in the app |
| C8 | 14 | Wilderness Chase Complications (10 rows) | Rewritten: 1 Hidden Snare (unchanged text); 2 **Hidden Ravine** (DC 15 Perception, −15 ft + Prone); 3 False Trail (**DC 15**, **−30 ft**, was DC 10 −15); 4 Collapsing Ground (now −10 ft, **3d4** Bludgeoning + Prone); 5 **Branch** (DC 15 STR save, pushed 10 ft, 1d8 + Prone; replaces Sudden Flood); 6 **Insect swarm** (+3 to hit, 4d4 Poison); 7 Fallen Tree (adds Survival, **−20 ft**, was −15); 8 Thorns (**1d10** Slashing, was 1d4); 9 Mud (unchanged); 10 Thick Undergrowth (**Survival or Acrobatics**, **−15 ft**). **Removed:** Stream or Ravine, Hostile Creature, Sudden Flood. | Changed numbers and rows | Codex. See open question Q9 |
| C9 | 13 | — | Typo in the book: "Chase **Compilations** Table" (means Complications) | Typo | Transcribed verbatim; Q14 |

### 1.2 Initiative (p. 15) — rewritten

| # | Old (V3.1) | New (V4.0) | App impact / action |
|---|---|---|---|
| I1 | When combat begins, each participant rolls Initiative (a Dexterity check) and acts from the highest total to the lowest. Identical monsters may share one roll. | **After a rest.** At the end of each completed Short or Long Rest, each Hunter rolls Initiative and **records the total until replaced**. The highest Hunter total is the **party's Initiative DC**. Hunters act from highest to lowest and decide ties. | **Already built** by Chris in PR #537 (DM desk → Battles → "Initiative after rest", with grouped order). No change needed. Codex: new **Initiative** entry |
| I2 | Surprise: a creature unaware of every threat rolls Initiative with Disadvantage | **Ambush / opening turns.** Each attacker unseen by all opponents, or that ambushed them, takes **one full extra turn before round 1**. Eligibility is decided once. Both sides alternate, starting with the side that initiated. Incapacitated creatures get none. | Codex **Initiative**. The DM desk does not automate opening turns; the DM runs them by hand |
| I3 | — | **Enemy groups.** Every enemy rolls separately; cooperating enemies form a group ranked by its highest total. A group with any member above the party DC acts before the Hunters; **ties favour the Hunters**. | Matches `groupOrder` in `campaignDesk/battles/lib/restOrder.ts` (ties go to the Hunters). No change |
| I4 | — | **Reinforcements** form their own group and are inserted by their highest total; if that place has passed they act next round | Codex |
| I5 | Delay permanently moves you to the new position | You act in the new position for the rest of the encounter, even outside your group's block; your recorded total and the group's ranking stay unchanged | Codex |

### 1.3 Actions (pp. 16‑1 and 16‑2) — table rebuilt

The Main Actions table is now split by category (Attack / Special / Move /
Buff‑Debuff / Interact) and continues on the new page 16‑2.

| # | Old | New | App impact / action |
|---|---|---|---|
| A1 | Attack: Melee / Ranged — one‑line summaries | Each spells out its roll: melee = STR mod + PB (if proficient), damage = weapon + STR; ranged = DEX mod + PB, damage = weapon + DEX. You may draw the weapon as part of the action. | Reworded only. The app's attack maths already work this way |
| A2 | Unarmed Strike was part of Attack | Separate row: attack = STR mod + PB; hit = 1 + STR mod Bludgeoning | Reworded only |
| A3 | Grapple: one free hand | "With **at least** one free hand". New **Maintaining a grapple**: each time you take damage while grappling, make a CON save, DC = half the damage (max 30); on a failure you release everything you are grappling. Roll separately per hit. | New rule. Codex (rulebook text) |
| A4 | Escape, Shove and Disarm were Main Actions | Escape moved under Attack; **Disarm removed** from the table | Removed rule. The app does not model Disarm |
| A5 | Dash only | New **Sprint** (Move): move 3× your Speed after modifiers; you can't Sprint again until the start of your next turn; at the end of every turn you Sprint, make a **DC 15 CON save or gain 1 Exhaustion**. Exhaustion from Sprint is removed by 10 minutes of rest. | New rule. Codex **Chases** |
| A6 | Help: give Advantage on a check you're proficient in, or distract an enemy | Help: choose an ally and a skill you're proficient in. With **Blood Nature** proficiency you may instead help a **Dying** creature within reach (Advantage on its next Death Save). Distract is now its own row (Presence against the target's Insight). | Codex (rulebook text, plus Dying condition) |
| A7 | Hide | Adds: use your Stealth total when the ambush is determined; hiding after combat has started grants no extra turn | Codex |
| A8 | — | New **Pickpocket** (Interact): Sleight of Hand against the target's Passive Perception; on any failure you are caught | New rule. Codex |
| A9 | Search, Study, Communicate, Utilize | Moved under "Interact"; text unchanged | Reworded only |
| A10 | Mount / Dismount, Grapple Move | Moved within the Movement table | Moved |

### 1.4 Movement, vision and cover (pp. 18–20)

| # | Page | Old | New | App impact / action |
|---|---|---|---|---|
| M1 | 18 | Climb: a difficult climb may need an Athletics check at a DC set by difficulty | Ordinary climbs need no roll. A difficult climb is **Strength (Athletics) DC 15** (the DM adjusts). Fail by 1–4 → the movement is spent; fail by 5+ → you fall | Rulebook text in the Codex |
| M2 | 18 | Swim: rough water may need an Athletics check | Strength (Athletics), normally **DC 15** | Same |
| M3 | 18 | Difficult Terrain: multiple sources don't increase the cost further | Adds: flying or levitating creatures ignore difficult terrain beneath them | Same |
| M4 | 18 | Falling damage | Adds: **land Prone if you take any falling damage** | Same |
| V1 | 19 | Bright light: "Gloomy days still provide bright light" | "**Twilight** still provide[s] bright light" | Codex **Obscurement & Senses** updated |
| V2 | 19 | Dim light included twilight, dawn and bright full moonlight | Those two sentences are removed | Codex updated |
| V3 | 19 | Blindsight lists eyeless creatures and echolocation | That example sentence is removed | Codex updated |
| V4 | 19 | Darkvision: see in darkness as if dim, in shades of grey | Rewritten: in range, Dim → Bright and Darkness → Dim; grey only; **still Disadvantage on sight‑based Perception** in darkness; effects that block Darkvision win | Codex updated |
| V5 | 19 | Truesight: also sees through illusions, shape‑changers and into other planes | Trimmed to: true form, normal and **unnatural** darkness, invisible creatures and objects | Codex updated |
| V6 | 19 | — | New **Unseen attackers and targets**: you see it and it can't see you → Advantage; the reverse → Disadvantage; guess a space if the location is unknown (a wrong guess misses) | Codex **Difficult Shots** updated |
| V7 | 20 | Independent mount keeps its own Initiative | Acts on its own Initiative **within its side's group**; its roll does not set the Hunters' DC | Codex **Mounted Combat** updated |

### 1.5 Conditions and damage (pp. 20–23)

| # | Page | Old | New | App impact / action |
|---|---|---|---|---|
| D1 | 20 | — | New **Damage Types** box. Notably **Poison: "When taking poison damage make a DC10 CON saving throw or become Poisoned."** | New Codex entry **Damage Types**. The battle tools don't apply it automatically; the DM applies Poisoned |
| D2 | 21 | Incapacitated: "If Incapacitated when Initiative is rolled, roll with Disadvantage" | "If you are Incapacitated when you make an Initiative check …"; adds "Becoming Incapacitated does not change a recorded total" | The condition text is generated from the table, so the Codex and battle conditions update on their own |
| D3 | 21 | Dying: — | Adds **Assisted Death Save**: a creature within reach and proficient in Blood Nature can use Help to give you Advantage on your next Death Save | Automatic (condition text) |
| D4 | 21 | Exhaustion: "A Long Rest removes 1 level" | "A Long Rest removes **all** levels and **Short rest removes 1** level" | **Conflicts with p. 25** (Long Rest: "Reduce Exhaustion by 1"; Short Rest benefits don't mention it). The Players Card says Short −1 and, for Long, "−1 (p. 25) or clear all (p. 21). Ask GM". **We now apply −1 Exhaustion on a Short Rest** (the table, the card and the Scout's Tireless all agree) and **kept −1 on a Long Rest** until Chris decides. Q1 |
| D5 | 22 | Flanked had no listed effect | "The enemies have **Advantage on melee attacks** against that creature." | Automatic (condition text). Battle conditions show the new effect |
| D6 | 23 | "Lost" pointer | Heading "Lost:" added before "Second Threshold" | DM‑only. Not exposed; the Codex guard still passes |

### 1.6 Rest and transformation (pp. 25–27)

| # | Page | Old | New | App impact / action |
|---|---|---|---|---|
| R1 | 25 | Short Rest interrupted "if you roll Initiative" | "…if you **enter combat or a chase**" | Codex **Rest Interruption** updated |
| R2 | 25 | — | **Initiative after resting**: after a completed rest, roll and record a new Initiative; an interrupted rest gives no new roll; a Guard keeps their previous total | Codex. The DM desk already re‑rolls after a rest |
| R3 | 25 | Long Rest interrupted "if you roll Initiative" | **Unchanged**, still "roll Initiative" | Inconsistent with R1 and the new initiative model. Q2 |
| R4 | 26 | Characters surprised during an interrupted rest roll Initiative with Disadvantage | Use the Hunters' existing totals; resolve the ambush from what Guards and sleepers detected | Codex **Unsafe Rest Checks** updated |
| R5 | 27 | A transformation lasts "…until you finish a Short or Long Rest, or until you gain another Transformation" | The last clause is removed: a transformation lasts until a rest | Reworded rule. The app does not auto‑expire transformations on a new one, so nothing changes |

### 1.7 Character creation and armour (p. 35)

| # | Page | Old | New | App impact / action |
|---|---|---|---|---|
| K1 | 35 | Blood‑Slick Coat (Hunter Leather Coat and Reinforced Coat): "the first time you are hit by a melee attack **after rolling initiative**, reduce the damage by your PB" | "The first time **in each combat** that a melee attack hits you, reduce its damage by your PB" | `src/data/armor.ts`: both coats updated |

### 1.8 Classes

| # | Page | Class | Old | New | App impact / action |
|---|---|---|---|---|---|
| L1 | 67 | Stalker (Phantom) L17 **Shadowbringer** | Second turn at your Initiative **minus 10** | Second turn "**as the last of all within that turn**" | `classes.ts` text updated |
| L2 | 70 | Deepcaller **Strains** column | 2,2,2,3,3,3,3,3,3,3,3,4,4,4,4,4,5,5,5,5 | **3,3,4,4,4,5,5,5,5,6,6,6,6,6,6,7,7,7,7,7** | `classes.ts` progression updated. Sheet automation (`strainMax`), the Recovery panel and level‑up read it. Stored Deepcaller sheets are migrated (`strainMax`; `strainCur` is raised by the same amount if it was full) |
| L3 | 69 | Strains example | "a level 5 Hunter Deepcaller… you have **two** Level 3 Strains" | **Unchanged**, but the table now gives level 5 four Strains | Q3 |
| L4 | 71 | Deepcaller L2 **Braced Mind** | Action: suffer 1 Madness and regain half your maximum Strains (rounded up); **once per Long Rest** | Action: choose any number of expended Strains to regain, up to your maximum; **suffer 3 Madness per Strain regained**. No use limit is printed | `classes.ts` text updated. There is no Braced Mind counter in the app, so no logic changes |
| L5 | 73 | Deepcaller L20 **Eldritch Mastery** | Braced Mind regains all Strains instead of half | Braced Mind costs **1 Madness per Strain** regained instead of 3 | `classes.ts` text updated |
| L6 | 70 | Deepcaller Rite Madness | Performing a Rite costs 2 Madness unless a feature or effect says otherwise | **Unchanged**, but most Rites in the Book now print their own Madness cost (see §2) | Q4 |
| L7 | 81 | Bloodbound L1 **Frenzied But Sane** | One paragraph | Now two parts: **Sane Mind** (the old text) and new **Sane Body**: when you would gain Transformation Levels, spend 1 Blood Frenzy and suffer **11 Madness** to prevent it, or spend 1 to reroll the Transformation Table in the same column (repeatable, keep only the final result) | `classes.ts` text updated |
| L8 | 83 | Bloodbound L15 **Persistent Blood Frenzy** | "When you roll Initiative, you can regain all expended uses…" | "**At the start of combat, before any opening turns**, you can regain…" | `classes.ts` text updated |
| L9 | 89 | Warden **L5 Snap Out of It Soldier!** | — | **New feature**: as an action, spend **two** Bands Directive dice to remove Mesmerized, Frightened, Paralyzed and Stunned from a creature within 90 ft | Added to `classes.ts` (level 5 features). The Warden table on p. 87 **still lists only "Effectiveness"** at level 5. Q5 |
| L10 | 90 | Warden L18 **Superior Directive** | "When you roll Initiative, you regain uses … until you have two" | "**At the start of combat, before any opening turns**, if you have fewer than two uses, regain enough to have two" | `classes.ts` text updated |

Unchanged (checked field by field against `src/data/classes.ts`): all hit
dice, saving throws, proficiencies, Max Sanity, Sanity Die, the other
progression columns, every subclass list, and every other feature text.

### 1.9 Feats (pp. 96–106)

| # | Page | Feat | Old | New | App impact / action |
|---|---|---|---|---|---|
| F1 | 96 | **Alert** (Origin) | Initiative Proficiency **and Initiative Swap** (swap with a willing ally) | **Initiative Swap removed**; only Initiative Proficiency remains | `feats.data.json` updated. Existing characters with Alert keep the feat; only its text changes (handled by the data, no migration) |
| F2 | 105 | **Boon of Fate** (the Epic Boon that rerolls a d20) | "…until you roll Initiative or finish a Short or Long Rest" | "…until **combat begins** or you finish a Short or Long Rest" | `feats.data.json` updated |

### 1.10 Equipment (pp. 117–123)

| # | Page | Item | Old | New | App impact / action |
|---|---|---|---|---|---|
| E1 | 117 | **Caltrops** | Recovering them takes **5 Actions** | Takes **10 minutes** | `items.ts` note updated |
| E2 | 118 | **Lamp** | Burns oil | Adds: one flask of Oil fuels a Lamp for **36 Stretches (6 hours)** | `items.ts` note updated |
| E3 | 118 | **Lantern, Bullseye** / **Lantern, Hooded** | Burns oil (6 hours per flask) | One flask fuels them for **24 Stretches (4 hours)** | `items.ts` notes updated |
| E4 | 119 | **Oil** | Once lit, a flask burns for 6 hours in a Lamp or Lantern | **24 Stretches (4 hours)** in a Hooded or Bullseye Lantern, **36 Stretches (6 hours)** in a Lamp; only time spent burning counts | `items.ts` note updated |
| E5 | 120 | **Torch** | Burns for **20 rounds** | Burns for **6 Stretches (1 hour)** | `items.ts` note updated |
| E6 | 123 | **Silver Bullets** | +1d6 damage to a Dreadblood | Against a Dreadblood **or any creature with a weakness to Silver**, add **4d6 Acid** damage "**instead of doubling the damage**" | `items.ts` note updated. The app has no doubling rule for Dreadbloods. Q6 |

Prices: unchanged (see §5).

### 1.11 Front matter and layout

- p. 3: the blank page is now a **table of contents** (set as an image),
  transcribed by hand.
- Every class artwork page, armour plate and weapon plate is unchanged
  (checked visually).

---

## 2. Book of the Deepcaller (13 → 15 pages, 21 → 23 Rites)

New page layout: p. 2 Eldritch Rebuke, Chain of Bolts, Darkness · p. 3 Astral
Rupture · p. 4 Armor of the Drowned Star, Shattered Reflection, Misty Step ·
p. 5 Mindgrab, Enthrall, Eyes Within · p. 6 Eldritch Cacophony · p. 7 Detect
Eldritch Presence, Eldritch Eye · p. 8 Arms of Hastur, Grasp of Yog‑Sothoth ·
p. 9 Unknown Realm, Grasp of the Starless Deep · pp. 10–13 Hidden Truths ·
p. 14 illustration · p. 15 back cover.

| # | Rite (level) | Old | New | Kind |
|---|---|---|---|---|
| B1 | **Astral Rupture** (3) | — | **New.** Evocation, Action, 60 ft, instant. Suffer 4 Madness; 20‑ft sphere, DEX save, **8d6 Eldritch** damage (half on a success); +1d6 per Strain above 3rd | New |
| B2 | **Eyes Within** (2) | — | **New.** Mind Influence, Action, Touch. Ends Deafened, Mesmerized, Frightened, Incapacitated, Paralyzed, Stunned and Blinded on a willing ally (not yourself); the ally then gains Blinded (removable with its Bonus Action) and suffers 5 Madness | New |
| B3 | Shattered Reflection (2) | No upgrade | New upgrade: a higher‑level Strain lets the range become **Touch** (the effect applies to the creature touched) | New |
| B4 | Misty Step (4) | Suffer 3 Madness | **6** Madness | Number |
| B5 | Mindgrab (2) | No Madness printed | "you suffer **3** Madness" | Number |
| B6 | Enthrall (2) | 2 Madness | **4** Madness | Number |
| B7 | Eldritch Cacophony (5) | No Madness printed | "you suffer **7** Madness" | Number |
| B8 | Detect Eldritch Presence (1) | Concentration, up to 20 rounds | Concentration, up to **60 minutes** | Number |
| B9 | Eldritch Eye (1) | Performing: Three Actions; Concentration, up to 20 rounds | Performing: **10 minutes**; Concentration, up to **60 minutes** | Number |
| B10 | **Arms of Hastur** | **Level 1** | **Level 2**. Adds "you suffer 5 Madness". On a failed save the target can't take Reactions **or Bonus Actions** until the **end** (was start) of its next turn. The upgrade still says "+1d6 per Strain level **above 1**" | Number + rule; Q7 |
| B11 | Grasp of Yog‑Sothoth (2) | **Strength** save | **Dexterity** save; "you suffer 3 Madness" | Rule + number |
| B12 | Unknown Realm (3) | Creatures in the area **who can see the realm**: Wisdom save or 2 Madness, Incapacitated, Speed 0 | You suffer 5 Madness. Every creature **within the cube**: Wisdom save or **6** Madness, **1d8 Mind damage**, Incapacitated, Speed 0 | Rule + number |
| B13 | Grasp of the Starless Deep (4) | No Madness printed | "suffer **4** Madness" | Number |
| B14 | Call Lesser Starborn (6) | No Madness printed | "**every creature within 120 ft** of the summoning suffers **6** Madness" | Number + rule |
| B15 | True Seeing (6) | Touched creature suffers 4 Madness | **6** Madness | Number |
| B16 | Mind Shatter (8) | Suffer 3 Madness | **6** Madness | Number |
| B17 | Call Starborn Horror (9) | Fail: 10 Madness; success: 5; onlookers: 4 | Fail: **18**; success: **12**; onlookers: **10** (the performer's 10 is unchanged) | Number |

Unchanged: Eldritch Rebuke, Eldritch Chain of Bolts, Darkness, Armor of the
Drowned Star, Plane Shift, Foresight.

**App:** the Codex Rites, the Deepcaller rite list on the hunter sheet and the
rite picker all read `codex.generated.json`, so they update when it is
regenerated. Nothing stores per‑Rite state on a character, so no migration is
needed. Q4 and Q7 are open.

## 3. Whispers Sheet (6 → 7 Whispers)

| # | Whisper | Old | New | Kind |
|---|---|---|---|---|
| W1 | **Shadow Step** | — | **New.** Traversal, Action, Self, instant: move up to 10 ft without provoking opportunity attacks | New |
| W2 | Eldritch Lightning | **5‑foot** Emanation; "The Rite also makes a thunderous sound can be heard up to 100 feet away." | **15‑foot** Emanation; the thunder sentence is removed | Number + rule |
| W3 | Mindcrack | "when you reach levels 5…" | "level 5…" | Reworded |
| — | Field labels | "Type", "Range", … | "Type:", "Range:", … | Layout only |

**App:** a Deepcaller picks known Whispers from the Codex list, so Shadow
Step becomes available on its own. Stored choices keep their names (none was
renamed or removed).

## 4. Players Card (new)

A four‑page landscape quick reference printed "C&S / V4.0": **01 Actions**
(abilities and skills, score → modifier, level → PB, DCs, every Main, Bonus
and Reaction option), **02 Movement & pursuit** (terrain, size, mounts, vision,
cover, chases and their complication tables, Stretches, rest), **03 Survival
& madness** (conditions, Death's Door, Sleepless, Insane quirks, the Madness
die, Favor), **04 Arms & blood** (weapons, gear weights, Bloodvials, the
Transformation table).

The app had **no** Players Card content before. `gameCard.generated.json`
came from the Alpha‑era "Player's Game Card" and was removed with the beta
reconciliation. The card is now:

- transcribed to `docs/rules/players-card.txt`;
- a fifth Codex source with a public download, plus one searchable Codex
  entry per card page (group "Players Card").

The card shortens the rulebook. Where they differ, the rulebook controls
(Core p. 5). Differences found:

| # | Card | Core Rulebook | |
|---|---|---|---|
| P1 | Wilderness #6 Insects: "+3 to hit, **1d4** Poison on hit" | "+3 to hit, **4d4** Poison damage on hit" (p. 14) | Q9 |
| P2 | Long Rest Exhaustion: "−1 (Rest p. 25) or clear all (condition p. 21). **Ask GM.**" | See D4 | Q1 |
| P3 | Short Rest: "−1 Exhaustion" | Short Rest benefits (p. 25) don't list it; the condition table (p. 21) does | Q1 |

Checked against the rulebook and found to match: Sprint, chase DCs and
distances, vision, cover, initiative, the conditions summary and Silver
Bullets. Other parts of the card were not compared line by line.

## 5. Item Cost (no change)

Every row (46 Hunter Gear, 8 Tools, 6 Storage, 29 weapons, 21 armour pieces,
Bullets) has the same weight, carrying category and price. The only
difference is the page break: Tools rows 3–8 and Storage Items moved to
page 2. The transcription was updated to match. The source typos are still
there ("Bulllets", Thieves' Tools "1 b.", plus "2lb." for Navigator's Tools).

## 6. Character Sheet (no change)

The V4.0 Character Sheet PDF is the same print as V3.1: it was printed from the
app itself at 22/07/2026 10:33, and its text is identical. **The paper sheet
needs no new, renamed or removed boxes.**

---

## 7. Migration of stored data

`scripts/migrate-v4-characters.ts` (`bun run migrate:v4-characters`) brings
stored characters up to V4.0. A bare run is a dry run. Writing needs
`--apply --backup=<export>`, and the backup must cover every document written.
The script is idempotent: a second run reports 0 changes. It was tested first
on the Firestore emulator with a copy of the data, and is unit-tested in
`scripts/migrate-v4-characters-test.ts`, which is part of `bun run check`.

| What | Rule |
|---|---|
| Deepcaller `sheet.strainMax` (stored copy of the derived allowance) | Refreshed to the V4.0 Strains column (L2). Zealots use the same table |
| Deepcaller `sheet.strainCur` | Raised by the increase only if it was exactly the old allowance (a full pool), the stored allowance still showed the old value, and the player had not set it by hand. A spent pool is left alone; the next rest refills it to the new allowance |
| `sheet.features1`, `sheet.special` (stored copies of derived text) | Refreshed with the V4.0 wording (Braced Mind, Frenzied But Sane, Blood-Slick Coat …) unless the player pinned them |
| Text pinned by a player | Only the exact V3 Blood-Slick Coat sentence is replaced; the player's own words stay |
| Alert, Silver Bullets, items, Rites, Whispers | Stored by id; the text comes from `src/data` and the Codex. Arms of Hastur moving to Level 2 needs no data change |
| Removed options | V4.0 removes no class, subclass, feat, item, background, Rite or Whisper. Removed rules (Initiative Swap, Disarm, the old chase‑Dash limit) are not stored on characters |

**Production run (2026-12-21)**: 9 characters read, 6 written, 3 unchanged.

- Deepcaller (Zealot) 5: Strain allowance 3 → 4; Braced Mind text refreshed. Current Strains 2 left as is (not a full pool).
- Deepcaller 5: Strain allowance 3 → 4; Braced Mind text refreshed. Current Strains 4 was set by hand and is left as is.
- Stalker 5: Blood-Slick Coat text refreshed.
- Bloodbound 3 and Bloodbound 1: Frenzied But Sane text refreshed with Sane Body.
- Scout 5: pinned armor text, so only the Blood-Slick Coat sentence was replaced.

A rerun right after reported 0 changes. The backup was taken outside the
repository, which is public, and is never committed.

## 8. Open questions for Christoffer

1. **Exhaustion on rests.** The condition table (p. 21) now says a Long Rest
   removes **all** levels and a Short Rest removes **1**. The Long Rest
   benefits (p. 25) still say "Reduce Exhaustion by 1", and the Short Rest
   benefits don't mention it. The Players Card says "Ask GM". Which is it?
   *The app now does Short −1 and keeps Long −1.*
   **Answered (2027-01-02):** a Long Rest removes all Exhaustion. The app does this.
2. **Long Rest interruption** (p. 25) still says "if you roll Initiative".
   The Short Rest now says "enter combat or a chase". Should the Long Rest
   match?
   **Answered (2027-01-02):** yes. A Long Rest is interrupted if you enter combat or a chase. The
   Codex and the Players Card now say so.
3. **Strains example** (p. 69): "a level 5 Hunter Deepcaller… two Level 3
   Strains". The new table gives level 5 **four** Strains. Should the
   example say "four"?
   **Answered (2027-01-02):** the table is right, so the example now says four.
4. **Rite Madness.** Most Rites now print their own Madness cost
   (Mindgrab 3, Enthrall 4, Misty Step 6, …), and p. 70 still says every Rite
   costs 2 Madness "unless a feature or effect says otherwise". Does a Rite's
   printed cost **replace** the 2 or add to it? And do Endured Truth / Vailed
   Truth / Accepted Truth ("no Madness from performing Level N Rites unless
   an effect specifically says so") remove the printed costs too?
   **Answered (2027-01-02):** a printed cost replaces the 2; the 2 applies only to Rites
   that print no cost. The Truth features remove only the default cost, never
   a printed one. The Attacks page now shows each Rite's cost this way, and the
   Codex has a Rite Madness entry.
5. **Snap Out of It Soldier!** (Warden level 5) is in the feature text but
   missing from the Warden Features table on p. 87. Is it a level‑5 feature
   for every Warden? Also: "As an action you can spend two Bands Directive
   dice to remove on a creature…": is "remove on" a typo for "remove from"?
   **Answered (2027-01-02):** yes, it is a level 5 feature. It is now in the Warden table.
   "Remove on" means "remove from"; the app text now says "from".
6. **Silver Bullets**: "add 4d6 Acid Damage to the damage roll instead of
   doubling the damage". No rule doubles damage against Dreadbloods or silver
   weakness. What is being doubled? Should it read "instead of 1d6"?
   **Answered (2027-01-02):** nothing is doubled. Each silver weapon or ammunition adds its
   own Acid damage to a creature weak to Silver (Silver Bullets: +4d6 Acid).
   Damage is doubled only if a stat block, weapon or gear says so. The app
   dropped "instead of doubling" and keeps the +4d6.
7. **Arms of Hastur** is now Level 2, but its upgrade still says "+1d6 for
   each Strain level **above 1**". Should it be "above 2"?
   **Answered (2027-01-02):** the Rite states its own scaling. No change.
8. **Braced Mind** (L2) no longer says how often it can be used. Is it
   unlimited, at 3 Madness per Strain?
   **Answered (2027-01-02):** yes. It is unlimited, at 3 Madness per Strain regained (1 with
   Eldritch Mastery). The app text now says so.
9. **Insect swarm** (Wilderness #6): 4d4 Poison (rulebook) or 1d4 (Players
   Card)?
   **Answered (2027-01-02):** 4d4 Poison. The Players Card now says 4d4.
10. **Delve exhaustion**: "For each hour players must have 10 minutes of rest
    or gain 1 exhaustion". Does that 10‑minute rest count as one of the six
    Stretches? And does the Sprint exhaustion rest ("10 minutes of you doing
    nothing besides resting") use the same clock?
    **Answered (2027-01-02):** yes to both. The 10-minute rest is one of the hour's six
    Stretches, and Sprint recovery uses the same 10-minute clock. The DM's
    Delve tracker already works this way; the Codex and Players Card now say so.
11. **Hidden Ravine** (Wilderness #2) is a Wisdom (Perception) check. Is that
    deliberate for a chase obstacle?
    **Answered (2027-01-02):** yes, it is deliberate. No change.
12. **Unknown Realm**: "suffer 1d8 Mind damage have the Incapacitated
    condition" is missing a comma. Is the 1d8 Mind damage part of the failed
    save (it reads that way)?
    **Answered (2027-01-02):** yes. The Codex now reads "…suffer 6 Madness, suffer 1d8
    Mind damage, and have the Incapacitated condition…".
13. **Damage Types box** says Poison damage forces a DC 10 CON save or
    Poisoned. Does that apply to every source of poison damage, including the
    Poisoner's Kit and Rites, on top of their own saves?
    **Answered (2027-01-02):** yes. Whenever you suffer poison damage, make the DC 10 CON
    save or become Poisoned, unless you are already Poisoned. This applies on
    top of any save the source has. The Codex, Players Card and Basic Poison
    note now say so. The app does not roll this save for you.
14. **Typos** to fix in the book (not acted on): "Chase Compilations Table"
    (p. 13‑2), "Battlefield Stated" (p. 20), "Twilight still provide" (p. 19),
    "loose 10 feet" (Wilderness #4), "proceeds to sting" (Wilderness #6),
    "opportunity of attack" (Shadow Step), "You can't take thus action"
    and "1 Exhaustion gained from sprint" (Sprint, p. 16‑2).
15. **Class actions audit.** Is the Stalker meant to lack proficiency with the
    starting pistol? Does Tactical Mind spend a Bands Directive die? Is
    Demoralize an Action? Is Scout Hunter's Mark 9 at level 5 a typo?
    **Answered (2027-01-02):** the Stalker is not proficient with the starting
    pistol, as intended. Tactical Mind spends one Bands Directive die; the app
    already did this and its text now says so. Demoralize is an Action. Hunter's
    Mark 9 at level 5 is not a typo. No other change.

## 9. Files changed

- `docs/rules/core-rulebook.txt`, `book-of-the-deepcaller.txt`,
  `whispers-sheet.txt`: replaced with V4.0.
- `docs/rules/players-card.txt`: new.
- `docs/rules/character-sheet.txt`, `item-cost.txt`: provenance notes only
  (the content is unchanged; the Item Cost page break was corrected).
- `scripts/generate-codex-data.mjs`: Players Card source, 23 Rites and 7
  Whispers, page markers like `13-2`, updated and new rulebook references
  (Initiative, Chases, Delve, Damage Types, vision, cover, rests, mounts).
- `src/data/codex.generated.json`: regenerated.
- `src/data/classes.ts`, `feats.data.json`, `items.ts`, `armor.ts`; the
  Recovery panel and Play rest hints (Exhaustion): see §1.
- `scripts/migrate-v4-characters.ts`: the stored‑data migration (§7).

No PDF is served by the app. The Codex serves the `.txt` transcriptions from
`public/source-library/`, which is generated and gitignored. The 112 MB core
PDF is not committed.
