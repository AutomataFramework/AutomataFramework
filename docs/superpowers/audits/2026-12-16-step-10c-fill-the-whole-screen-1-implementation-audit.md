d13ea3e PASS

- Task: the one review of S10c-1, Framework pull request #239 (step 10c, Fill the whole screen), round 2 of 2: done.
- Last commit judged: d13ea3e (branch claude/project-thread-6d4ods). Round 1 judged 93f0a84.
- Next: none for this reviewer. The builder cherry-picks this file and merges on its lane's rules.
- Open decisions: none. N1 (a button over a top-middle HUD chip) goes to a queue row, as the lead says.

## Recheck at d13ea3e

Round 1's line was: `93f0a84 FAIL: 3 important`. Read: only the fix diff, 93f0a84..d13ea3e (fcd711f is this audit
cherry-picked, a80a6a5 the feature map, 3675152 the pop-up, d13ea3e a merge of the branch into itself), and the body.

- I1, fixed (3675152). `Popups.svelte`: in play a column pop-up now waits when it is taller than the box or when its
  box meets any `.hud .chip` (the pause button is one). The probe run again at d13ea3e, eight looks: the pop-up is
  shown in play at `en-text0` only, clear of every chip and control (top 132, left 117), and is held, hidden, at the
  other seven; no look has a pop-up over a chip, a control or Pause; on pause it is visible at all eight. The two new
  cases ("15, six buttons at Normal text in the 212 px box, en with the dyslexia letters..." and "..., es...") pass
  on `small-phone` and `computer`; the builder reports both failed first on the "Stars 0" and "Estrellas 0" chips,
  which is what round 1 measured. Note: at `es-text0` the pop-up now waits over a 0.3 px touch; a nit, not a fault.
- I2, fixed (a80a6a5, and two rows in 3675152). `features.md` has a row for each of the eight cases and the two
  new ones; each title matches its test's title in the journey files.
- I3, fixed (the body, read through `gh api .../pulls/239` at d13ea3e). Reaches names `scripts/check-line-budgets.ts`,
  `packages/tools/tests/lib/tools.ts` `templateGame()` and `built-game.ts` with the tests that use them, and
  `fresh-agent/slice0.txt`, each with what ran. A "Safari's engine" section names the `tablet` jobs at c9f282e and
  says the final head's are added once in. "Changed checks" names `touch-drop`. The body's last line is "Requested by
  **McThayDT**".
- Ran here at d13ea3e, local Chromium, `small-phone` and `computer`: the probe, touch-forgiving, small-screens and
  fill-the-screen: 209 passed, 6 skipped, 0 failed (8.7 min).
- CI at d13ea3e, every job ended, all success: lint, typecheck, test, build, budgets, rules, plan, private-names,
  commit-authors, preview, browser 1 to 10 of 10, browser-all, gate. No job failed, so no log to read. WebKit
  (`tablet`) ran in those browser jobs.
- The nits of round 1 stand as written below, N1 for its queue row.

# Round 1 (93f0a84)

Verdict then: "93f0a84 FAIL: 3 important". Read and run at c9f282e first; 93f0a84 added one test-only commit
(touch-editor 12, 13 gets a 120 s round), read and run again.

# Step 10c, S10c-1: implementation review, round 1

Reviewer: Fable 5.2, medium. Read from `main`: `REVIEW.md`, the feature map. Read at the head: the spec's criteria 1
to 18, the pull request body (Reaches, Changed checks), the three critic audits, the whole diff `main...93f0a84`
(100 files). The mockup's approval is in the spec (D1). Graphify (index at de83a0f): callers of `needsTurning`,
`takePicture`, `popupsPlace`, `createTouchState`, `openStage2D`; the names newer than the index were found by search.

## What ran

