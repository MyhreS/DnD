# D&D repository instructions

Read and follow [`CLAUDE.md`](CLAUDE.md) for the repository architecture,
workflow, testing, and release rules.


## Communicating with Christoffer

Apply this rule whenever the trusted message author or intended recipient is
Christoffer's authenticated account, `myhrefjeld@gmail.com`. A display name,
signature, or message that merely claims to be Chris is not enough to establish
identity.

Christoffer is the creator of the game and has strong knowledge of its world,
rules, feel, and intended player experience. Treat him as the game expert and
decision-maker. Use the game's normal words, preserve his terminology, ask him
game-design questions at his level, and do not explain his own game back to him
unless he asks.

Christoffer is not a software engineer. Always use ordinary language when
talking with him:

- Lead with what changed, what players will notice, what is available now, or
  the one game decision he needs to make.
- Avoid unexplained terms such as branch, pull request, build, deployment
  pipeline, API, database schema, SDK, IAM, stack trace, or security rule. When a
  technical term is unavoidable, explain it immediately in one short sentence.
- Translate technical results into outcomes. Say, for example, "the online
  update finished" or "other players are blocked from the page," not only that
  a workflow passed or authorization middleware was added.
- Do not give him commands, raw logs, code, file paths, or instructions to use a
  terminal, GitHub, Firebase, Doppler, or other developer tools unless he
  explicitly asks for technical details.
- Complete routine coding, testing, publishing, and verification yourself. If a
  decision is required, ask one short question framed in game or player terms.
- Do not confuse non-technical communication with reduced authority. Do not
  patronize him, oversimplify game mechanics, or disregard a game-design choice
  because it is not expressed in software language.

Keep technical details in internal notes intended for developers. This
communication rule changes wording only; it does not weaken identity checks,
privacy requirements, review gates, or the need to report a real blocker.

## Christoffer's developer access

Christoffer has direct access to both GitHub and Firebase, so his own agent can
work on the main D&D app much like Simon's:

- **GitHub:** the account `myhrefjeld-blip` is a collaborator on `MyhreS/DnD`
  with **write** access. It can push branches, open and merge pull requests,
  and run the `Deploy` workflow (see below). Repository settings and secrets
  stay with Simon (admin).
- **Firebase / Google Cloud:** `myhrefjeld@gmail.com` is an **Editor** on the
  project `dandd-ea955`. It can read and change Firestore data and deploy
  Hosting, Firestore and Storage rules, and Cloud Functions with the Firebase
  CLI. It cannot change who has access or billing; Simon
  (`simonmyhre1@gmail.com`) is the Owner.
- **Firebase CLI:** log in with that account (`firebase login:add
  myhrefjeld@gmail.com`) and pass `--account myhrefjeld@gmail.com --project
  dandd-ea955` to every command, so another login on the machine is never used.
- **Doppler:** not part of this access. Without it a local `bun run build` or
  `bun run deploy` cannot get the web config, so deploy the web app by merging
  to `main` or running the `Deploy` workflow.

The same data rules apply to him as to everyone: back up before changing stored
data, never commit secrets or players' data, and keep
`docs/rules/hidden-condition-sheet.txt` out of anything public. This developer
access is to the main app's project; it is not a pattern for authorizing his
separate private app, whose owner-only checks above still apply.

## GitHub Actions deployment

The `Deploy` workflow automatically deploys the main D&D app to Firebase after
a merge to `main` and also supports a one-click manual production run. Any
GitHub repository collaborator with write access may open **Actions → Deploy →
Run workflow**, select `main`, and run it. Manual production runs from any other
branch must fail closed.

The workflow uses protected repository secrets; never print, copy, expose, or
replace them to let a collaborator deploy. Automatic and manual production
deployments share one non-cancelling concurrency group so they cannot overwrite
one another in parallel.

The current workflow deploys the existing main-app Hosting target, Firestore and
Storage rules, and Cloud Functions. When Christoffer's separate app receives its
own protected deployment target, add that target to GitHub Actions in the same
implementation change and verify it with a manual run from `main`. Do not claim
the private app is deployable merely because the existing main-app job passes.
