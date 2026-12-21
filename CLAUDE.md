# Catacombs & Starspawns — Companion App

A mobile-first PWA for our **Catacombs & Starspawns** tabletop campaign
(a Bloodborne-flavoured dark-fantasy homebrew where adventurers are *Hunters*).
Open access: anyone signs in with Google, then creates or joins **campaigns**;
permissions are per-campaign (see "Access model & roles").

> This is a **public repo**. Never commit secrets. Real config/secrets live in
> **Doppler** (project `dnd`) and GitHub Actions secrets — not in the repo.

> **Talk with Christoffer in ordinary language.** When the authenticated author
> or recipient is `myhrefjeld@gmail.com`, treat him as the creator and game
> expert, but not as a software engineer. Lead with the player-visible outcome,
> avoid unexplained engineering terms, and never ask him to use code, a terminal,
> GitHub, Firebase, or deployment tools unless he explicitly requests technical
> detail. Follow `AGENTS.md` and `skills/dnd-workshop-bot/SKILL.md` for the full
> communication rule. Do not talk down to him or overexplain his own game.

## What it does

The signed-in main menu offers exactly four destinations — **Hunters**, **Games**,
**Codex**, **Profile** (`features/campaigns/components/MainMenu.tsx`).

- **Hunters** (`/character`) — create and keep hunters through the guided builder
  and the canonical character sheet (`features/hunter`). Multiple per user,
  autosaved to `/characters/{id}`; older structured records stay usable through
  `legacyMigration`.
- **Games** (`/game`) — open a live game or revisit a past one; a game's DM runs
  combat, loot and trades. The full-bleed `/status` board is a separate big-screen status board.
