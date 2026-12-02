Current task: review of pull request #94 (FI-2, the starter asks "2D or 3D?"), round 1.
Last commit: 68c37e4 (the head examined), 2026-12-02T09:50Z.
Next step: done; round 2 (`2026-12-02-full-integration-fi-2-2-implementation-audit.md`) rechecks the fixes at 9b9a080.
Open decisions: none for the owner. One note for the coordinator on the 3D starter (see "The 3D variant").

# FI-2 implementation audit, round 1

Pull request #94, head `68c37e4` (two commits, both authored by McThayDT), against `main` at `efa7d9d`.
Reviewer: Fable 5.2, medium. Read from `main`: `REVIEW.md`, `docs/superpowers/features.md`, `docs/superpowers/queue.md`,
`docs/superpowers/specs/2026-12-02-full-integration-design.md`. Lane 2.

**Verdict: `68c37e4 FAIL: 2 important`.** The code itself held up under every check run here. The two blockers are small:
the branch cannot merge and nothing has run on it in CI (so the play link is dead), and three names in the new files
are not full words.

While this file was being written the builder merged `main` in (7eba90d, only `queue.md` differs from 68c37e4), which
ended the conflict half of I1, so the verdict comment was never posted for 68c37e4; round 2 carries the verdict.

## What ran, at 68c37e4, in this reviewer's container

| Check | Result |
| --- | --- |
| `pnpm lint` | pass (384 files formatted, oxlint clean) |
| `pnpm typecheck` | pass (279 files, svelte-check 0 errors) |
| `pnpm test` | 537 pass, 0 fail |
| Newcomer journey, `small-phone` and `computer` (Chromium) | 2 passed (41.1 s and 28.4 s) |
| Newcomer journey, `tablet` (WebKit) | not run: no WebKit here, and CI has not run it either (I1) |
| `node scripts/preview.ts build` | pass: test game plus `starter/` |
| `create-automata` in a real terminal (pty, 100 columns) | name typed, down arrow twice stays on 2D, Enter: "Made moon-game, a 2D game." |
| CI on the head | **none**: no check runs and no workflow runs exist for `68c37e4` (I1) |
| Live preview link in the body | **404** (I1) |

## The 3D variant (asked by the coordinator)

The merged plan does scope the 3D starter to a later step, so "3D (coming soon)" is what the plan says and is not a
finding.

- Spec, owner cards table, 04:32 UTC: "When should the 3D starter be built, given 3D isn't merged yet?" answered "The
  starter asks 2D or 3D now; 2D ships first and 3D turns on when the 3D package lands (step 15)".
- Spec, "Then, in order", step 1: "The 3D choice is there from the start and says plainly '3D is coming soon' until the
  3D package lands at queue step 15; it then turns on in that step's pull request, with no change to the 2D starter."
- Queue on `main`: FI-2 "2D ships, 3D shows 'coming soon' until step 15"; step 15 "also turns on the starter's 3D
  choice (FI-2)".

Note for the coordinator, not a finding: the owner's standing order lists "starter with a 2D AND a 3D variant" as item 2,
before the test game and the examples, and step 15 sits after the whole core and 2D batches. The owner's own 04:32 card
is what put it there, so the plan is followed; the gap between the two is only worth saying once in the recap.

## Findings

### I1. The branch conflicts with `main`, so CI and the preview never ran

- UNIT: the branch `claude/project-thread-2r6ciz`; `docs/superpowers/queue.md`.
- TAG: Important.
- REQUIREMENT: criterion 1 (C10: the journey passes on the small phone, the tablet and the computer; the body leaves
  the tablet to CI); the owner's standing rule that every pull request carries a playable preview link; "green CI"
  before a lane 2 merge.
