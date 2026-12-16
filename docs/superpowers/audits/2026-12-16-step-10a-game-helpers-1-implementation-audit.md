7d3955d PASS

# Step 10a, Game helpers (S10a-1, Framework #242): the one review

- Task: the one lane 2 review of draft #242 (branch claude/project-thread-bni398); round 1 at 6ca3e4c, recheck at 7d3955d.
- Last commit: 7d3955d (judged); this file only, on claude/project-thread-f3dg7f.
- Next step: builder C picks this commit; the head moves by that pick alone, and this reviewer names the new head.
- Open decisions: none for the owner.

## Recheck at 7d3955d

Old line 1: `6ca3e4c FAIL: 4 important`. Read: the fix diff `6ca3e4c..7d3955d` only (builder B's 2858a51, the flaky
record 10caf07, the merge 8cd194d, and 7d3955d, which is round 1 of this file picked) and the pull request body.
Written 2026-12-16T19:13Z (`date`).

| Check, at 7d3955d | Result |
| --- | --- |
| `pnpm test` (`bun test --isolate`) | 1434 pass, 0 fail (201 files) |
| `action-hints.spec.ts` and `files.spec.ts`, `--project=small-phone --project=computer` (where each is listed) | 93 pass, 20 skipped as written, 0 fail |
| Reviewer's probe 1 again, now also reading each thing's drawn place (20 by 16 design px, 22 under its marker): 1280 by 720, 640 by 360, 768 by 1024; keys and pad; English Normal, Spanish Bigger text 2 with the letters; each thing lit in turn | 48 steps: two Hold chips at every step, none over a thing, a ring, another chip, a bar button or a HUD chip, none cut, all inside the box |
| Reviewer's probes 2 and 4 again (`?throw`, the error screen) | Tab bound: focus goes Try again, Main menu. Enter bound: Enter on "Main menu" shows the menu |
| Reviewer's probe 3 again | Tab in play lights "Hold Open" and the focus stays put; on pause Tab walks Resume, Save, Load, Settings |
| CI at 7d3955d | run 49876738197: gate, browser-all, browser 1 of 10 to 10 of 10, test, lint, typecheck, budgets, build, plan, rules, private-names, commit-authors: success. Run 49876738556: preview, success. Run 49876750996: private-names, commit-authors, success. Run 49876738178: the same two, cancelled (no failure to read) |

- **I1: fixed.** `holdsPlace` is its own part (`hint-hold/hold.ts`, 39 of 100; hint-place 180 of 200). Chips stack
  upward first. At 1280 by 720, Spanish, Bigger text 2, letters: chips at y 248 to 282 and 206 to 240, the things at
  y 340 to 372, all three whole in the picture. In the 640 by 360 box the row above the first chip meets the HUD
  chips, so the second goes below: y 186 to 214, the things at y 170 to 186, whole and readable (seen in the
  picture). `hold.test.ts` covers round 1's unit cases: two rings by the bottom edge stay inside, three hollow rings
  get three clear chips, no room gives no chip. The two new journeys pass here.
- **I2: fixed.** `navigate.ts` line 126 is `inPlay(playing && !failed)`; the new `?throw` journey with Tab and Enter
  bound passes on both profiles here, and the reviewer's own probes agree.
- **I3: fixed.** `## Reaches` has "Callers of the changed exports", with `readInputs` (2d `readControls`, the shell's
  `createSession`, the note that only the shell calls `inPlay`), `touchActions` (`createTouchState`) and
  `createSavingSign` (`begin`), and more.
- **I4: fixed.** `build.test.ts` "carries only the pictures and fonts it carried before step 10a" is in the 1434.
  Its red on a planted picture is the builder's word (the commit message); it was not planted again here.
- N1 (the starter's stick sums) is in the body; N2 (Marker's comments) is fixed. P1 stays a queue row.

Nits from the recheck (none blocks):

- R1. The shell does not know a thing's size: `holdsPlace` takes a thing to be the ring's size each way from its
  marker (`size`, 22 px by keys). The test game's things are drawn under their markers (14 to 30 design px below),
  so a chip that must go below clears them by 0 px in the 640 box only because of their size; a game with a taller
  thing would have it covered there. The journey's `holdsOnThings` uses the same 22 px box, not the drawn place.
  When `hint-hold` is next touched, measure the drawn thing.