- **Session screen** — the public window the DM puts on the TV (`/screen.html`),
  previewed in the DM's Controls and mirrored in the Hunters' session panel. Code: `features/campaignDesk/display/` (DM side) + `src/sessionScreen/`
  (the window's own chrome) + `features/game` (`SessionStage`, `SessionScreenMirror`). Not the DM's
  private **DM screen** board (`features/campaignDesk/board/`).
- **Codex** (`/codex`, `/codex/documents`) — a searchable view and download
  library for the four player-facing beta sources: the **Core Rulebook**, the Book
  of the Deepcaller, the character sheet and the Whispers sheet. (The DM-only
  hidden-condition sheet is a fifth document in `docs/rules/` and is deliberately
  NOT a Codex source — see "Updating game content".)
- **Profile** (`/profile`) — account and settings.

> **There are no Sessions, Party or RSVP screens.** They were removed; there is no
> `features/sessions`, `features/party` or `features/trades` directory. The
> `/sessions`, `/rsvps` and `/trades` collections still appear in
> `firestore.rules`, and `api/` still carries `sessionLoot.ts` / `sessionNotes.ts`
> for in-game use, so their presence in the rules is not evidence of a UI.

Installable to the iPhone home screen (standalone display, custom icon, safe-area
aware, theme-colored).

Installable to the iPhone home screen (standalone display, custom icon, safe-area
aware, theme-colored).

## Stack

- **React 19 + TypeScript + Vite 6**, bundled/run with **Bun**.
- **React Compiler** (auto-memoisation) enabled in `vite.config.ts`.
- **Zustand** for state (stores live per-feature).
- **react-router-dom**. Three route trees, not a flat tab bar: a signed-out
  `PublicLayout` (landing + Codex), the signed-in `MainLayout` (`/`, `/character`,
  `/game`, `/codex`, `/profile`, plus legacy Codex redirects), and the
  chrome-less full-bleed `/status` board. `MainLayout` lives in
  `src/components/`, `PublicLayout` in `features/auth/components/`; there is no
  `CampaignLayout`.
- **Firebase** (web SDK): Auth (Google), Firestore, **Cloud Functions**, Hosting.
- **vite-plugin-pwa** (Workbox) for the installable PWA.
- **Doppler** for frontend config/secrets injection.
- **ESLint** + **knip** (dead-code) for quality gates.

## Architecture & conventions (follow these)

**Folder structure follows features.** Each feature owns its components, hooks
and store; cross-cutting concerns are global folders.

```
src/
  app/                 App shell (App.tsx, routing/gating)
  config.ts            Constants + role model (Identity, capabilities, names)
  types.ts             Shared domain types
  api/                 ONE FILE PER API — all Firestore/Functions access
    users.ts  players.ts (characters)  campaigns.ts  games.ts  combat.ts
    enemies.ts  sessionLoot.ts  sessionNotes.ts  activity.ts  workshop.ts
    allowlist.ts (legacy)
  hooks/               Shared hooks, grouped in subfolders
    auth/useAuthInit.ts   common/useNow.ts
  features/<feature>/  auth, campaigns, codex, game, hunter, play, profile, status
    components/        Feature UI (each file < 200 lines — see rule)
    hooks/             Feature hooks (every useEffect lives in a hook)
    store/             Feature Zustand store
    lib/               Feature-local pure helpers
  components/          Shared UI (MainLayout, Splash, ErrorBoundary, icons)
  lib/                 Pure cross-feature utils (firebase, character calc)
  data/                App catalogs (classes, weapons, armor, items, feats,
                       conditions, transformations, insaneQuirks, bloodvial…)
                       plus the generated Codex data
  dev/                 Dev-only (preview mode)
```

Rules:
- **One file per API** under `src/api/`. No Firestore/Functions calls in
  components — go through an `api/` module.
- **Every `useEffect` lives in a hook** under a `hooks/` folder (shared in
  `src/hooks/<group>/`, feature-specific in `features/<f>/hooks/`). Components
  should read clean; side-effects are named hooks.
- **No component file over ~200 lines.** If it grows past that, split it into
  more components/files. Four files currently exceed it: the two deliberate
  exceptions `features/game/components/GamePage.tsx` (773) and
  `features/hunter/components/papersheet/CharacterAutomationProvider.tsx` (663),
  the two densest surfaces; plus `features/codex/components/CodexPage.tsx` (251)
  and `features/hunter/components/appsheet/AppEditStage.tsx` (246), which have
  drifted over and are worth splitting when next touched.
- Imports use the `@/` alias (→ `src/`).

## Tooling / quality gates

```bash
bun run typecheck     # tsc -b
bun run lint          # eslint: rules-of-hooks (error) + the React Compiler
                      #   bailout rules from eslint-plugin-react-hooks v7
                      #   (immutability/purity/set-state-in-effect/refs/…) as
                      #   *warnings* — they report bailouts without failing the
                      #   gate. There is a backlog of pre-existing bailouts;
                      #   tighten a rule back to "error" once its hotspots clear.
bun run lint:fix
bun run deadcode      # knip — unused files/exports/deps
bun run deadcode:fix  # knip --fix (auto-remove dead code)
bun run check         # the full gate, in order: the eight unit-test suites
                      #   (codex, ability-buy, stored-character-migration,
                      #   character-automation, game-presentation,
                      #   enemy-library, workshop-manager, pwa-update-policy),
                      #   then tsc -b, then eslint, then knip. It stops at the
                      #   first failure, so a broken test hides later gates.
```

Keep the whole `check` chain green before opening a PR.

> **In a git worktree, knip lies unless dependencies resolve locally.** A worktree
> without its own populated `node_modules/.bin` makes knip report `eslint` as both
> unused *and* unlisted, plus `tsc`/`vite`/`eslint`/`knip` as "unlisted binaries" —
> five findings that are an artifact of failed resolution, not real. Run
> `bun install` in the worktree (or symlink the main checkout's `node_modules`)
> before believing a knip result or claiming `check` is red.

## Access model & roles (important)

**Open access.** Anyone can sign in with a verified Google account — there is
**no allowlist gate**.

- **First login** → an **onboarding** screen captures the user's name, saved to
  `/users/{uid}` (`authStore.needsOnboarding` / `saveProfile`). Display names come
  from this profile; a legacy `/allowlist` entry is used if present but never
  required.
- The saved campaign under `/users/{dmUid}/worlds` belongs to its creator. The DM runs its sessions via `game.dmUid`. Players use **Play as Hunter** to join once by code. Only callables allocate codes, write permanent memberships, and claim or switch session seats. Keep preparation data private.
- **Super-admin** bootstrap (`SUPER_ADMIN_EMAILS`, `simonmyhre1@gmail.com`) still
  exists for the legacy `/allowlist` admin tools, but isn't needed for normal use.
- `src/config.ts` still exposes a capability map keyed on a `playerType`
  (`manageSessions`, `email`, `oversight`, `runGame`). It backs the dev preview
  roles; live permission decisions come from `game.dmUid`.

**Route trees** — three, not a tab bar:
- `PublicLayout` (`features/auth/components/`) — signed-out landing plus Codex
- `MainLayout` (`src/components/`) — `/`, `/character`, `/game`, `/codex`,
  `/codex/documents`, `/profile`, plus redirects for the retired `/dm`,
  `/handbook`, `/reference`, `/rules`, `/game-card`
- the chrome-less full-bleed `/status` board
There is **no** `CampaignLayout`.

- **Dev preview**: `?preview=admin.dm` (or `user.player`, …) runs as a role
  **without sign-in** — see `src/dev/preview.ts`. Character, Party and Play views
  are seeded with mock hunters so the UI renders. `?preview=off` clears it. The
  fixtures are kept accurate to the current rules on purpose: they drive every
  screenshot run, so a stale fixture becomes a stale expectation.

Firestore data:
- `/users/{uid}` — `{ firstName, lastName, email }`. Owner only.
- `/campaignMembers` holds durable links visible to the DM and the member. `/campaignTables` provides the current public session pointer for members. `/campaignCodes` and `/campaignAttempts` are server-only.
- `/characters/{id}` — a `HunterCard` (`ownerUid`). Any signed-in user reads;
  owner writes; a game's DM may also write (death/recover).
- `/games/{id}` (+ `/participants`, `/loot`, `/combatants`, `/notes`) — owned and
  controlled by their DM.
- `/campaigns/{id}` (+ `/members/{uid}`), `/sessions/{id}` (+ `/rsvps`),
  `/trades/{id}` — still described by `firestore.rules`, with **no UI** in the
  app today.
- `/enemies`, `/activity`, `/archive`, `/battleView`, `/workshop*` — table tools
  and the workshop agent.
- `/allowlist/{email}` — **legacy**, optional (super-admin only).

## Working in this repo (agent workflow)

These conventions keep parallel agents from colliding and keep `main` clean.

1. **Always use a git worktree.** Never edit directly in the shared checkout —
   another agent may be running. Create an isolated worktree per task, e.g.
   `git worktree add ../DnD-<task> -b <task>` (or use the harness's worktree
   isolation). Do your work there and remove it when done.
2. **Branch → PR → merge.** After changes: commit on the task branch, push, open
   a PR (`gh pr create`), let checks pass, then merge it (`gh pr merge --squash`).
   Don't push straight to `main`.
3. **Always visually verify the UI.** This is a UI-heavy app — don't trust that
   it compiles. Use **Playwright** to actually load the app, screenshot it at
   phone size, click through the flows, and read the screenshots. If it doesn't
   look right, fix it and re-check. Handy starter: `bun run scripts/shoot.mjs
   <url> <out.png>` (screenshots + reports console errors). For local runs use
   `bun run dev` and shoot `http://localhost:5173`. Most screens are behind
   Google sign-in, so to inspect them either test locally with the Auth emulator
   or drive a signed-in session in Playwright.
4. **Keep secrets out of git** (they live in Doppler / GitHub Actions secrets).

## Hunter figure animation

All hunters have a subtle idle and can be turned by hand. Disable the idle
under Reduce Motion. Only the six mages have spells and spell controls.
Author casting gestures in Blender on the mage’s own skeleton and weighted
skin. Keep the movement restrained and the feet planted. Check the front,
both sides and the return to rest. See
[the mage animation guide](art-src/motion/README.md) for the export steps.

Never attach a stock or shared prop to a figure. Do not recreate a runtime
armoury or layer weapons, books or other items over the body. Keep the figures
unarmed. Any future request for a held item requires a bespoke model built,
bound and animated in Blender with its own character. Spells may use light,
mist and other magical effects. Leave gameplay equipment and inventory alone.

## Testing on the iOS Simulator

This is a phone app — for anything layout/safe-area/PWA related, verify on a real
iOS simulator, not just Playwright (Playwright's `env(safe-area-inset-*)` is 0, so
it can't show the notch/home-indicator behaviour).

### Local two-role arena

Use `bun run arena` for a real session against disposable local emulators.
The two loopback ports sign in as separate synthetic users. There is no need
to access a player's Google account or open a live campaign. See
[Play both sides locally](README.md#play-both-sides-locally) for setup.
`bun run e2e:arena` drives both roles and a session screen from a fresh seed.
Run it separately from other emulator suites.

### Dev sign-in for testing (two options, both DEV-only)

- **`?preview=<role>`** — fake session, **no real data** (real Firestore calls
  fail, but Character/Party/**Play** views are seeded with mock data so the UI
  renders). Good for inspecting layout & role-gated UI without auth.
  `?preview=admin.dm`, `user.player`, `moderator.dm`, … (`?preview=off` clears it.)
- **`?testToken=<token>`** — a **REAL** Firebase session (real Firestore + rules),
  so you can test authenticated screens with live data. Mint a token with the
  `agent-test` service account (key in Doppler `AGENT_TEST_SA`):
  ```bash
  bun run token player    # or: player2 | admin | dm   → prints a custom token
  ```
  Then open `http://localhost:5173/?testToken=<token>` (it's saved to
  localStorage; `?testToken=off` clears it). Tokens last ~1h — re-mint as needed.
  The script ensures the `agent-{player,player2,admin,dm}@…` Auth user + allowlist
  entry exist. **Both paths are stripped from production builds** (gated on
  `import.meta.env.DEV`). This is the agent's "log in and test" — Google OAuth
  itself can't be automated.

### Always check BOTH mobile and desktop

The app is mobile-first **and** has a first-class desktop layout (sidebar nav,
wide two-column views). Verify every UI change at **both** sizes:

```bash
bun run scripts/shots.mjs                       # default routes, preview mode
bun run scripts/shots.mjs /character /codex  # specific routes
BASE=https://dandd-ea955.web.app bun run scripts/shots.mjs   # against prod
```
Screenshots each route at **iPhone 15** and **1440×900 desktop**, writes
`screenshots/<route>-{mobile,desktop}.png`, and reports console errors (the
`/sessions` + `/party` "insufficient permissions" lines are expected in preview —
no real auth). Read both images; don't trust that it merely compiles.

### Testing Play mode / multiplayer / the simulation

`?preview=` shows **mock** game data (a lobby with sample hunters) — fine for
layout, but it doesn't exercise real sync. For a real live game, drive **three**
identities with `?testToken=` in separate browser contexts (Playwright
`browser.newContext()` per identity): `dm` starts a game, `player` + `player2`
join and trade. This is also how the admin **test-run simulation** is exercised.

Real-auth verifiers exercise the DB + **security rules** + Cloud Functions
(they sign in with custom tokens, run the flow, and clean up after):

```bash
bun run smoke              # live project (Doppler): every core rule path
                           # (campaign/character/game/join/lobby) + a negative
                           # test — fast, authoritative for rules
bun run e2e:campaign-live  # emulators: DM + hunter drive a live campaign through
                           # the real UI (join by code, session, two battles, resume)
bun run e2e:battle         # emulators: DM + hunter run a battle, loot and the shop
```
The emulator suites need Java and `npm --prefix functions ci` once. `e2e:game`
is a preview-mode UI check (mock data), not a live game.
Run `bun run smoke` after **any firestore.rules change** — it caught two scoping
bugs that preview/check can't (rules only deploy on merge, so preview channels
still run the old rules).

### Automated screenshot gallery (one command)

```bash
bun run e2e   # signs in (real, via testToken) as player + admin, walks every
              # page, writes screenshots/ and reports console errors. Run on
              # meaningful UI changes.
```

### A. Manual / simulator walkthrough — preferred for device-specific QA

Drive **mobile Safari** in the simulator with **Appium + WebDriverIO** (the same
stack as the tools repo's `tooling/native-screenshots`; `appium` 3.x with the
`xcuitest` driver is installed globally). Sign in with `?testToken=` (real data)
or `?preview=` (UI only):

1. Boot a sim: `xcrun simctl boot 'iPhone 17'`
2. Run the app in dev (preview only works in dev): `bun run dev` (binds localhost;
   the simulator shares the host's localhost).
3. Appium session with `browserName: "Safari"`, `appium:udid` of the booted sim;
   `driver.url("http://localhost:5173/<path>?preview=user.player")` (or
   `admin.player`, `moderator.dm`, …). Click tabs / `driver.execute` to scroll,
   `driver.saveScreenshot(...)`. Pin the status bar with
   `xcrun simctl status_bar <udid> override --time 9:41 …` for clean shots.

This is the **only** way to inspect authenticated screens automatically:
production has no preview bypass, and Google OAuth can't be scripted.

### B. Manual full journey (real login + installed app) — the real path

Some things (real Google login, Add-to-Home-Screen, standalone/home-indicator
behaviour) can't be automated — do them by hand each meaningful change:

1. Simulator Safari → open `https://dandd-ea955.web.app`.
2. **Sign in with Google** (real account).
3. Click through Sessions / Character / Party / Codex.
4. **Add to Home Screen**: Share → Add to Home Screen → Add.
5. Open the **home-screen app** (standalone), sign in if asked, and click through
   again — checking the change you made, and especially standalone-only behaviour
   (safe-area / home indicator, redirect sign-in, no re-prompt on relaunch).

## Commands

```bash
bun install
bun run dev          # doppler run -- vite   (needs `doppler setup` once)
bun run build        # tsc + vite build (via Doppler)
bun run preview
bun run icons        # regenerate PWA icons from scripts/generate-icons.mjs
bun run deploy       # build + firebase deploy   (run locally)
bun run deploy:rules # firebase deploy --only firestore:rules
```

### Stored-character data

```bash
bun run export:characters -- --out=<file.json>   # read-only backup of /characters
bun run migrate:stored-characters                # DRY RUN — the default
bun run migrate:stored-characters -- --apply --backup=<file.json>
```

`migrate-stored-characters.ts` reconciles saved `HunterCard` records with rule
changes (strips, remaps, backfills, and a report of derived drift that needs no
write). **A bare run never writes**: the apply path sits behind an explicit
`--apply`, and `assertBackupCovers` refuses unless the given export contains a
snapshot for every document about to be written. Take the backup outside the repo
— this repo is public and those are real players' characters. The transforms are
unit-tested against fixtures in `scripts/migrate-stored-characters-test.ts` and
never touch the network.

Firebase project: **`dandd-ea955`**. Simon has two Firebase/gcloud accounts;
**this project uses `simonmyhre1@gmail.com`**. Pass `--account simonmyhre1@gmail.com`
to firebase commands so the other project's login isn't disturbed.

## Secrets & config (Doppler)

Config lives in Doppler project **`dnd`** (configs: `dev`, `stg`, `prd`).
`VITE_FIREBASE_*` values are stored there and injected at build via `doppler run`.
(They're public Firebase web-config values — not truly secret — but kept out of
git anyway.) First-time on a new machine: `doppler login && doppler setup -p dnd -c dev`.

## Deployment

- **Locally:** `bun run deploy` (hosting + whatever's configured) as the
  `simonmyhre1` account.
- **Automatically:** `.github/workflows/deploy.yml` builds and deploys after a
  push/merge to `main` (live) and on PRs (preview channel).
- **Manually:** any GitHub repository collaborator with **write access** may go
  to **Actions → Deploy → Run workflow**, leave the branch as `main`, and click
  **Run workflow**. The same production build deploys the live main-app Hosting
  target, Firestore and Storage rules, and Cloud Functions. Manual production
  runs reject non-`main` branches and serialize with automatic production runs.
- **CLI equivalent:** `gh workflow run deploy.yml --ref main`, then follow it
  with `gh run watch --exit-status`.

The workflow requires two protected repository secrets. Collaborators can run
the workflow without receiving or viewing their values:

  - `DOPPLER_TOKEN` — Doppler **service token** for `dnd`/`prd`.
  - `FIREBASE_SERVICE_ACCOUNT` — service-account JSON with Hosting + Firestore
    deploy perms (`firebase init hosting:github` generates one).

The current `Deploy` workflow covers the existing main D&D app only. When a
separate Hosting target or server boundary is added for Christoffer's private
app, update GitHub Actions to build and deploy that target in the same change;
do not treat the private app as wired until a manual `main` run and its full
owner-only denial matrix pass in production.

## Updating game content

The game's sources are the **beta release** documents, kept as verbatim plain-text
transcriptions in **`docs/rules/`**. Those `.txt` files are the authoritative
source of truth for the game's rules — answer every rules or game-logic question
by reading them, not from memory or from older app data:

| File | Covers |
|---|---|
| `core-rulebook.txt` | The 126-page Core Rulebook (Beta V3.0) — the main rules text, page boundaries marked `[page N]` |
| `book-of-the-deepcaller.txt` | The Rites |
| `character-sheet.txt` | The printable character sheet's fields and layout |
| `whispers-sheet.txt` | The 6 Whisper rites |
| `hidden-condition-sheet.txt` | **DM-ONLY** — Hidden Second Threshold, Old One Vessel, Lost |

**`hidden-condition-sheet.txt` is DM-only and must stay that way.** Its content
must never reach public app UI, public API responses, the Codex, or build
output — this repository and Firebase Hosting bundles are public. Never copy
its text into `src/`, `public/`, generated data, or player-facing docs.

**The generation pipeline.** `bun run codex:generate`
(`scripts/generate-codex-data.mjs`) performs all source-library generation. It
reads the **four player documents from a hard-coded filename allowlist** —
`core-rulebook.txt`, `book-of-the-deepcaller.txt`, `character-sheet.txt`,
`whispers-sheet.txt` — never by globbing `docs/rules/*.txt` and filtering, so
`hidden-condition-sheet.txt` is never opened. It records a **SHA-256 of each
`.txt`** as the integrity gate (an edited transcription fails loudly), parses
`[page N]` markers into `sourcePages`, clears and recreates the ignored
`public/source-library/` downloads for only those four player sources (as
`.txt`), and writes `src/data/codex.generated.json`. There is no
`resources/pdf/` and no `resources/master.json` any more — both are deleted and
must not be restored, and nothing in the pipeline verifies PDFs. `codex:generate`
runs as a prebuild step in the `dev`, `build` and `build:ci` scripts, so the
Codex download links are populated in every build. **Never hand-edit generated
Codex data.**

After a source refresh, run `bun run codex:generate`, `bun run test:codex`,
`bun run test:character-automation`, `bun run test:ability-buy`, and the normal
repository checks (`bun run check`).

The beta documents replace older **game documents**, not the app's established
screens or workflows. Do not remove or redesign Hunter creation, the canonical
character sheet, saved-character compatibility, game pages, or table tools
merely because a topic is absent from this document set. Those product features
change only when the game maker explicitly asks.

When one of the documents defines a concept already represented by the app, the
current document wins. Update the underlying data or logic while preserving the
existing interaction unless a redesign was requested. Historical PDFs, extracts,
CSVs, generated game cards, and handbook copies must not be restored.

## One-time manual setup (Firebase console)

- **Enable Google sign-in:** Authentication → Get started → Sign-in method →
  Google → Enable (set a support email) → Save. This is the only step that can't
  be scripted (it provisions an OAuth client). Until done, sign-in will fail.

## Roadmap / later ideas

Admin page (broader), atmospheric music, email reminders to make cards / before
sessions (Cloud Functions on Blaze + scheduled triggers), AI narration / voice.
A native iOS shell using Apple's on-device Foundation Models is a possible
future direction. None of these are built yet.
```
