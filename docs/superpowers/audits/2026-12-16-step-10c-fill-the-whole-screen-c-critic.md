017e26e FAIL: 1 important

- Task: Gauntlet critic C, step 10c part c (touch controls, criteria 10-17), Framework PR #239. Round 2 of 2: done.
- Last commit judged: 017e26e (branch claude/project-thread-6d4ods). Round 1 judged d03cbb4 ("d03cbb4 FAIL: 2 important").
- Next: none for this critic (2 rounds used). R2-I1 is the lead's: fix it and have it checked, or make it a queue row.
- Open decisions: R2-I1 is a criterion 17 miss; the lead decides fix now or queue row (gauntlet: leftovers become rows).

# Round 2 (017e26e)

## What ran (017e26e, this container)

- `bun test --isolate` on touch-places, touch-drop, touch-controls, parts, access, settings: 79 pass, 0 fail.
- Playwright small-phone + computer, touch-editor, touch-forgiving, presets, fill-the-screen: 49 passed, 9 skipped
  (3.7 min), the new "15, six buttons ... pop-up" and "shown smaller: a dragged Dash is drawn under the finger" cases
  included. WebKit `tablet` not run here.
- An uncommitted sweep of `dropped` (every control, every 8 px finger point, five boxes, preset on and off).
- The c.4 shots and `log.json` in `/mnt/project-files/step-10c-build/c4-round2/` (a real example, 640 by 360 page,
  212 px box, six buttons, en/es, text 0 and 2, usual and dyslexia letters), read and looked at.

## Round 1 findings

- I1 (editor drag drift): fixed (d8a39a7, `touch-drop/dropped.ts`). Sweep, drops into free room (the control 8 px
  clear of the others as shown before): 640x212 preset off 0 of 4225 more than half a grid step from the finger,
  360x640 and 640x360 with the preset 0 of 3412 and 0 of 3065; 640x212 with the preset 5 of 1060, 760x240 with the
  preset 9 of 4535 (worst 107 px, at x 312, next to the middle line where the side changes). A move button now steps
  from the drawn middle; the presets journey shows Dash under the finger and Right moving it 8 px. Leftovers are
  nits (R2-N1).
- I2 (pop-up over two of six buttons in the 212 px box): fixed at Normal text (d62003c, `popupsPlace` counts every
  control and falls back to a column in the widest free strip). The new touch-forgiving case measures 640x360,
  360x640 and the 212 px box with six buttons and a pop-up: green. At Bigger text 2 it is not: R2-I1.

## Important

### R2-I1. At Bigger text 2 the pop-up in the 212 px box is cut at the top and covers the HUD chip (criterion 17)

- What: criterion 17 asks that in a real example's 212 px box with six buttons, at Normal and Bigger text 2, a pop-up
  is whole inside the box that clips it and no word is cut. At Bigger text 2 the column pop-up is taller than the box.
- Evidence: `c4-round2/log.json`, all four text 2 looks (en, es, usual and dyslexia letters): `not whole: .automata-shell
  .popup "This device has no graphics card the gam"` (es: "Este aparato no tiene una tarjeta gráfic"). Picture
  `/mnt/project-files/step-10c-build/critic-c/round2-212-text2-popup-cut.png`: the close button is cut under the top
  bar and the column lies over the "Colour changes" chip. All four text 0 looks: no problems. Builder C reports the
  same miss.
- Expected: at Bigger text 2 in the 212 px box the pop-up is whole, its close button reachable, over no HUD chip or
  control.
- Bounded fix: in `popupsPlace`, take the column only when it fits (`high` within the box less 2 gaps) and else keep
  the wide pop-up above the lowest row with its words at the small size the `side` look already uses, or let a pop-up
  too tall for the box wait until the player pauses; test first, the c.4 shoot at text 2 as a journey (it fails now).
  `place.ts` is part b's file: the lead routes it.

## Minor (notes)

- R2-N1. `dropped` misses by more than half a grid step at 14 of ~16,000 free-room drops, all in the preset's shown-
  smaller boxes next to the middle line (scaling `across` flips which side the place is measured from). A drop onto
  another control also shrinks the whole layout so the dragged control jumps (spec behaviour of `shown`, not a defect).
