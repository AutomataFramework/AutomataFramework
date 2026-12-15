# Step 8 Record and replay: design round (slice-end row 8-d)

- Current task: design round for step 8 Record and replay, first look, written 2026-12-15 23:03 UTC (Fable 5.2, medium).
- Last commit: this file only, on `claude/project-thread-poqbdm`, cut from `f8dbce7`.
- Next step: a Framework builder fixes F1, an Examples builder fixes F2; then the one last look, by this thread.
- Open decisions: none of the reviewer's. One look for the owner under "For the owner".

**f8dbce7 FAIL: 2 important**

## What was judged

| Repo | Commit | Where it was looked at |
| --- | --- | --- |
| Framework | `f8dbce7` (main) | the test game on the Framework preview (the page names no commit; main's head taken) |
| Examples | `6036a69` (#84's merge) | `record-and-replay` on the Examples preview |
| Examples | S8-2 reviewer's pictures | `settings-for-everyone`'s folded Controls, `step-8-s8-2-review/live/controls-*` (7) |
| Site | `3d0e9ec` (#176's merge) | the home page's "Record and replay" row and `/examples/record-and-replay.png` |

Bar: the approved mockup https://claude.ai/artifact/PgJPmYXJ5LUUBFUuRpTeES (boards 1 to 6 and 4b), the spec
`docs/superpowers/specs/2026-12-09-step-8-record-and-replay-design.md`, `REVIEW.md` (a word cut is Important), the
drunk-grandma test, and the owner's rules (no blank space in cards, no needless captions).

Shot with Playwright's Chromium (no WebKit in the container: WebKit is assumed to pass, not tested). Sizes: small
phone 360x640, the 640x212 box (the test game at 640x212, the example at 640x360 where its shell is that box), tablet
810x1080, computer 1280x720. English at Normal text everywhere; Spanish at Bigger text 2 on the phone and the box.
About 330 pictures, every one looked at, plus measure logs:
`/mnt/project-files/step-8-slice-end/design-round/` (`game-*`, `ex-*`, `site-*`, `log-*.json`, and the scripts
`shoot.cjs`, `site.cjs`, `measure.cjs`). Not shot: dyslexia letters, the other four languages, a real pad.

Screens covered: the win card with "Watch the replay"; the replay bar 0.5 s and 3.5 s apart, paused, Slow picked,
ended; Save picture (0.5 s and 3.5 s) and Save video (saving, saved); Accessibility all closed, each of its four
drop-downs open, and on return; Controls closed and open; the debug window folded on the menu and in play (0.5 s and
3.5 s) and open; the Site's row and share picture.

## What is right

- The replay bar never covers the picture, at any size (computer: picture 57,0 1166x656, bar 320,664 640x48; phone:
  picture 0,159 360x203, bar 8,370 344x104 on two rows as board 4 draws; box: picture 181,0 277x156, bar 8,160 624x48 on
  one row; tablet: bar 85,744 640x48). Every bar control is 44 px or more; the line is 120 px or more (135 in the box in
  Spanish at Bigger 2); three 10 px dots; nothing in the bar is cut. The replay moves between the two shots (tick about
  31, then about 213).
- The win card is the shell's "You did it!" with "Watch the replay" as the main button in the example, as board 3.
- Save picture and Save video sit beside the cross as board 4b's way A. The saving bar reads "Saving the video
  0:02 / 0:05 Stop" and puts the line, speeds and buttons away. A PNG and an MP4 arrive. Close returns to the win card.
- Accessibility folds into Quick help, Seeing, Hearing and speech and Playing: all closed on a first visit, one open at
  a time, the arrow flips, the last one open on return. Controls folds into "Ready-made layouts" and "Your keys" with
  "Tap instead of hold" and "Move the on-screen buttons" as plain rows, as board 6.
- The debug window starts as a slim bar (140x26 with a mouse, 140x44 on touch), clear of the chips, the pause button and
  the pads in play; open it is 420x420 with the Speed line.
- The Site: one "Record and replay" link (161x44 on the phone, 207x44 wider, whole), the frame loads the example, no
  sideways scroll. The share picture is the example in play at 1200x630 with its name, whole and sharp.
- No console error in any run.

## Important

### F1 (Framework): the "saved" sign does not wrap; it runs off a small phone and covers the save buttons

- What is wrong: `.film-saved` is one unwrapped line, centred, with no limit on its width
  (the rule at `packages/shell/src/features/screens/styles/replay.css` line 178; computed `white-space: nowrap`,
  `max-width: none`).
- Evidence, measured on the test game at `f8dbce7` (`measure.cjs`; left and right edge of the sign in px):

  | Screen | Words | Normal | Bigger 1 | Bigger 2 |
  | --- | --- | --- | --- | --- |
  | Phone, 360 wide | "Picture saved to this device" | 38 to 322 | 17 to 343 | -4 to 364 |
  | Phone, 360 wide | "Imagen guardada en este dispositivo" | -2 to 362 | -29 to 389 | -57 to 417 |
  | Box, 640 wide (buttons start at 467, 463, 458) | English | 178 to 462 | 157 to 483 | 136 to 504 |
  | Box, 640 wide | Spanish | 138 to 502 | 111 to 529 | 83 to 557 |

  On the phone in Spanish the sign is wider than the screen at every text size; at Bigger 2 it reads
  "magen guardada en este disposit" with the tick gone (`game-phone-es-bigger2-10`, `-13`, `-14`,
  `ex-phone-es-bigger2-09`, `-12`, `-13`). In the box it lies over "Save the video" in Spanish at every size and in
  English from Bigger 1, and over "Save a picture" in Spanish from Bigger 1 (`game-box-es-bigger2-09`,
  `ex-sideways-es-bigger2-08`). On the box, the tablet and the computer it also lies over the game's middle chip
  ("Time 6" at 278 to 362) for its two seconds.
- Expected: board 4b: the whole sentence, with its tick, inside the screen, clear of the two save buttons and the
  cross, in every shipped language at Bigger 2. `REVIEW.md`: a word cut is Important.
- Bounded fix: in `replay.css`, give `.film-saved` a `max-width` of the stage less its side padding and let it wrap
  (`white-space: normal`, centred words); where the stage is under 600 px, or the sign would reach the buttons, keep
  it on its own row under the buttons (the rule at line 199 already does this for narrow stages). Add a case to
  `packages/shell/tests/journeys/save-replay.spec.ts`: at 360x640 and 640x212, Spanish, Bigger 2, the sign's box is
  inside the shell and does not meet `.film-buttons`. Checked by that case and by the last look.

### F2 (Examples): the flag is a red block, and the square wins in the empty space under it

- What is wrong: the menu's one sentence says "Steer through the three gates to the flag", and nothing on screen looks
  like a flag. `examples/core/record-and-replay/main.ts` line 19 draws a 28x20 red block; line 11 makes the winning
  area 28x64, so the lower 44 px that win the round are empty picture.
- Evidence: `ex-computer-en-06-replay-3.5s` (the block at the right, 42x30 on screen), `ex-*-replay-ended` and
  `ex-*-end-card` (the square sits under the block at the win); about 12x8 px in the 212 px box. The approved mockup
  draws a white pole with an orange pennant on every board; #84's body gives no reason for the difference and lists
  this as N1.
- Expected: the visual-check rule: a built screen that differs from its sketch is a defect unless the pull request
  names the reason. And the drunk-grandma test: the one thing the player is told to reach is plainly a flag, and the
  place that wins is the thing they can see.
- Bounded fix: in `main.ts`, draw the pole (one more `shape2D` rect, about 4x64, at the flag's left edge, light
  colour) so the drawn flag fills the 28x64 winning area; no change to the win check. Reshoot the Site's share picture
  only if the Site's own rules ask for it. Checked by the last look.

## Nits (queue rows, not blockers)

- N1 (Framework): on return to Accessibility the open drop-down is not scrolled into view. Computer test game:
  "Game speed" is half under the fade above Back. The 212 px box and the phone at Bigger 2: the open "Playing" is
  wholly out of view and the list shows its top (`*-access-on-return`). Fix: scroll the open heading into view on
  return (`packages/shell/src/features/fold/`).
- N2 (Framework): in the 212 px box about two rows show between the title and the pinned Back (one and a half at
  Bigger 2), so an open drop-down always needs a scroll. Usable; the spec allows the scroll.
- N3 (Framework): on the phone in Spanish at Bigger 2 the wide chip comes close to "Save the video" (starts at 178):
  "Estrellas 0" ends at 161 in the test game (measured, no overlap); the example's longer "Puertas 0 / 3" looks to
  touch the button in `ex-phone-es-bigger2-05` (by eye, not measured). A long label has nowhere to go.
- N4 (Framework, developers only): the folded debug bar on the menu in the 640x212 box lies over the left edge of the
  menu card. It can be dragged away.
- N5 (Examples): the gates are solid bars; the mockup draws hollow hoops. They read as gates once one dims, so this
  is a look, not a defect. Fold into F2's fix or leave.
- N6 (Examples): in Spanish the top bar still says "Record and replay" while the card says "Grabar y repetir".
- N7 (Examples, the folded Controls note): judged a nit. The fold itself is right at every size (closed: three or
  four whole rows, no blank space). Inside it: on touch "Ready-made layouts" lists Walk, Jump and Run with nothing
  beside them under "The keys the game came with" (`controls-phone-open-0`): a touch player is shown keys they do not
  have. "ShiftLeft" is a code name, not a key's name ("Left Shift"). With "Ready-made layouts" open on the computer the
  "In use" button is half under the fade. All three were there before the fold; rows for step 4's leftovers.
- N8 (Site, the share picture note): judged a nit, good as it is. It shows the round in play, not the replay bar that
  the example is about; a frame from the replay would say more. It will also show the old flag after F2.

## Seen, not step 8's

- The "no graphics card" notice still covers part of the menu (Spanish, Bigger 2, the box: "Juego nuevo" is hidden).
  Rows P1 and 6-p hold it.
- The Site's small-phone frame cuts the top of the "Tap to try" circle (the held row "Small phone: the examples
  frame").

## For the owner

- The saved sign's place once F1 is fixed (one wrapped line under the buttons on a phone) is a small change of look
  from board 4b; it will be on the screens page.

## Last look

Owed once F1 is on the Framework preview and F2 on the Examples preview: the sign at 360x640 and 640x212 in English
and Spanish at Normal and Bigger 2, and the example's play, win and replay at the four sizes.