- REASON: `main` moved the FI-2 row of `queue.md` (#93) and this branch edits the same row, so GitHub cannot build a
  merge commit and starts no workflow.
- EVIDENCE: `pulls/94` reads `mergeable: false`, `mergeable_state: dirty`. `commits/68c37e4/check-runs` and
  `actions/runs?head_sha=68c37e4` are both empty. `https://pr-94-automata-framework-preview.ruken-beta.workers.dev/starter/`
  answers 404. `git diff HEAD...origin/main` touches only `docs/superpowers/queue.md`.
- EXPECTED: the branch merges cleanly, CI runs all browser pieces (the tablet run of the newcomer journey among them),
  and both preview links play.
- FIX: merge `origin/main` into the branch (a merge commit, no rebase), keeping this branch's FI-2 status wording and
  `main`'s other rows. Only `docs/superpowers/queue.md` may change in the resolution. Then read the check runs and open
  both links before asking for the recheck.

### I2. Three names in the new code are not full words

- UNIT: `packages/create-automata/template/src/rules.ts`, `packages/create-automata/src/bin.ts`.
- TAG: Important.
- REQUIREMENT: the owner's standing rule (2026-12-02 04:55 UTC): full words over single letters and abbreviations,
  told to every implementer. `rules.ts` is a new file and is the one a newcomer copies from.
- REASON: `dx` and `dy` in `move` (`rules.ts` lines 11 to 17) and `arg` in `main` (`bin.ts`, three arrow functions).
  The lint rule only looks at type parameters, so lint stays green.
- EVIDENCE: `const [dx, dy] = isDown('pointer') ? …`; `args.find((arg) => arg.startsWith('-') && !flags.has(arg))`.
- EXPECTED: full words, for example `[towardX, towardY]` (or `[stepX, stepY]`) and `argument`.
- FIX: rename only; `rules.ts` and `bin.ts`. The line budget for the template (254 of 700) has room.

### N1. Nothing on the play screen says what to do (Nit)

- UNIT: the starter's play screen and `README.md`.
- REASON: play shows two squares, the pause button and, on touch, the stick. The goal ("walk the white square onto the
  yellow one, three times") is only in the README and a code comment. The drunk-grandma rule says nothing should need
  explaining. The old starter had the same gap, so this does not block.
- FIX, when the template is next touched: a short line on the menu under the name, or a HUD text, in the game's words.

### N2. The README's HUD line shows a raw key (Nit)

- UNIT: `packages/create-automata/template/README.md`.
- REASON: the example line `{ "type": "text", "shows": "game.reached", "label": "reached", "where": "top" }` works
  (tried in the built starter: it shows "reached 0" at the top), but "reached" is a word the game has not written, so
  it shows the key itself until the newcomer adds it to `messages/en.json`. The next README line says where words go
  but does not tie the two together.
- FIX: one more clause, "and add `reached` to `messages/en.json`".

### N3. `## Reaches` leaves out two readers of the template (Nit)

- `tests/no-content.test.ts` (it names `packages/create-automata/template/messages/en.json`) and
  `scripts/check-line-budgets.ts` (it counts `create-automata/template`) both read the template folder. Neither is a
  caller of a changed exported symbol, and both ran green (`pnpm test`; the body's line-budget count), so this is a
  nit. Graphify (index at `44dce83`) gives `wordProblems` one caller, `check.run`, and `commentBody` two, the comment
  job and its test; all three are in `## Reaches`. `main`, `Io` and `Choice` in `bin.ts` are used only by
  `cli.test.ts`; `buildStarter` only by `build` and `preview.test.ts`.

### P1. The "no graphics card" pop-up covers the pause button on a small phone (Pre-existing)

- UNIT: shell pop-ups (unchanged in this pull request).
- EVIDENCE: small phone, 360 by 640, first play: the pop-up's close button is at (296, 32, 44 by 44) and the pause
  button at (300, 12, 48 by 48); the two overlap for as long as the pop-up shows (shots `small-phone-2-play-0.5s` and
  `small-phone-3-play-3.5s`). It only shows on a device with no graphics card, as this container is. Same family as
  the queued N9 and N11 ("a pop-up covers the screen's title until closed").
- FIX: goes with N11 in the queue.

## Criteria

| Criterion | Result | Evidence |
| --- | --- | --- |
| 1. C10 newcomer journey on three profiles | phone and computer pass here; **tablet not shown** | I1 |
| 2. "2D or 3D?" on a terminal; 3D shown, not pickable | pass | six tests in `cli.test.ts`; the pty run above |
| 3. Two things in the world, `{ reached: 0 }` in the store, wins after three, stays in the picture | pass | `starter.test.ts`; the walk below |
| 4. `automata check` knows `gameName` | pass | `check.test.ts` |
| 5. Preview links `/starter/`; `buildStarter` | test passes; **live link not shown** | `preview.test.ts`; I1 |
| 6. C11 drunk-grandma | pass, with N1 | one primary button on every screen, measured below |
| 7. iPad walk | "assumed to pass, not tested", as the body says | |

Changed tests named in the body (`plays.test.ts`, `check.test.ts`, `newcomer.spec.ts`) were read first: each change
follows the starter's new shape (three goals, a menu of its own, entities instead of `state.game.x`), and none
loosens an older assertion. `newcomer.spec.ts` now asserts more (save hash equals loaded hash, store and goal after
Continue).

## The stack, the names and the patterns

- Entities in Koota: both squares are `state.world.spawn(...)` with core's `position`, 2d's `shape` and a tag trait;
  `move` and `reach` read them through `world.query` and `queryFirst`. The game has no draw code past `clear()`;
  `drawSet` draws.
- Other state in Nano Stores: `init` gives `{ reached: 0 }`; the only write is `state.store.setKey('reached', …)`, the
  only read `state.game.reached`. After pause, reload and Continue the loaded hash equals the saved one and the goal
  entity is at its second spot, so both halves save and load.
- Systems the Bevy way: `start: [set('spawn')]`, `update: [set('move'), set('reach', { after: 'move' })]`,
  `draw: [drawSet]`.
- Patterns are named in the body (Factory, Prototype, Component and ECS, State and Observer, Update Method and
  Command, Template Method) and Factory in `bin.ts`. They match what the code does.
- Type parameters are full words (`Game<Progress>`, `State<Progress>`). Other names: see I2.

## The walk (a local build of 68c37e4, since the live preview does not exist yet)

`node scripts/preview.ts build`, served from a local port, driven in Chromium by real clicks, a held pointer and keys.
Looked at twice, a few seconds apart, in play and on pause; every number read at both.

| Profile | Menu | Play at 0.5 s and 3.5 s | Reach 1, pause, reload, Continue | Reach 2 and 3, win | Controls overlapping |
| --- | --- | --- | --- | --- | --- |
| small phone 360 by 640 | New game 323 by 60, one primary | same state at both: reached 0, squares at (20, 20) and (260, 20) | loaded hash equals saved; reached 1; goal at (260, 140) | win at reached 3 | none of the game's own; P1 |
| tablet 810 by 1080 (Chromium, touch) | New game 388 by 60, one primary | same at both | same | same | none |
| computer 1280 by 720 | New game 502 by 77, one primary | same at both | same | same | none |

- Pause looked at twice, 3 s apart: state identical (the game does not run behind the pause screen).
- With a save, the menu shows Continue (primary) above New game; one primary button on menu, pause and win.
- No sideways scroll at any size. The canvas is letterboxed on the phone and tablet and fills the computer.
- Keys alone on the computer: Enter on the focused New game starts play, the arrow keys move the square to (304, 20)
  and count reach 1, Escape pauses with the focus on Resume, Enter resumes. On the win screen, Down then Enter goes to
  the main menu with the focus visible on each.
- The tablet here is Chromium at the iPad's size, not WebKit. WebKit is CI's to show (I1).
- No page errors. The only console lines are the container's missing graphics card.

Shots: project files, `audits/fi-2-screens/` (36 walk shots, 12 keys shots, the README HUD line, and `log.json` with
every control's box).

## For the recheck

Send the fix commit. The recheck reads only the fix diff, the check runs on the new head, and both live links (the
test game and `/starter/`) on the three sizes, a few seconds apart.
