# Implementation audit 1 of #121, full stack leftovers L-2 (Core-v, FI-3-s): 4b7ace5 FAIL, 1 important

- Current task: review of draft #121 (lane 2) at 4b7ace5, against plan #119's criteria L2-1 to L2-5.
- Last commit: 4b7ace5 (the code; the head 38299bf only takes out the live-state file). This file is the only thing
  this session commits.
- Next step: the builder fixes I1 and messages this reviewer, who reads only the fix diff.
- Open decisions: none.

Reviewer: Fable 5.2, medium, a fresh session. Written 2026-12-02 20:53 UTC. `REVIEW.md`, the feature map and the plan
(`docs/superpowers/specs/2026-12-02-full-integration-leftovers-design.md`) were read from `main` 0c60b2c. Read from
the pull request: the body, the criteria, `## Reaches` and the whole diff `origin/main...4b7ace5` (8 files).
`4b7ace5..38299bf` only deletes `docs/superpowers/live/claude-project-thread-w6dcn0.md`, so what ran at 4b7ace5
stands for 38299bf. Lane 2 agreed: `packages/core/` saves, a public API, and the shell's test game.

The code does what the plan asks, and an old save plays on with its stars drawn at all three sizes. The one thing
that blocks is a missing row in the feature map.

## What ran

| Check | Commit | Result |
|---|---|---|
| `pnpm lint` | 4b7ace5 | pass (400 files formatted) |
| `pnpm typecheck` | 4b7ace5 | pass (295 files, svelte-check 0 errors) |
| `pnpm test` | 4b7ace5 | 592 pass, 0 fail |
| CI | 38299bf | every check green, read from GitHub at 20:52 UTC (gate, browser-all, browser 1 to 6, lint, typecheck, test, build, budgets, rules, preview, plan, commit-authors, private-names) |
| Browser tests here | none | not run: this container has no browser for the pinned Playwright. CI's run at 38299bf is the evidence |
| The mutation in L2-4 (the step taken out, the journey fails with `"win"`) | none | not run here, for the same reason; taken from the body |
| The fixture made again at `9a45ec5^1` | none | not run; its numbers were checked by hand instead (below) |
| Preview walk, real clicks and keys, 3 sizes | 38299bf (the preview's build) | results under "The preview" |

## Criteria

| Criterion | Verdict | Evidence |
|---|---|---|
| L2-1 a `world` step moves a list from `game` into entities | pass | `version.test.ts` "a world step moves a list from the store into the world, and the store no longer has it": game is `{ name: 'Ann' }`, the world's coins are 1, 4, 9 |
| L2-2 no `entities` gives the step `[]` | pass | same file, "a save with no entities gives the world step an empty list": `seen` is `[[]]`; `saves.ts:113` passes `entities ?? []` |
| L2-3 game 1, world 1, game 2, world 2 | pass | same file, "over two versions the steps run game 1, world 1, game 2, world 2"; `moveSaveForward` (`version.ts:57-73`) runs both at each version before the next |
| L2-4 the old test game save plays on, stars in the world and drawn | pass | `old-save.spec.ts`, green in CI on small-phone; and the preview walk below at 3 sizes |
| L2-5 a save at the running version is untouched | pass | same core file, "a save at the running version runs no step and keeps its file as it was"; `saves.ts:127-130` gives back `checked.data.state` itself when `was === version`; C1 (`world.test.ts`) is in the 592 |

The fixture, checked by hand against the old game (`git show 9a45ec5^1:packages/shell/tests/fixtures/test-game/src/game.ts`):
31 ticks with no input leave `ticksLeft` 360 - 31 = 329 and `seconds` ceil(329 / 60) = 6, the body where `init` put
it (40, 170), and the three stars of the level (300, 160), (420, 250), (520, 90). The fixture says the same. The
level's stars are the ones a new game spawns on the preview, read from its autosave.

## Reaches

Graphify's index is still at 44dce83 (18 hours old), so it was checked and then confirmed by a text search of 4b7ace5.

- `addVersionStep`: Graphify names `version.test.ts`; the text search adds the test game (new in this change). Both
  are in the body. The two older calls (`game`, `carry` in `version.test.ts:18,22`) still type-check under the new
  overloads.
- `moveForward`: its `part` is now only `'carry'`. One caller, `saves.ts:118`, which passes `'carry'`. Not exported
  from `index.ts`.
- `moveSaveForward`, `SavedWorld`: new. One caller, `saves.ts:113`. `SavedWorld` is exported as a type only.
- `createSaves` (through `parse`): the shell's `session.ts`, `host.ts`, `files.ts` and tools `play`, as the body
  says. Their journeys (`access`, `things`, `episodes`) are green in CI.
- The test game's `spawn` and `starShape`: `things.spec.ts`, `access.spec.ts`, and every preview. Nothing left out.

## The feature map

Every journey the change touches still has its test. The new journey has no row: see I1.

## The preview

Walked on https://pr-121-automata-framework-preview.ruken-beta.workers.dev (built from 38299bf) in Chromium at small
phone (360 by 640), tablet (the iPad profile, in Chromium, not WebKit) and computer (1280 by 720), by real clicks and
keys: Go on, skip the splash, New game, pause, Main menu, Continue, "Bring in a save" with the fixture as a file, then
the save it made.

| Step | Small phone | Tablet | Computer |
|---|---|---|---|
| After bringing it in | "Your save is here now."; "Save 2 Stars 0 · Nov 30, 2026, 12:53 AM" | the same | the same |
| The kept file | version 2, no `stars` or `bodies`, 3 stars then 1 player in `entities` | the same | the same |
| Look 1, about 0.5 s in | in play, not won; tick 61; Time 5; Stars 0 | tick 61; Time 5 | tick 62; Time 5 |
| Look 2, about 3.5 s in | in play; tick 250; Time 2; Stars 0 | tick 252; Time 2 | tick 256; Time 2 |
| Colour at each star's middle, both looks | `#ffd23f`, `#ffd23f`, `#ffd23f` | the same | the same |
| Right arrow held 0.4 s | the square walks from x 40 to 112; stars stay | 40 to 115 | 40 to 112 |

So the old save opens in play and not on the win screen, the timer counts down between the two looks (5, then 2),
and all three stars are drawn. The moved save's entities are the same records, with the same values, as the ones a
new game's autosave holds (`shape2D` with `width` 0 and `height` 0 included), so a moved save and a fresh one look
alike to the game. The pictures and the log are in the project's files, for viewing and not keeping:
`audits/leftovers-l2-screens-4b7ace5/` (per size: first, menu, saves after bringing in, play at 0.5 s, play at 3.5 s,
after walking; `log.json`).

## Findings

### I1. The new journey has no row in the feature map

- UNIT: `docs/superpowers/features.md`
- TAG: Important
- REQUIREMENT: the feature map, "A new journey gets a row in the pull request that adds it"; `REVIEW.md` order 3.
  The same gap was Important in audit `full-integration-fi-1a-1` (I3).
- REASON: `old-save.spec.ts` adds a journey (a save from an older version of the game is brought in and plays on)
  and the map does not list it.
- EVIDENCE: `git diff --stat origin/main...4b7ace5` does not touch `docs/superpowers/features.md`; the file on
  `main` has no line naming `old-save.spec.ts`.
- EXPECTED: one row under "Episodes and editions" (beside "A save from a newer version of the game is not played"),
  naming `packages/shell/tests/journeys/old-save.spec.ts` and the test "L2-4: a save from before the stars were
  things is brought in and plays on, its stars in the world and drawn".
- FIX: add that row. Only `docs/superpowers/features.md`.

### N1. The body says the old-save journey ran on computer; it runs on small phone only

- UNIT: the pull request body, `playwright.config.ts`
- TAG: Nit
- REQUIREMENT: report honestly.
- REASON: "journeys `things`, `access` and `old-save` on small-phone and computer" is not what runs.
- EVIDENCE: `playwright test old-save --list` at 4b7ace5 lists one test, `[small-phone]`; the computer profile's
  `testMatch` does not name `old-save`.
- EXPECTED: the body says small phone only, or the journey also runs on computer.
- FIX: correct the sentence in the body (and its "Verify" line, which says small phone and computer). Adding
  `old-save` to the computer list is the builder's call; the walk above passed on computer.

### N2. The body's "Verify" path skips a step a person must take

- UNIT: the pull request body; `old-save.spec.ts:50-51`
- TAG: Nit
- REQUIREMENT: `verify`, run as a person would.
- REASON: the body says "menu, Continue, Saves", and the journey gets there with `send('continue')`. A browser with
  no save has no Continue button, so a person cannot take that path as written.
- EVIDENCE: the preview's first menu shows only "New game" and "Settings" (`computer-2-menu.png` on the first try of
  the walk); Continue shows once a game has been paused.
