# Reset icon and palette colours: implementation audit 2

- Current task: review of #145 (lane 2, `packages/shell/`), round 2: recheck of the fix diff `4f4c8f9..f3121e8` only.
- Last commit judged: `f3121e8` (f3121e8cbf8018446e23911d8bd071d284c7b85f). Written 2026-12-08 14:09 UTC.
- Next step: the builder fixes I4; this reviewer rechecks only that fix.
- Open decisions: none for the owner.

**f3121e8 FAIL: 1 important**

Reviewer: Fable 5.2, medium, the same reviewer as round 1. Round 1 is
`2026-12-08-reset-icon-palette-1-implementation-audit.md` (4f4c8f9 FAIL: 3 important).

## Round 1 findings

| # | Finding | Result at f3121e8 | Evidence |
| --- | --- | --- | --- |
| I1 | The reset icon dropped to a line of its own when a row was full | Fixed, but the fix brought I4 | Measured in Chromium at 360x640, 810x1080 and 1280x720, English and Spanish, text 0, 1 and 2, Jump with two caps and with three (36 runs): every icon is 44 by 44, on its name's line, 18.7 to 31.5 px from the row's right edge and the same on every row of a screen. The new `remap-extras.spec.ts` test "3: each row's reset icon sits at the row's right end" asserts it for en 0, es 0, es 2 |
| I2 | No check that the running shell sets `playerColours`; criterion 5 ticked but not built | Fixed | `tests/fixtures/test-game/src/game.ts` draws its players in `playerColours.get()`; `palettes.spec.ts` test 19 reads player 1's drawn pixel under palettes 0 and 3 and after a reload. Criterion 5 is unticked in the body and named as the next Examples pull request |
| I3 | `owner-rules.md` lacked the owner's lines of 2026-12-08 | Fixed | Four lines (13:09, 13:10, 13:12, 13:16), naming spec lines 72, 355 and 209 to 210 |

## Findings

### I4. On the small phone in Spanish, "Añadir una tecla" is drawn over the action's name

- UNIT: `packages/shell/src/features/controls-screen/ControlRows.svelte` (the new `.end` and `.caps` spans), with
  `ui.key` in `packages/shell/src/theme/classes.ts`.
- TAG: Important.
- REQUIREMENT: `REVIEW.md`, no two controls or words overlap at any size, at any text size, in English and Spanish.
- REASON: the fix keeps the name and the caps on one line and lets the caps group shrink, but a cap does not shrink
  (`ui.key` is `flex-none` with a least width), so a wide cap spills out of its group to the left, over the name. At
  4f4c8f9 the same row put the name on a line of its own and nothing touched.
- EVIDENCE: Chromium, 360x640, Spanish, Controls after one key press, the Jump row as it first opens ("Espacio",
  "Añadir una tecla"), measured with `getBoundingClientRect` on `.lbl` and each `.key`:
  - text 1: the "Añadir una tecla" cap covers "Saltar" by 2.6 by 9.8 px.
  - text 2: it covers "Saltar" by 44.3 by 11.0 px; the screenshot shows the cap drawn over the bottom of the word.
  - No overlap at text 0, in English, at 810x1080 or 1280x720, or once Jump holds three caps.
  The builder's new placement test does not measure names against caps, and its Spanish text 2 case fills Jump to three
  caps first, so it never sees this state.
- EXPECTED: at every size, text size and language, no name, cap or reset icon in a row covers another, and the icon
  stays at the right end on the name's line (I1 stays fixed).
- FIX (bounded): in `ControlRows.svelte` and, if needed, `ui.key` only, let the name keep its own width (for example
  the caps group wraps beneath it, or the name does not shrink below its words) while the icon stays where it is. Add
  to the placement test: no `.lbl`, `.key` or `.reset` rectangle in a row overlaps another, run on the small phone in
  Spanish at text 1 and text 2 with Jump in its first two-cap state as well as full. It must fail at f3121e8.
  Controls is at 684 of 700 lines.

### Nits (do not block)

- N5. The shell's test game now draws its players on Normal in the Soft look's blue (`#2f5bff`) and orange on the
  dark field, where they were white. Round 1 asked that Normal keep today's colour. Blue on that field is about 2.8 to
  1 by my estimate (not measured by a program). It is a test fixture and no golden pins it, and the body says so.
- Round 1 nits N1 to N4 and the old P1 (key caps black on black at contrast 2) are unchanged; P1 is not this pull
  request's.

## Edge cases

- Leave partway: nothing new is sent or saved by the fix diff; read from the diff. PASS.
- Slow network: no new request in the fix diff; read from the diff. PASS.
- Smallest phone: 360x640 Chromium, 12 runs (en/es, text 0 to 2, Jump with two and three caps). Icon placement PASS;
  name and cap overlap in Spanish at text 1 and 2: **FAIL (I4)**.
- Safari: no WebKit in this container. The `tablet` profile (WebKit) runs in CI; its pieces had not all ended when
  this was written, so not judged here. Assumed, not tested.

## Other checks

- Budgets, `bun --cwd <worktree> scripts/check-line-budgets.ts` at f3121e8: look 546 of 550, input 540 of 600, pieces
  1194 of 1200, controls 684 of 700, screens 815 of 850, start 850 of 850. PASS.
- Commits `9f99724` (audit 1 cherry-pick) and `f3121e8`: McThayDT as author and committer; f3121e8 has a `Checked:`
  line. Body ends "Requested by **McThayDT**"; the preview link line is there.
- Names, 2D/3D suffixes, patterns: nothing new to fault in the fix diff.

## CI at f3121e8 (read 14:08 UTC)

A FAIL does not wait for CI; the list is as it stood.

| Run | Job | Result |
| --- | --- | --- |
| 48077444810 | plan, private-names, commit-authors, rules, budgets, lint, typecheck, build, test | success |
| 48077444810 | browser 1 of 6, browser 3 of 6, browser 6 of 6 | success |
| 48077444810 | browser 2 of 6, browser 4 of 6, browser 5 of 6 | still running |
| 48077449965 | commit-authors, private-names | success |
| 48077444733 | preview | success |
| 48077444568 | commit-authors, private-names | cancelled (an earlier run for the same head, replaced by 48077449965) |

Checked here: my own measuring spec in a throwaway worktree at f3121e8 (36 runs, 34 pass, 2 fail on I4; not
committed), the budgets script, the pull request body and the check runs through `gh api`.