- R2. With no clear row a ring shows no Hold chip (builder B's call, an owner-reversible choice): plain Next and a
  click on the ring still reach the thing. It did not happen in any measured step.

## Round 1 at 6ca3e4c: "6ca3e4c FAIL: 4 important"

Reviewer: Fable 5.2, medium, read-only. Read from `main`: `REVIEW.md`, the feature map. Read at 6ca3e4c: the spec
(`docs/superpowers/specs/2026-12-16-step-10a-game-helpers-design.md`, criteria 1 to 22, "Edge cases", "Review focus"),
the pull request body, the three critic audits, the diff `origin/main...6ca3e4c` (132 files). Graphify's index is at
de83a0f (before step 10c and this slice): callers were asked there and confirmed by a search of the files at the head.
Written 2026-12-16T18:34Z (`date`).

## What ran, at 6ca3e4c

| Check | Result |
| --- | --- |
| `pnpm test` (`bun test --isolate`) | 1431 pass, 0 fail (200 files; the build-lock race the body names did not show) |
| `action-hints.spec.ts`, `hud-count.spec.ts`, `helpers-agree.spec.ts`, `--project=small-phone --project=computer` (Chromium) | 93 pass, 19 skipped as written, 0 fail |
| Reviewer's probe 1 (throwaway journey, `computer`, keys and pad): `?things=3&near=3`, Tab through all seven actions so each thing is lit in turn; every drawn box read at each step; 1280 by 720, 640 by 360 and 768 by 1024; English Normal text, Spanish Bigger text 2 with the letters | no Hold chip meets another chip, a ring, a bar button or a HUD chip, and no word is cut, in any of 48 steps. **The chip placed below a ring is drawn over the things** (I1) |
| Reviewer's `check.ts` (calls `holdsPlace`) | two rings by the bottom edge: the second chip is at y 719 to 753 in a 720 px picture (I1); three hollow rings: chips 2 and 3 overlap by 34 px (I1, beyond three things) |
| Reviewer's probe 2: `?throw` (the game's own code fails on tick 100), the error screen, Tab four times; with and without Tab bound to `next` | not bound: focus goes Try again, Main menu, page, Try again. **Bound: focus never leaves the page** (I2) |
| Reviewer's probe 4: the same error screen with Enter bound to a game action, arrows to "Main menu", Enter | not bound: the menu shows. **Bound: nothing happens, "Something went wrong" stays** (I2) |
| Reviewer's probe 3: Tab in play, then on pause | in play the lit action moves to "Hold Open", focus stays on the page, the game does not pause; on pause Tab walks Resume, Save, Load, Settings |
| `old-flow.ts` against `git show origin/main:packages/shell/src/features/flow/flow.ts` | `createFlow`, `Place` and `plays` are the same text; only the import path differs |
| The diff for goldens, pictures, fonts, dependencies (`git diff --stat` on `tests/golden`, picture and font endings, the package files, the lockfile) | empty |
| CI at 6ca3e4c | every job green: see "CI" |

The probe, its pictures and its numbers: `/mnt/project-files/step-10a-build/review/`.

## Important