- R2-N2. In the real example at Normal text every button shows one letter, two of them the same ("C" and "C" in
  Spanish; "S" and "S" at text 2 in English). Criterion 15 allows this; the design round should look at whether a
  player can tell those buttons apart.
- R2-N3. The column pop-up at text 0 has a tall empty gap between the close button and its words (picture
  `c4-es-text0-dyslexia.png`). For the design round.
- N1 from round 1 (let go on every window resize) still stands as a note.

## Holds at 017e26e

10, 11, 13, 14, 15 as in round 1. 12: holds (unit rules and the six-button pop-up journey). 16: holds (drag and move
buttons measured on what is drawn). 17: holds at text 0 in all four looks; fails at text 2 (R2-I1).

# Round 1 (d03cbb4)

Verdict then: "d03cbb4 FAIL: 2 important".

# Step 10c, part c (touch controls): critic C, round 1

Critic: Opus 5.5, medium. Read: CLAUDE.md, the spec (criteria 10-17, 12's three rules), the briefs, the touch diff
6fe6b5d..d03cbb4. Graphify (Framework, index at de83a0f): `popupsPlace` has one caller (`Popups.svelte` `placed`) and
one test (`parts/place.test.ts`); the files of part c are newer than the index and were read directly.

## What ran (d03cbb4, this container)

- `bun test --isolate` on touch-places, touch-controls, access, settings, fit: 66 pass, 0 fail.
- `AUTOMATA_CHROMIUM=/opt/pw-browsers/chromium npx playwright test --project=small-phone --project=computer
  touch-editor touch-forgiving presets fill-the-screen`: 43 passed, 9 skipped (3.0 min). WebKit `tablet` not run
  here (CI only).
- `bun scripts/check-line-budgets.ts`: all within budget; `touch-places` 194 of 200, `touch` 444 of 460.
- Two throwaway probes, not committed: a bun test over `places.ts` (I1) and a journey with six buttons in the 212 px
  box and the "may run slowly" pop-up kept (I2).

## Important

### I1. In the editor, a dragged control is drawn away from the finger when the layout is shown smaller (criterion 16)

- What: `drawn` (state.ts) passes the kept layout through `shown`, which may draw it `grown` by -1 or -2 levels, so
  every `across` and `up` is multiplied by less than 1. `move` (a drag) and `nudge` (a move button) write the finger's
  point, or the kept box's middle plus 8 px, straight into the kept place. When `shown` holds the layout smaller, the
  control is then drawn at `across * by`, not under the finger, and a move button moves it `8 * by` px, not 8.
- Evidence: six buttons, "Help with buttons" on (`grown` +2), 640 by 212 box (the example's frame). The kept layout
  is shown a level smaller (`heldSmaller` in places.test.ts lists "6, 640 by 212, +2: 1.25"). Dragging each button to
  every 8 px point of the right half: worst case the Skill button (index 2) with the finger at 340, 112 is drawn with
  its middle at 437.3, 142.7: 107 px from the finger. Probe: `moved` on the kept place, then `shown`, then `drawnBox`,
  compared with `drawnBox` of the kept place.
- Expected: criterion 16, "the layout editor moves a control on an 8 px grid... the four move buttons move it 8 px",
  holds for what is drawn: the dragged control's drawn middle stays within half a grid step of the finger, and a move
  button moves the drawn control 8 px, in every box, also where `shown` holds the layout smaller.
- Bounded fix (state.ts and places.ts, ~6 lines, `touch-places` has 6 lines left): have `shown` also give the factor
  it drew at (or export a `shownBy`); in `move` and `nudge` divide the finger's `across`/`up` (as measured from the
  corner) by that factor before `moved` snaps it, and measure `nudge` from the drawn box, not the kept one. Test first:
  a unit case in places.test.ts (or a state test) with six buttons, the preset on, 640 by 212: after a drag to a
  point, the drawn middle is within 4 px of it; after a move button, the drawn middle moved 8 px. Then extend
  touch-editor case 16 to the 212 px box with the preset on.

### I2. The pop-up covers two of six buttons in the 212 px box, and the check criterion 12 asks for is not there

- What: criterion 12 asks that `touch-forgiving.spec.ts` case 15 "measures the first places on the real page with six
  buttons, in the 212 px box too, with a pop-up showing: the pop-up meets no control." Case 15 at d03cbb4 still runs
  three pads (`actions: [move, jump, run]`, `crowded` returns `['3 pads']`) and shows no pop-up. No other journey
  measures a pop-up against six buttons in the 212 px box (fill-the-screen case 1 checks the pop-up is inside the safe
  box, not that it misses the controls; small-screens checks the notice against the test game's own buttons).
- Evidence: probe journey, small-phone profile, 640 by 360 page with the top bar and controls strip (game box 640 by
  212, stage top 52), six buttons (`sixButtons`), slow-graphics pop-up kept. Measured: pop-up 99..541 across,
  94.7..149.1 down. Skill 429..489 by 92..152, Block 338..398 by 92..152: the pop-up covers both, the player cannot
  see or reliably press them while it shows. Picture: `/mnt/project-files/step-10c-build/critic-c/212-six-buttons-popup.png`.
- Why: `popupsPlace` (`parts/place.ts:16-23`) counts only controls whose bottom is below the stage's middle as "low".
  In the 212 px box the short table's second row (up 142) sits in the upper half, so it is ignored and the pop-up is
  lifted only above the first row, onto the second.
- Expected: with six buttons in the 212 px box (and at the other boxes of criterion 12), the pop-up meets no control,
  measured by case 15 as the criterion says.
- Bounded fix: test first, case 15 with `sixButtons`, the 212 px box and a pop-up kept (`noticeStays`,
  `noGraphicsCard`), failing on the overlap above. Then in `popupsPlace`, lift the pop-up above every control its span
  meets (all of `things` that overlap it across, not only the low ones), and where that leaves less than one line of
  room, use the existing narrow place beside the controls or the top middle under the HUD. A unit row in
  `parts/place.test.ts` for the 212 px box with two rows of buttons. `place.ts` is part b's file: the lead routes it.

## Minor (notes, not blocking)

- N1. `TouchControls.svelte` lets every held control go on any window `resize`, not only a turn. On a phone a resize
  without a turn (a browser bar showing or hiding, a frame resized by its page) would stop a held stick until the
  finger is lifted. Not measured here; consider letting go only when the safe box's shape (upright/sideways/short)
  changes.
- N2. Case 5 asserts the whole word only for "Jump" in English with the usual letters; "Saltar" and the dyslexia
  letters are allowed to fall to the letter. That is builder C's written call (word at 0.7 size); it is the owner's to
  reverse, so it stays in the calls list.
- N3. `places.test.ts` checks the first places against the box edges, but the "every size" test passes `edges = false`.
  Fine by the spec (a kept place is held at the edge), noted so no one reads it as an edge check.

## Holds (criterion by criterion, at d03cbb4)

- 10 From the corners: holds. `{ from, across, up, size }` in settings.ts; old shares dropped (settings.test.ts);
  case 3 gives the same px from the corners on 640x360, 780x360 with the notch and 1680x720.
- 11 First places: holds. One table in places.ts; sizes 1/0.75 from three buttons; the short box's stick at 0.75.
- 12 Never meet: the three rules and the unit test hold (every count, box and level; `heldSmaller` is one written
  list). Fails on the journey half: I2.
- 13 Six buttons: holds (`touchActions` slices six; the test game's six behind a fixture).
- 14 Upright above the thumbs: holds (`thumbRoom` pure with a unit case; fit.ts uses it upright; case 4 green).
- 15 Words: holds as built (`wordOrLetter`, `roomIn`; case 5 green; screen reader name is the whole word). See N2.
- 16 Editor: 8 px grid, side change, turn keeps the draft: hold where the layout is shown as kept. Fails where it is
  shown smaller: I1.
- 17 The tight box: not judged yet; waits for builder C's c.4 shots (round 2). I2 already shows one miss there.
