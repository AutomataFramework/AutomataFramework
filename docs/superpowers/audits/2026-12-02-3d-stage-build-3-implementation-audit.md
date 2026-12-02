# Stage 1c build (pull request #72): implementation audit 3 (the merges of `main`)

- Current task: the recheck of the two merges of `main` and the test change after them, pull request #72. Done.
- Last commit examined: `8218c93` (branch `claude/project-thread-ezzm7j`), 2026-12-02 03:00 UTC.
- Next step: the builder fixes I8 with a journey that fails first, then messages this reviewer, who rechecks that
  fix only.
- Open decisions: none for the owner from this review. (The builder reports the owner has put #72 on hold.)

Reviewer: Fable 5.2, medium (the same reviewer as audits 1 and 2). Verdict: **8218c93 FAIL: 1 important**.

Both merges of `main` are solved correctly. What blocks is a walk-on-its-own bug on touch (I8), which the fix to I3
brought in at `74e2f92`, which audit 2 missed, and which the test change in `8218c93` steps around.

## What was examined, and how

- Only the hand-solved parts of merge `b1569fe` (main `44dce83`, #67 and #73; 9 files) and merge `d5888c3` (main
  `ea753d7`, #70; 8 files), read with `git show --remerge-diff`, and the diff `d5888c3..8218c93` (one test file and
  the flaky note).
- Rerun here at `d5888c3`: `pnpm test` 456 pass, 0 fail; `pnpm typecheck` clean; `pnpm lint` clean. Browser tests for
  `packages/3d`, `packages/shell` and `packages/core`, small-phone and computer: 132 pass, 12 skipped, 0 fail (6.8
  minutes). Not rerun at `8218c93` (it changes one test helper); the `packages/2d` browser specs cannot start in this
  container and were not run.
- A real browser walk (Playwright's Chromium, the blockout built from `8218c93`). Pictures:
  `/mnt/project-files/audits/pr72-screens/recheck3/`.
- CI on `8218c93`, read at 03:00 UTC: build, lint, typecheck, test, budgets, rules, plan, commit-authors,
  private-names and preview passed; browser pieces 1, 3 and 6 passed; pieces 2, 4 and 5 were still running. CI on
  `d5888c3` failed in piece 4 (tablet, WebKit), the touch walk (the builder's report; see I8).
- GitHub reports the pull request as mergeable at `d5888c3` (`main` has since moved to `11de27b`).

## The merges

| Merge | Result | Evidence |
|---|---|---|
| `b1569fe` (#67, #73) | Right | `game.ts` keeps `Start` with `episode` and `carried` and keeps `Camera`. Both architecture tests keep both sides. `session.ts`: both `saves.write` calls sit inside `provide(own)`, `settle` and `skipScene` are kept, `load` returns main's `Result`. `page.ts` and `start.ts` keep `files`, `episodes`, `stage`, `edition` and the loaded hash inside `provide`. Words: `skipScene` beside the episode words, en and es. |
| `d5888c3` (#70) | Right | `read.ts` keeps `touchPushed.clear()` and `mouse.next()` (N12 kept). `cues` sits below `cutscenes`, `camera`, `stage` in core; `access` and `cutscene` are both in the shell's list. `Shell.svelte` imports `Captions`, `Cutscene`, `Scene`. `playwright.config.ts`: tablet and computer run #70's journeys and the 3D journeys. |

After both merges every `saves.write`, `serialize` and `hashState` call in the shell is inside `provide(own)`.

Repeated in the browser on the merged build: I1 (both saves hold a physics text of 11,036 characters; the loaded
hash equals the saved hash), I2 (Resume by Enter, Space and the pad's A leaves the cutscene playing; a new press
skips), I3 (no overlap at 1280 by 720, 360 by 640, 640 by 360, 810 by 1080, in play, cutscene and pause, with #70's
play bar), I4 (yaw stays 0.1333 after a release off the canvas), I5 (Spanish words). All still fixed.

## Findings

### I8. On touch, the player walks on by itself after the gate cutscene

- UNIT: `packages/shell/src/features/screens/Shell.svelte` line 140 with
  `packages/shell/src/features/touch-controls/TouchControls.svelte`.
- TAG: Important.
- REQUIREMENT: the spec's cutscene criteria (play goes back to the player after a cutscene; skip equals watch) and
  `build`'s quality bar for touch: the game does only what the player's fingers ask.
- EVIDENCE: at 640 by 360 with touch (Pixel 5 profile), hold the on-screen stick up and walk into the gate. The
  cutscene starts and the stick is taken off the screen (0 sticks shown). Let go, press Skip, touch nothing: the
  player went from z 3.0 at tick 485 to z 12.0 at tick 576. The same happens when the finger is lifted only after
  the cutscene (z 3.24 to 12.0). Cause: `{#if $touchShown && !$scene.playing}<TouchControls />` removes the stick
  while it is held, so its `pointerup` never runs and `host.touchInput(action, [0, 0])` is never sent; the reader
  keeps the last push. Holding the stick is the normal way to reach the gate, so most touch players meet this.
  This came in with the I3 fix (`74e2f92`); audit 2 did not hold the stick into the cutscene and missed it.
  CI's tablet failure at `d5888c3` ("There is no on-screen stick." while walking to the gate) is the same moment,
  and `8218c93` makes the test let go and carry on, so no test sees the stuck push.
- EXPECTED: when the touch controls leave the screen, every stick and button they hold is let go; after the
  cutscene the player stands still until touched.
- FIX: in `TouchControls.svelte`, on destroy (not in the editing panel), send `[0, 0]` for each stick and `false`
  for each button; or do the same in the shell when `$scene.playing` turns true. First a journey in
  `packages/3d/tests/journeys/` that holds the stick into the gate cutscene, skips, and expects the player's place
  not to change over 60 ticks; it fails today.

### Nits (new)

- N14 (was I7) The body's last line is the cloud proxy's footer, not "Requested by **McThayDT**". The coordinator
  reports the proxy adds it on every edit from the cloud and it is accepted on #68, #117 and #118. Not blocking.
- N15 The flaky file `docs/superpowers/flaky/2026-12-02-3d-walk-journeys-under-load.md` stays open for two local
  failures with no output kept (touch walk, over the shoulder, computer). They did not come back in this
  reviewer's full run (132 pass) or the builder's (169 pass). The touch one may be I8's moment; the over the
  shoulder one has no cause yet. It counts toward the flaky cap.
- N16 `8218c93` changes the walk journey's own helper to pass. The change is said plainly in the commit and the
  flaky file, and the race it names is real, so it is not a quiet edit; but with I8 fixed the stick may be let
  go by the product itself, and the helper's new branch should then be looked at again.

## Design patterns

Nothing new in the merges. For I8 the fitting place is the component's own teardown (the controls own their
pushes, so they let them go), not a special case in the cutscene code.