**I1. UNIT: `hint-place/place.ts` `holdsPlace` (the fix f1270cf). TAG: Important. REQUIREMENT: criterion 10 ("Nothing
but the marker is drawn over the thing"; "every button is whole inside the box") and 10b (three things).**
REASON: the fix keeps the two Hold chips off each other by putting the second one below its ring, and "below" is
checked against nothing: not the picture's bottom, not the chips placed before it, and it is where the things are.
EVIDENCE: probe 1, `computer`, keys, `?things=3&near=3`, Spanish, Bigger text 2, letters on, 1280 by 720: the second
chip "Tab Mantener" is at x 343 to 569, y 331 to 365; the chest is drawn at x 380 to 420, y 340 to 372 and the sign at
x 436 to 476, same rows, so 25 of their 32 rows are under the chip (`review/p1-es-2-letters-1280-step0.png`: only a
strip of each thing shows under the pill, and the player's square is hidden too). In the 640 by 360 box with the sign
lit the chip (x 81 to 263, y 175 to 203) is over all three things, drawn at y 170 to 186
(`review/p1-es-2-letters-640-step5.png`). The same
at English Normal text whenever a thing other than the chest is lit (chip 2 at y 331 to 359). The new journey passes
because `measured()` knows the markers, not the things. `check.ts`: rings at y 700 in a 720 px picture give a second
chip at y 719 to 753, outside the picture; three hollow rings give chips 2 and 3 overlapping by 34 px.
What holds: round 2's own case is fixed (chips at y 259 to 293 and 331 to 365, 38 px apart; the unit test and the
journey were seen failing first by the builder and pass here), by keys and by pad, with each thing lit in turn.
EXPECTED: every Hold chip whole inside the picture, off every other chip, ring, HUD chip and bar button, and never
on the things: the chips stack upward, away from the things, which sit under their markers.
FIX: in `holdsPlace` only: when "above" meets something, try the next row up (above what it met) until it is clear
or the top is reached, and only then go below; check the place chosen against the picture and everything placed, the
same way. Unit tests: two rings by the bottom edge, three hollow rings, and round 2's case now with both chips above
the rings. In the `near=3` journey, also assert no Hold chip's box holds a thing's drawn place (the marker's centre
plus the test game's 22 px). Files: `hint-place/place.ts`, `place.test.ts`, `action-hints.spec.ts`
(`ActionHints.svelte` only if the call changes). hint-place is at 198 of 200: split, never raise.

**I2. UNIT: `navigate/navigate.ts` line 126 with core `input/read.ts` `inPlay`. TAG: Important. REQUIREMENT: the
standing rule "Everything works with the keyboard alone", and the change's own promise (read.ts: "every key on a
screen stay[s] the browser's").**
REASON: when the game's own code fails in a tick, the loop's `failed()` sets `failed` and calls `show()` without
setting `playing` false (unlike `fail()`), so `session.reader?.inPlay(playing)` tells the reader it is still play
while the error screen shows, and every key the game binds is kept from the browser there.
EVIDENCE: probe 2 and probe 4, above (`review/p2-bound.json`, `p2-unbound.json`, `p4-bound.json`,
`p4-unbound.json`). With Tab as `next`, Tab does nothing on "Something went wrong". With Enter bound to an action,
Enter on the focused "Main menu" does nothing: a person with only a keyboard cannot leave the screen (Space is the
test game's own jump key, so the same holds for any game that binds the key that presses a button). At `main` both
work. Critic B's call 7 ("the error screen gets `playing` false by the same line") was read from the code, not run,
and is wrong for this way of failing. `keep-keys.test.ts` is right about the reader; the wiring is what is wrong.
EXPECTED: on the error screen, however it was reached, Tab walks Try again and Main menu, and Enter presses the
focused one, with any bindings.
FIX: one line in `navigate.ts`: `session.reader?.inPlay(playing && !failed)` (no new line; navigate stays 449 of
450). One journey: `?throw` with Tab and Enter bound in the controls file; after "Something went wrong" shows, Tab
reaches "Try again" and Enter on "Main menu" shows the menu; seen failing on 6ca3e4c first. Files: `navigate.ts`,
one journey file.

**I3. UNIT: the pull request body, `## Reaches`. TAG: Important. REQUIREMENT: `REVIEW.md` Order 2 (a changed
exported symbol's caller left out is Important).**
REASON: three changed exports have callers the body does not list.
EVIDENCE: Graphify (`graphify_callers`, index de83a0f) and a search at the head: `readInputs` (its keydown handler
changed, `inPlay` added) is called by `packages/2d/src/features/run/controls.ts` `readControls` and
`packages/shell/src/features/play/session.ts` `createSession`, and by the core tests `held-key`, `held-pad`,
`layouts`, `mouse`; `touchActions` (now skips `"touch": false`) is called by `touch-controls/state.ts`
`createTouchState`; `createSavingSign` (now takes the clock) is called by `start/start.ts` `begin`. None of these
callers is named under `## Reaches`. (A game run by 2d's own `run`, with no shell, never calls `inPlay`, so nothing
changes there; the body should say so.)
EXPECTED: each caller named, with the tests that ran for it.
FIX: the body only.

**I4. UNIT: `packages/shell/tests/build.test.ts`. TAG: Important. REQUIREMENT: the spec's edge case "A slow or
failed network": "The build test gains a line that fails when the shell's built files hold a picture or font file
that `main` does not".**
REASON: the line was not written. `build.test.ts` is not in the diff and holds no such check; `fonts.test.ts` guards
the font folder only.
EVIDENCE: `git diff --stat origin/main...6ca3e4c -- packages/shell/tests/build.test.ts` is empty; a search of
`build.test.ts` for font or picture finds nothing. The slice itself adds no picture or font file (the diff, above),
so nothing a player meets is wrong today; the check the spec asked for is what is missing.
EXPECTED: the test, seen failing with a picture file planted in the shell's built files.
FIX: one test in `build.test.ts` over the built files' endings, with a written list of the ones there today.

## Nits

- N1. The body's third named difference says only `Math.hypot`. The starter's stick path changed its sums too
  (`clampLength2D` then `scale2D`): for a stick pushed part way, 2,199 of 100,008 values land a last bit away
  (worst 3.6e-15, `check.ts`); arrow keys and diagonals are the same to the bit. A `Play` of a starter-made game
  recorded with a stick before this may end on another hash. Say so in the body beside the `Math.hypot` line.
- N2. `Marker.svelte`'s comments still say `holdPlace`; the function is `holdsPlace`.

## Pre-existing

- P1. When the game's own code fails in a tick, the error screen gives the keyboard no first focus (probe 2, not
  bound: focus is on the page until Tab or an arrow), because `playing` stays true after the loop's `failed()`
  (`navigate.ts` lines 133 and 398 to 402, unchanged by this diff). `fail()` sets it false. A queue row: set
  `playing = false` in `failed()`, with a journey.

## The three things no critic judged

1. **f1270cf, the two Hold chips.** The round 2 finding is fixed as found; the fix opens I1. FAIL until I1.
2. **The keydown change.** Tab in play: PASS (probe 3, `keep-keys.test.ts`, the journeys by keys). Tab on pause:
   PASS (probe 3; the journey's step at line 176). The error screen: FAIL (I2).
3. **The body's three intended differences.** The starter stops on the finger: PASS (`starter.test.ts`'s new case is
   in the 1431; `moveToward2D` never passes its target, criterion 3's 1,000 pairs). Bound keys in play: PASS in play
   and on pause, with I2. `Math.hypot` to `Math.sqrt`: PASS, named, no golden holds such a hash and the replay
   goldens pass in CI; N1 adds the starter's stick path.

## Review focus (the spec's list)

- The machine's stack is the caller's list: PASS (`state-machine.ts` keeps only the definitions and their parent
  chains; `flow.ts` owns its `stack`; critic A's save, load and replay play).
- No clock, `Math.random` or trig; one draw per dice helper: PASS (`random.ts`: each helper calls `random` once;
  the source guards and `dice.test.ts` are in the 1431).
- Criterion 19: PASS (no golden, picture or existing journey in the diff; the changed unit tests are named in the
  body with why; `playwright.config.ts` named).
- The old-versus-new flow test drives the real copy: PASS (compared above).
- The hint in the 212 px box, Spanish, Bigger text 2: PASS on touch (the sideways measures, 16 cases, pass here on
  `small-phone`) and for the bar by keys; FAIL for the Hold chip by keys with three things (I1).
- `## Reaches` names every reader of the starter template: PASS for the template (budgets script, `templateGame`,
  `built-game.ts` and their tests; `tests/clamps.test.ts` is named among the tests); I3 is about other callers.

## Edge cases

- Leaving mid-request: PASS. `action-hints.spec.ts` "leaving the page half way through a hold empties the ring and
  leaves the chest shut" ran here on `small-phone` and `computer`.
- A slow or failed network: PASS for the product (no new picture, font or fetch in the diff; the journeys that go
  offline are green in CI's browser pieces); the check the spec asked for is missing (I4).
- The smallest phone: PASS. The measures at 360 by 640 and in the 212 px box (640 by 360), 32 cases, ran here on
  `small-phone`; the count is left out upright at Bigger text 2, as the body's leftover says.
- WebKit: not run here (no WebKit in this container). CI run 49868642115 at 6ca3e4c: `tablet` and `phone-webkit`
  run inside "browser 1 of 10" to "browser 10 of 10" and "browser-all", all green.

## CI at 6ca3e4c

Run 49868642115: gate, browser-all, browser 1 of 10 to browser 10 of 10, test, lint, build, typecheck, budgets,
commit-authors, plan, private-names, rules: all success. Run 49868642107: preview, success ("Built from 6ca3e4c").
Run 49868666597: commit-authors and private-names, success. Run 49868642388: commit-authors and private-names,
cancelled (the same two jobs, which finished green in 49868666597; a cancelled job has no failure to read).
Nothing failed.
