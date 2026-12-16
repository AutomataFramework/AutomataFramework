42d7476 PASS

- Current task: the lane 2 review of pull request #243 (step 10c design round I1: a pop-up in play waits rather
  than cover a HUD chip, Pause or a control). Done.
- Last commit: this file only, on Framework branch `claude/project-thread-sjuj54`.
- Next step: the builder cherry-picks this file; after the merge and the npm `preview` publish, the Examples pin
  bump, then the design round's one last look.
- Open decisions: none.

# Pull request #243: a pop-up in play waits for the HUD (10c design round I1), implementation review

Written 2026-12-16 17:27 UTC. Reviewer: Fable 5.2, medium. Lane 2 (`packages/shell/`).

Read from `main` 368d61b: `REVIEW.md`, `docs/superpowers/features.md`. Judged against the brief
(`/mnt/project-files/step-10c-slice-end/fix-brief.md`), the design round's I1 (855d524 on
`claude/project-thread-htwfaw`) and the body's acceptance criteria.

## Commits seen

- ede610e: the fix (`Popups.svelte`) and four journey cases "10c-d I1" (`small-screens.spec.ts`).
- 0c3ecc1: removes the live-state file. Its CI run went red in one piece (see "CI").
- 42d7476, the head judged: `debug-window.spec.ts` case 21 reads the folded window with `expect.poll`, plus its
  flaky record. No product code.
- All three: author and committer McThayDT, a `Checked:` line each, no attribution lines.

## The diff

- `Popups.svelte`: `waits = !card && (noRoom || meetsAny(box, stage.querySelectorAll(kept)))`, with
  `kept = '.touch .pad, .hud .chip'`. Before, the meet check ran only for the side column and only against the
  chips. Pause is `.chip.pausebtn` (`Hud.svelte` line 69), so it is in `kept`. `place.ts` and `parts.ts` are
  untouched. One line of logic, one named selector: simple, nothing repeated, nothing built ahead.
- Where it runs: whenever no screen card is up, so play, the replay (its HUD chips) and the layout editor (a panel
  screen). Menus, Settings and pause have a card and behave as before. The body says so.
- Budgets: the `budgets` job is green.

## Acceptance criteria

1. Waits whatever the place, Pause measured: PASS. On the pull request's preview, 128 runs (8 sizes: 360x640,
   640x360, the 212 px box, 780x360 and 360x780 with a notch's insets, 810x1080, 1080x810, 1280x720; English and
   Spanish; Normal and Bigger text 2 with the letters; 1, 2, 4 and 6 buttons), the pop-up held up, read at 0.5 s and
   3.5 s of play: in 109 it shows and meets no chip, Pause or control; in 19 it is hidden. The same 128 runs on
   main's preview: 12 show the pop-up over a chip or Pause (among them 360x640 English Bigger 2 six buttons, 640x360
   Spanish Bigger 2 four and six buttons, the box with one button in both languages at Bigger 2, both notch sizes).
   All 12 now wait.
2. Three cases that fail first: PASS, run by me. With main's `Popups.svelte` in the tree, the three "waits" cases
   fail on the small phone, naming "Estrellas, Tiempo, Pausa", "Stars, Time, Pause" and "Estrellas, Tiempo"; the
   guard case passes. At the head all four pass. Each case reads the pop-up against every `.hud .chip` and
   `.touch .pad` and asserts Pause is among them.
3. A pop-up that fits is not made to wait: PASS. No run that showed a clean pop-up on main is hidden on the pull
   request (the 7 other hidden runs already waited on main). The guard case (640x360 English, one button) passes.
4. Lint, typecheck, unit tests, journeys: PASS (see "CI"). Small phone here at 0c3ecc1 (same product code):
   `small-screens`, `fill-the-screen`, `touch-forgiving`, `page`, `no-hud`, `touch-editor`, `replay`: 158 passed,
   22 skipped.
