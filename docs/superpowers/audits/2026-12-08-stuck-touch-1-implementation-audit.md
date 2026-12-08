Current task: implementation review of Framework #147 (held touch controls let go when the game ends or pauses), round 1.
Last commit: dbe4842 examined (the pull request's head); this file is the reviewer's only change (2026-12-08 15:00 UTC).
Next step: the builder fixes the three Important findings; the same reviewer rechecks only that diff.
Open decisions: none.

# Implementation audit 1: the stuck touch fix (#147)

**dbe4842 FAIL: 3 important**

Reviewer: Fable 5.2, medium, a fresh session. Lane 2 (`packages/shell/`). Read from `main` (5e18964): `REVIEW.md`,
`docs/superpowers/features.md`. Read at dbe4842: the body's criteria and `## Reaches`, the whole diff
(5e18964...dbe4842, 3 files, +80 -1), `TouchControls.svelte`, `play/session.ts`, `navigate/navigate.ts`,
`screens/Shell.svelte`, `touch-controls/state.ts`, core `input/read.ts`.

The fix itself is right and does what the owner asked. All three findings are about its tests and its map row; none
asks for a change to the two source files.

## Acceptance criteria

| Criterion | Result | Evidence |
| --- | --- | --- |
| Stick held when the game is lost, lifted there, Try again: no move in 20 ticks | PASS | `inputs.spec.ts:410`, small-phone: 0 px at dbe4842; 54.0 px with the two source files put back to `main` |
| The same through pause and Resume | PASS | `inputs.spec.ts:420`: 0 px at dbe4842; 56.7 px without the fix |
| A finger on the picture that the browser cancels stops the square | PASS | `inputs.spec.ts:430`: 0 px at dbe4842; 30.0 px without the fix |
| Stick, Jump and the move-and-resize editor play as before | PASS | `inputs`, `touch-editor`, `layouts`, `menus` on small-phone and computer here: 41 pass, 17 skipped by profile, 0 fail |

The three new tests fail for the right reason: with only `session.ts` and `TouchControls.svelte` restored from `main`
and the tests kept, each fails on its last `expect` with the numbers the body names.

## Reaches (Graphify at 5e18964, the base)

- `createSession`: one caller, `begin()` in `start/start.ts` (L237). Listed.
- `TouchControls.svelte`: imported by `screens/Shell.svelte` only. Listed.
- `host.touchInput` ends in `session.reader.touch` (`start/start.ts:352`), the one sender of touch to the reader.
- No exported symbol changed its shape. No caller is left out.

## What clears what (the coordinator's list)

| Held input | Reset, pause, a menu | Focus loss | How it was checked |
| --- | --- | --- | --- |
| Touch stick and buttons | let go as the controls go away (`TouchControls.svelte:19`) | a hidden page pauses, so the same path | new tests; scratch runs below |
| A finger on the picture | ends at the lift, heard by the page | ends at `blur` and `pointercancel` (`session.ts:61`) | new test; scratch runs below |
| Keys | a lift is heard by the page; held through a pause on purpose | core `onBlur` clears them | unchanged; `inputs.spec.ts:236`, `:271` pass on computer |
| Gamepad | read fresh each tick; a held button waits for a new press | read fresh | unchanged; `inputs.spec.ts:210` passes on both profiles |

Earlier held-key work (audits `held-key-1`, `held-key-2`, `input-fixes-104-1..3`) is not regressed: core `read.ts` is
untouched, its unit tests ran in CI's `test` job (green), and the held-key and held-pad journeys above pass.

Scratch runs by the reviewer on small-phone at dbe4842 (a temporary spec, deleted, never committed), each 0 px or 0
jump ticks after:

- Jump held when the game is lost, lifted on the lose screen, Try again: 0 jump ticks in 20.
- A finger on the picture when the game is lost, lifted on the lose screen, Try again: 0 px.
- A finger on the picture, then `blur` on the window: 0 px in 10 ticks.
- Stick held, then a key hides the controls, then the lift: 0 px in 20 ticks.
- Stick held, the page hidden then shown (pause), Resume: 0 px in 20 ticks.
- Stick held with a mouse pointer instead of a finger, lost, Try again: walked 27 px while held, 0 px after; 54 px
  after without the fix. This one needs no Chromium touch driver (finding 2).

The live preview (`https://pr-147-automata-framework-preview.ruken-beta.workers.dev`, status 200), driven on a
360 x 640 phone: the square at x 40, stick held 0.5 s to x 121, lost, lifted, Try again; x 40 at 0.5 s and x 40 again
at 3.5 s.

## Findings

### 1. The three new journeys have no row on the feature map

- UNIT: `docs/superpowers/features.md`.
- TAG: Important.
- REQUIREMENT: the map's own rule, "A new journey gets a row in the pull request that adds it"; `REVIEW.md` Order 3.
- REASON: the walk and the next reviewer use the map as their list, so a stuck stick would not be walked again.
- EVIDENCE: `features.md` on `main`, lines 56 to 65, holds every other test of `inputs.spec.ts`, the held-key one
  included (line 63); the diff does not touch `features.md`.
- EXPECTED: one row per new journey (lost and Try again, pause and Resume, a cancelled finger), plus one for finding 3.
- FIX: add the rows. Only `docs/superpowers/features.md`.

### 2. Safari's engine never runs the fix

- UNIT: `packages/shell/tests/journeys/inputs.spec.ts` (the three new tests).
- TAG: Important.
- REQUIREMENT: `REVIEW.md`, Edge cases: WebKit has a line with what ran; a case checked only by reading the code is
  Important. The owner's own touch device is an iPad.
- REASON: all three tests skip when the browser is not Chromium, and the computer profile has no touch, so the fix
  runs on small-phone only. The body's WebKit line names tests that do not exercise the change.
- EVIDENCE: `test.skip(browserName !== 'chromium', ...)` at lines 415, 425, 435; the local run shows them skipped on
  computer. The reviewer's mouse-pointer scratch run above holds the stick with `page.mouse.down()` and shows the
  same bug and the same fix, with no CDP.
- EXPECTED: the lost-and-Try-again and pause-and-Resume journeys also run on the tablet profile (WebKit) in CI.
- FIX: hold the stick with `page.mouse` where the browser is not Chromium (the controls take any pointer), so the
  tablet job runs both; for the picture, a mouse held on the canvas and a `pointercancel` on the window does the same.
  Update the body's WebKit line with the CI job. Only `inputs.spec.ts` and the body.

### 3. Losing focus has no test

- UNIT: `packages/shell/tests/journeys/inputs.spec.ts`.
- TAG: Important.
- REQUIREMENT: `build`, "Write the failing test first, for every behavior ... change"; `REVIEW.md`, Edge cases
  (leaving partway is shown by a run, not by words).
- REASON: `session.ts` now ends the picture finger on `blur`, and the body says so under Edge cases, but no test
  would fail if `blur` were taken out of the list.
- EVIDENCE: the three tests send `touchEnd` or `touchCancel` only. The reviewer's scratch run (a finger on the
  picture, `window.dispatchEvent(new Event('blur'))`, 0 px in 10 ticks) passes at dbe4842.