- EXPECTED: the body names the real path (play, pause, Main menu, Continue), or the journey clicks it.
- FIX: the body's wording; the journey when that file is next touched.

### N3. A moved save with no entities is kept with `entities: []`

- UNIT: `packages/core/src/features/saves/saves.ts:127-130`
- TAG: Nit
- REQUIREMENT: none broken; the plan speaks only of a save at the running version.
- REASON: a save from an older version with no `entities`, moved by a game with no `world` step, is now kept with
  `"entities": []` where the field was absent before.
- EVIDENCE: `saves.ts:113` gives `entities ?? []` and line 130 writes `moved.value.entities` whenever `was !== version`.
- EXPECTED: nothing to change now: `rebuild` reads an absent list and an empty one alike, and the hash is the same.
- FIX: none needed; a line in the comment if the file is touched again.

### P1. A person with a save file and no save on this device cannot bring it in

- UNIT: the shell's menu and saves screen (not this change)
- TAG: Pre-existing
- REQUIREMENT: `REVIEW.md`, every journey reads what a person can make in it; the drunk-grandma test.
- REASON: "Bring in a save" lives on the saves screen, which is reached only by Continue, and Continue shows only
  when this device already holds a save. On a new phone a person must start and pause a game first, which nothing
  says.
- EVIDENCE: the walk above, at all three sizes; the menu on a fresh browser has "New game" and "Settings" only.
- EXPECTED: the saves screen can be reached from the menu with no save on the device.
- FIX: a row for the queue. Not in this pull request.

## Verdict

4b7ace5 FAIL: 1 important (I1, one row in the feature map). L2-1 to L2-5 pass, and the preview shows the old save
playing on with its stars drawn.