5. Body: attribution lines first, the preview link line, `## Reaches`, "A changed test", last line
   "Requested by **McThayDT**". The live-state file is gone. The pin bump is after the merge, as the brief says.

The wait ends as it should: in all 19 hidden runs the pop-up shows whole on the pause screen.

## Reaches

Graphify (Framework graph at de83a0f, older than step 10c; the checkout was read too): `Popups.svelte` is imported
only by `features/root/Shell.svelte`. No exported symbol changed. The journeys listed ran in CI on all three
profiles. Feature map: every journey the change touches keeps its test (lines 273, 274, 281 to 283, 297, 298, 362).

## The changed test

`debug-window.spec.ts` case 21, named in the body with why. The cause holds: `debug.ts` `frame()` clears the noted
buttons only at the window's next animation frame, and the failed log shows "Hold still" still noted
(`debug-window.spec.ts:132`, run 49852131665 piece 2, computer). `expect.poll` still fails a window that keeps a
button after folding. Recorded in `docs/superpowers/flaky/2026-12-16-debug-window-folded-buttons-read-early.md`,
closed; not retried. It blocked the merge, so fixing it here is within "Keep to the request".

## Edge cases

- Leaving mid-way (the player leaves play while a pop-up waits): 19 preview runs, the held pop-up shows whole on
  pause. PASS.
- Slow or failed network: the change asks for nothing over the network; CI's slow-network case
  (`debug-window.spec.ts:278`) ran green at 42d7476 on the computer (piece 2) and the small phone (piece 6). PASS.
- The smallest phone: the four cases on the small-phone profile here and in CI piece 4; 360x640 and the 212 px box
  on the preview. PASS.
- WebKit: no WebKit in this container. CI's `[tablet]` profile (iPad, WebKit) ran the four cases green in piece 5 of
  run 49854545836. PASS.

Not done: real devices, a gamepad, a real notch (insets set by hand). Assumed to pass, not tested.

## CI at 42d7476 (run 49854545836, and its side runs)

All ended, all green: plan, rules, private-names (3), commit-authors (3), lint, typecheck, test, build, budgets,
preview, browser 1 to 10 of 10, browser-all, gate. The "10c-d I1" cases: small-phone piece 4, tablet piece 5,
computer piece 9, four passed in each. Case 21: computer piece 2 and small-phone piece 6, passed.

At 0c3ecc1 (run 49852131665) piece 2 failed on case 21 alone (136 passed, 1 failed); read, and fixed by 42d7476.

## Findings

No Important finding.

- UNIT: `docs/superpowers/features.md`. TAG: Nit. REQUIREMENT: the feature map lists a journey with its test.
  REASON: the four "10c-d I1" cases have no line; the map's pop-up lines name only the 212 px box. EVIDENCE: the
  diff touches no map line. EXPECTED: one line per case. FIX: add them when the map is next touched; that file only.
- UNIT: `small-screens.spec.ts`, "10c-d I1". TAG: Nit. REQUIREMENT: the hardest check to fool (`build`). REASON:
  the three "waits" cases stop at "hidden"; none goes on to pause to see the pop-up come back from a place above
  or between the controls (touch-forgiving 15 does it for the side column). EVIDENCE: lines 911 to 913. EXPECTED:
  one case pauses and reads the pop-up whole. FIX: when the file is next touched; that file only. I saw it work in
  19 preview runs.
- UNIT: `Popups.svelte`. TAG: Nit. REASON: with no pop-up up, the empty box is still measured against `kept`, so
  `parts.hold(true)` can be called with nothing to hold. Harmless: the first frame a pop-up is drawn sets it right.
  FIX: none asked; `box.childElementCount &&` in `waits` if the file is next touched.

Evidence: `/mnt/project-files/step-10c-slice-end/i1-review/` (`pr-preview/` shots and logs, `main-preview/` logs,
`scripts/`). The preview's product code is ede610e's; later commits change no product code.