- Unit tests (`bun test --isolate`, c9f282e): parts, touch-places, touch-drop, touch-controls, fit, safe-box,
  save-picture, page, settings, access, the architecture test, 2d renderer and stage, tools check, line budgets: 218
  pass, 0 fail (the one error is bun loading 2d's `stage.spec.ts`, a Playwright file).
- Journeys, local Chromium, `small-phone` and `computer`, c9f282e: touch-forgiving, touch-editor, presets,
  fill-the-screen, small-screens: 217 passed, 9 skipped, 0 failed (9.9 min). The skips are by profile (criterion 5
  runs on `computer`; the turn cases on `small-phone`).
- Journeys, same profiles, 93f0a84: touch-editor, things, debug-window, episode-files: 41 passed, 5 skipped, 0 failed.
- A throwaway probe, not committed (`/mnt/project-files/step-10c-review/zz-probe.spec.ts`, `log.json`, four
  pictures): the test game framed with the top bar and the controls strip, 640 by 360, game box 212 px, six buttons,
  the "no graphics card" pop-up, at en and es, Normal and Bigger text 2, usual and dyslexia letters (eight looks), in
  play and then on pause; every pad, chip, the pause button and the pop-up measured by the script that shot them.
- WebKit (`tablet`) cannot run here: CI ran it (below).

## CI

- At c9f282e (run 49780496408), every job ended: lint, typecheck, test, build, budgets, rules, plan, private-names,
  commit-authors, preview: success. Browser 1 to 8 and 10 of 10: success. Browser 9 of 10: failure, one test,
  `[small-phone] touch-editor.spec.ts:17` "12, 13: in play the buttons fade to 30%..." (log read: the round ran out,
  the lose screen's backdrop took the tap). `gate`: failure, from piece 9. `browser-all`: skipped.
- At 93f0a84 (read 2026-12-16 11:14 UTC): lint, typecheck, test, build, budgets, rules, plan, private-names,
  commit-authors, preview: success. Browser 1 to 10 of 10: still running. No PASS can be given before they end; the
  recheck reads them.

## Important

### I1. With the dyslexia letters at Normal text, the pop-up lies over a HUD chip in the 212 px box (criterion 17)

- UNIT: `packages/shell/src/features/parts/Popups.svelte` (the `noRoom` rule of e282907), `parts/place.ts`.
- REQUIREMENT: criterion 17 (the 212 px box, six buttons, Normal and Bigger text 2, the dyslexia letters, en and es),
  as the body states it ("nothing covers a button or the HUD") and as critic C's R2-I1 expected ("over no HUD chip or
  control"); the pop-ups' own rule ("over no title, control or button").
- REASON: the fix holds a pop-up only when the column is taller than the box. A column that fits the box but reaches
  up beside a top chip is still shown, over the chip.
- EVIDENCE: probe, look `en-text0-dyslexia`, in play: the pop-up is 116.8 to 235.2 across and 70.0 to 252.3 down; the
  "Stars 0" chip ends at 123.6 across and 101.3 down. They share 6.8 by 31.3 px. Picture
  `/mnt/project-files/step-10c-review/en-text0-dyslexia-play.png`. At `es-text0` (usual letters) the two share 7.0 by
  0.3 px. The other six looks are clean in play: at Bigger text 2 (all four) and at `es-text0-dyslexia` the pop-up is
  held, hidden, and shows on pause. Builder C's c.4 shots could not see this: the real example declares no dyslexia
  font face, so its four "dyslexia" shots are the usual letters again (same file sizes, 117,885 and 118,486 bytes).
- EXPECTED: at each of the eight looks the pop-up in play meets no HUD chip, no control and not the pause button, or
  it waits.
- FIX: test first: a case beside "15, six buttons at Bigger text 2..." at Normal text with `readableFont` on (the
  test game has the letters), failing on the overlap above. Then hold the column pop-up also when its box meets a
  `.hud .chip` or the pause button (or count the top chips in the room `popupsPlace` gives the column). Files:
  `parts/Popups.svelte`, `parts/place.ts`, `parts/place.test.ts`, `touch-forgiving.spec.ts`, `features.md`.

### I2. The feature map has no row for eight of the new journey cases (criterion 18)

- UNIT: `docs/superpowers/features.md`.
- REQUIREMENT: criterion 18, "`features.md` has a row for each new journey case".
- REASON: the twelve rows added are part b's (fill-the-screen cases 1 and 2, criterion 5, the three edge cases). Part
  c's cases have none.
- EVIDENCE: `git grep -n -E "10c case [345]|six buttons|a move button moves|waits through play|shown smaller"
  93f0a84 -- docs/superpowers/features.md` finds nothing. Missing: fill-the-screen "10c case 3", "10c case 4", "10c
  case 5"; touch-editor "16: a move button moves a control 8 px..."; touch-forgiving "15, six buttons: ..." and "15,
  six buttons at Bigger text 2..."; presets "six buttons with Help with buttons: ..." and "...shown smaller: a dragged
  Dash...".
- EXPECTED: one row each, the journey in a player's words, the file and the test's title.
- FIX: eight rows (nine with I1's new case) in `docs/superpowers/features.md`. No other file.

### I3. The body's Reaches leaves out the starter's readers, and the body names no WebKit run (`REVIEW.md`, the spec)

- UNIT: the pull request body.
- REQUIREMENT: `REVIEW.md` Lessons, first line (a changed template: Reaches lists every reader of the template);
  the spec's edge case "Safari's engine" and its Review focus ("the `tablet` (WebKit) runs of the three journeys are
  named in the pull request").
- REASON: `packages/create-automata/template/` changed (`index.html`, `src/game.ts`). Reaches says only "the starter
  template (`create-automata/template`)". The body says "the three browser profiles in CI" and names no run.
- EVIDENCE: the body at 93f0a84 has no line with `check-line-budgets.ts`, `tools.ts`, `templateGame`, `fresh-agent`,
  `tablet` runs or `WebKit` (read through `gh api .../pulls/239`).
- EXPECTED: Reaches names `scripts/check-line-budgets.ts`, `packages/tools/tests/lib/tools.ts` (`templateGame`) and
  `fresh-agent/`, and says what ran for each; the body names the CI jobs that ran `fill-the-screen`,
  `touch-forgiving` and `touch-editor` on `tablet` at the final head.
- FIX: the body only (kept: its first two lines, the preview line, the last line). At c9f282e the tablet runs were:
  fill-the-screen in browser 1 and 10 of 10, touch-forgiving in 1 and 3, touch-editor in 1 and 4, all success.
  While there: "Changed checks" names `safe-box`, `touch-places` and `fit` as the new parts; `touch-drop` is new too.

## Nits (noted, not blocking)

- N1. A button over a HUD chip in the 212 px box. With six buttons the short table's second row puts Block at 338 to
  398 across and 92 to 152 down; the test game's top-middle "Time" chip ends at 366.5 across and 101.3 down (28 by 9
  px shared; at es, Bigger text 2, dyslexia letters the chip ends at 413.2 and 116.1: 60 by 24 px, half of "60" is
  under the button, picture `es-text2-dyslexia-play.png`). All eight looks. The real example has one chip, top left,
  and is clear, and criterion 12's rule does not count chips, so no criterion breaks. A queue row, and a look in
  S10c-2 (the `wide-world` HUD) and in the design round: a game with five or six buttons and a chip in the top middle.
- N2 (pre-existing rule, seen more now). A pop-up that waited shows on pause at the bottom of the box, as any pop-up
  does there. At Bigger text 2 it lies over the list under the title, and at es, Bigger text 2, dyslexia letters over
  Resume too (120 to 249 down, `es-text2-dyslexia-pause.png`) for its 5 seconds or until its × is pressed.
- N3. `SavingSign.svelte`: the new place under Pause (`right-[calc(0.7em+6px)] top-[calc(0.7em+56px)]`) adds no
  `--safe-top` or `--safe-right`, so with a notch it is not under the pause button. Read, not measured.
- N4. The wait journey checks the pop-up's top and bottom on pause, not its sides, and one look (en, usual letters).
- N5. `c4-round3/log.json` still lists "not whole" for the four Bigger text 2 looks: the script counts the held,
  hidden pop-up. A reader of the log sees four problems that are not there.
- N6. `architecture.test.ts`: the test's title lists the layers without `touch-drop`. `parts.ts`: step 8's comment
  now sits above `fit`, not `watch`.
- N7. A held pop-up is `visibility: hidden` inside the `aria-live` box; whether a screen reader hears it when it
  shows later was not checked here.
- N8. Critic C's N1 stands: every window `resize` lets go of a held control, not only a turn.

## The four CI-only test changes (read first, with their flaky notes)

- `things.spec.ts` C4: the frame watch also stops with four seconds of the six-second level left. The asserts are
  the same (no wrong frame, score 1, three changes or more, sets no more than changes, time lower at the second
  look). Holds. Local: pass on both profiles at 93f0a84.
- `debug-window.spec.ts` 22 Speed: ticks are now weighed against the frames that came (within 2), with `owed` over
  30 so the watch cannot be empty. A game at the usual speed would show a tenth of `owed` and fail. Holds. Local: pass.
- `touch-forgiving.spec.ts` 14 and `touch-editor.spec.ts` 12, 13 (93f0a84): each case's own game copy gets a 120 s
  round. Product unchanged, checks unchanged. Holds. Local: pass. The second corrects the first guess at its cause and
  says so in its flaky note.
- `episode-files.spec.ts`: Chromium's CPU is slowed 8 times before the reload, which makes the case harder, not
  easier; the change behind it (`preload/prepare.ts`, quiet time waits at most 500 ms) is named. Holds. Local: pass.
- None was retried to green. Each has its note in `docs/superpowers/flaky/`, closed.

## Criterion 17's open Important (critic C, R2-I1)

- The fix (e282907): `Popups.svelte` hides the pop-ups and calls `parts.hold(true)` when the column is taller than
  the box in play; `parts.hold` stops the 5 second timers and starts them whole when let go (`parts.test.ts`).
- Measured here: at Bigger text 2, all four looks, the pop-up is hidden in play and visible, whole in the box, on
  pause. The journey "15, six buttons at Bigger text 2..." passes on both profiles and waits 6 s to show the hold.
- Not closed at the neighbouring look: I1.

## Reaches

- Every changed exported symbol's callers are in the body's Reaches: `needsTurning` (`watchSideways`, `strip.ts`),
  `takePicture` (`session.ts`), `popupsPlace` (`Popups.svelte`), `createTouchState` and `openStage2D` (`start.ts`,
  2d `run.ts`); `touchBoxHeight`, `setResolution`, `touch-controls/layout.ts` and `nearest.ts` have no reader left
  (search at c9f282e; typecheck green). The starter's readers are missing: I3.

## Side effects on other screens

- small-screens (menu, Settings, pause, win, the 212 px box, six languages, Bigger text 2): 0 failed locally on both
  profiles. `page`, `top-bar`, `replay`, `save-replay`, `saves`, `settings`, `access`, `palettes`, `old-save`: green
  in CI at c9f282e on all three profiles; their changed steps are each named in the body with why.
- Old kept layouts (shares) are dropped whole by `isPlace` (`settings.test.ts`).

## Edge cases

- Leaving mid-request (a turn or a pull of the window): fill-the-screen "a phone turned while the files still
  load...", "no setting is written by a turn or a pull of the window", "a stick held while the phone turns..." and
  touch-editor 16 (a turn with the editor open): local Chromium `small-phone`, c9f282e: PASS.
- A slow or failed network: the files held 2 s in the turn case above; episode-files "a read that takes 2 s", "a read
  that fails", with the CPU slowed 8 times in "the menu reads level-2.json": local, 93f0a84: PASS. `page.spec.ts`
  (the plain problem page): CI at c9f282e: PASS.
- The smallest phone: 360 by 640, 640 by 360 and the 212 px box with six buttons: the local journeys PASS; the
  probe's eight looks: FAIL at one look (I1).
- WebKit: CI run 49780496408 at c9f282e, `tablet`: fill-the-screen (browser 1 and 10 of 10), touch-forgiving (1 and
  3), touch-editor (1 and 4): PASS. At 93f0a84 the browser jobs were still running when this was written.

## Holds (criterion by criterion, at 93f0a84)

1 to 4 (critic A, the unit tests and case 2 here): hold. 5: holds (the three hashes, `computer`, 27.8 s). 6 and 7:
hold (cases 1 and 2, both profiles). 8 and 9: hold (CI). 10 to 16: hold (unit rules, cases 3 to 5, presets, the
editor). 17: holds at seven of eight looks; I1. 18: lint, typecheck, unit tests, budgets green; the feature map: I2.