- EXPECTED: a journey that holds the picture, takes focus away, and sees the square stand still; it fails on `main`.
- FIX: one more test of that shape. Only `inputs.spec.ts` (and its map row, finding 1).

### Nits

- A finger kept on the stick through a pause and Resume now has to be lifted and put down again before it walks
  (the controls let go as the menu opens, and the finger's capture went with the old button). Read from the code,
  not run. It is the safe side of the bug; say it in the body.
- The comment on core's `forget()` test ("keeps a touch held across a resume") describes a case the shell no longer
  reaches. Leave core as it is; note it when `read.ts` is next touched.
- `shell/start` is at 850 of 850 lines (CI `budgets`): the next line there is an owner card.

### Pre-existing

- `packages/2d/src/features/run/controls.ts` ends its picture finger on `pointerup` only (the builder reported it in
  the body). Needs a queue row.
- `session.ts`: any `pointerup` on the page ends the picture finger, so lifting a second finger (off Jump, say) stops
  a walk toward a finger still down. Needs a queue row.

## Edge cases

- Leaving mid-request: nothing is sent or saved. A hidden page with the stick held, then Resume: scratch run, 0 px.
  PASS. Focus loss on the picture: scratch run passes, no committed test. FAIL (finding 3).
- Slow or failed network: the change makes no request; the preview loaded and played over the network. PASS.
- Smallest phone: the three new tests and the scratch runs on small-phone (360 x 640); the preview at the same size.
  PASS.
- WebKit: not run here (no WebKit in this container). CI's browser jobs ran the tablet profile, where the three new
  tests skip themselves. FAIL (finding 2).

## Standing rules

- Budgets (CI `budgets` at the merge of dbe4842): `shell/controls` 693 of 700, `shell/start` 850 of 850. Hold.
- Names: `holding`, `ends`, `letGoOnAScreen`, `between`, `back` are full words; `cdp` follows line 68 on `main`. CI
  `lint` (which holds the `full-words` rule) is green.
- No words, pictures or screens changed. No private name (CI `private-names` green). Commits by McThayDT, each with
  a `Checked:` line (CI `commit-authors` green). The body ends with "Requested by **McThayDT**" and carries the
  preview link line.

## CI at dbe4842 (every job ended)

`rules` success, `plan` success, `commit-authors` success (twice), `private-names` success (twice), `preview`
success, `budgets` success, `build` success, `test` success, `lint` success, `typecheck` success, `browser 1 of 6`
to `browser 6 of 6` success (six jobs), `browser-all` success, `gate` success. 20 jobs, none red, none skipped.
(Runs 48086322950, 48086323002, 48086323028.)

## What ran (cloud container, Node 22, Chromium only)

- Playwright `inputs`, `touch-editor`, `layouts`, `menus` on small-phone and computer at dbe4842: 41 pass, 17
  skipped, 0 fail.
- The three new tests with the two source files from `main`: 3 fail (54.0, 56.7, 30.0 px).
- Six scratch runs and the live preview, above.
- Not run here: `pnpm test`, `pnpm lint`, `pnpm typecheck` (read from CI), the tablet and phone-webkit profiles. A
  real iPad: not tested.
