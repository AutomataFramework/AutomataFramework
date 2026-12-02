Task: review of AutomataFramework #106 (menus: hold to repeat, right stick scrolls, quiet first focus), lane 2.
Last commit: 1dad61b examined (code commit a3552f0), 2026-12-02T15:05Z.
Next step: the builder fixes finding 1; this reviewer rechecks only the fix diff.
Open decisions: none of the reviewer's. The shell line budget card (5363 of 5300) is the owner's.

# Implementation audit 1: menu hold to repeat (#106)

**1dad61b FAIL: 1 important**

Reviewer: Fable 5.2, medium. Read from `main` (d053a6d): `REVIEW.md`, `docs/superpowers/features.md`. Read at
1dad61b: the body's criteria and `## Reaches`, and the whole diff.

## What ran

- `pnpm test` at 1dad61b in a cloud container: 558 pass, 1 fail (`check-line-budgets`, shell over its budget). Known,
  waits on the owner's card; not counted against this change.
- `bun test` on `remap`, `access` and `tests/feature-map.test.ts`: 23 pass.
- CI at 1dad61b: lint, typecheck, build, preview, rules, browser 1, 2, 3, 4 and 6 of 6 green. `test` and `budgets`
  red for the line budget. `browser 5 of 6` red on `page.spec.ts:517` criterion 11 (the debug window), the flake
  written up in `docs/superpowers/flaky/2026-12-02-page-journey-debug-hold-still.md`; 54 passed, 1 failed there.
  The new menu journeys ran green in CI on computer, small phone and tablet shards.
- The preview (`pr-106-automata-framework-preview`, built from 1dad61b) driven with a stand-in pad at 1280×720 and
  1280×420, Chromium, by a script.
- Not run: criterion 8 (the new journeys failing on `main`) was not run again; no real pad, Mac or iPad.

## Reaches, checked with Graphify (index 44dce83) and by search

- `createPadReader`: `start.ts` `begin`, `remap.test.ts`. Listed.
- `createNavigator`: `start.ts` `begin`. Listed (as `padFrame`).
- `createAccess`: Graphify does not resolve it at its index; by search the only caller is `start.ts:294`. `navigated`
  is called only from `Shell.svelte` (lines 92 and 164). Covered by the body.
- `Shell.padScroll`: `start.ts:342` only, in the diff.
- No caller left out.

## Findings

### 1. A direction held when a screen opens runs through it at once, with no wait

UNIT: `packages/shell/src/features/remap/pad.ts` (`poll`), `packages/shell/src/features/navigate/navigate.ts` (`padFrame`).
TAG: Important.
REQUIREMENT: criterion 1 ("a held direction moves once, waits 0.8 s, then repeats"), and `repeat.ts`'s own promise
"so one press never moves twice by accident". Gamepad is a game default.
REASON: the pad's repeater keeps counting in play and across a screen change, so a stick or d-pad already held when
a screen opens is long past its wait and moves the focus every 0.05 s from the first frame.
EVIDENCE: on the preview at 1dad61b, 1280×720: New game, hold the left stick down for 1.5 s (walking), press Start.
The pause screen opened at 8562 ms and the focus moved at 8573 (Settings), 8623 (Main menu), 8673, 8723 (Resume),
8773, 8839, 8890, 8956: eight moves in 400 ms, off Resume at once. On `main` a held stick moves nothing on the
pause screen. A player who pauses while walking, then presses A, presses whatever the focus ran to (Main menu
included). The same holds for a win or lose screen that opens while the stick is held. In play the repeats also
set `touch.shown` false and `usingPad` true every 0.05 s instead of once per press. Keys do not have this: an
arrow held in play is never given to the repeater, and the computer's repeat is dropped.
EXPECTED: a direction already held when a screen opens does not move it until it has been held a whole 0.8 s on
that screen (or is let go and pressed again); nothing repeats in play.
FIX: start the wait again for held directions when the screen changes, and make no repeats while playing (for
example a `rest()` on the pad reader called from the navigator's `show()`, with repeats skipped while `playing`).
May touch only `remap/pad.ts`, `remap/repeat.ts`, `navigate/navigate.ts` and their tests. Check: a journey that
holds the left stick in play, pauses with Start, and reads the focus still on Resume some frames later; it must
fail on a3552f0.

### 2. The new journeys are not on the feature map

UNIT: `docs/superpowers/features.md`. TAG: Nit.
REQUIREMENT: `review`: the map holds one line per journey with its test, and is the walk's list.
REASON: five new journey tests in `menus.spec.ts` (held arrow, held d-pad, right stick, quiet focus by keys and by
pad) have no row, so the slice-end walk will not list them.
EVIDENCE: no row in `features.md` at 1dad61b names them; `tests/feature-map.test.ts` passes because it only checks
the other way.
EXPECTED: one row each (or one per behaviour). FIX: `docs/superpowers/features.md` only. Small enough to ride with
the fix for finding 1.

### 3. Command and an arrow on a Mac may leave the arrow held

UNIT: `packages/shell/src/features/screens/Shell.svelte` (`holdArrow`, `letGo`). TAG: Nit. Not reproduced: no Mac here.
REASON: macOS sends no `keyup` for a key let go while Command is down, so the shell would keep repeating that arrow
until the window loses focus or the arrow is pressed again.
EXPECTED: an arrow pressed with Command, Control or Alt is not held, or the hold ends when the modifier is let go.
FIX: `Shell.svelte` only; check on the owner's Mac.

### 4. The right stick is read from axis 3 whatever the pad's layout

UNIT: `packages/shell/src/features/remap/pad.ts` (`scroll`). TAG: Nit.
REASON: on a pad whose `mapping` is not `standard`, axis 3 can be a trigger that rests at 1 or -1, which would
scroll every list by itself. The left stick is read the same way already, so this follows the file's habit.
EXPECTED: scroll only for a `standard` pad, or note the limit. FIX: `pad.ts` only, when next touched.

## Notes, not findings

- The right stick also scrolls on the wide layout: at 1280×420 the settings list (315 px of room) went to the end.
- `docs/superpowers/live/claude-project-thread-ahp17t.md` is still in the diff; it goes before the merge.
- `createAccess` now listens on the window and never stops; fine for one game per page, as today.
- This audit file is in the project's shared folder and not in the pull request: the reviewer's session may push
  only to its own branch. The builder may commit it as is.
