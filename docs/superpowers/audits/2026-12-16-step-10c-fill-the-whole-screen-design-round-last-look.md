ac782a1 PASS

- Current task: SE-2 (queue row 10c-d), the design round for step 10c Fill the whole screen. Last look done.
- Last commit: this file only, on Framework branch `claude/project-thread-htwfaw` (no pull request).
- Next step: none of mine. The wrap-up thread rows the Minor notes below.
- Open decisions: none of mine.

First look: "368d61b FAIL: 1 important" (`2026-12-16-step-10c-fill-the-whole-screen-design-round.md`). This last
look judges only its I1, a pop-up in play covering the HUD chips and Pause, after the fix.

# Step 10c Fill the whole screen: design round, last look

Written 2026-12-16 19:26 UTC.

## Commits seen

- Framework `main` ac782a1 (#243 = 1be9107 holds the fix, ede610e; #244 on top is documents), its preview test game.
- Examples `main` 61cb249 (#98), pinned at `0.0.1-preview.223.sha-1be9107`, on the examples preview.
- Site `main` 83cff41, the Wide world row on the Site preview, which frames the example above.
- The previews carry no commit mark I can read. That they run the fix is shown by behaviour: every case that covered a
  chip at the first look now waits (below).

## The fix

`packages/shell/src/features/parts/Popups.svelte` now computes
`waits = !card && (noRoom || meetsAny(box, stage.querySelectorAll('.touch .pad, .hud .chip')))`: in play a pop-up
that would meet any control or HUD chip, Pause among them, waits hidden for the next screen, wherever it is placed.

## What was shot

1307 pictures, Chromium only, with the "no graphics card" notice made to stay (its 5 s timer held).

- Test game, 76 runs of 4 pictures (304): menu, play at 0.5 s and 3.5 s, pause. Phone upright 360x640, phone
  sideways 640x360 and the 212 box with one, four and six buttons; tablet upright and sideways and the computer
  with six; the two notch sizes with six at Bigger text 2 with letters. Looks: English and Spanish, each at Normal
  text, Bigger text 2, and Bigger text 2 with the dyslexia-friendly letters.
- Examples, 220 runs (968): all eleven core examples on phone upright and sideways, tablet upright and sideways
  and computer, English and Spanish, Normal and Bigger text 2: cover, menu, play twice; Wide world also Lines, win
  and replay.
- Site, 35: the Wide world row at the five sizes; the sideways phone frame is the 590 by 212 box of the first look.

How it was judged: a program read every pop-up, HUD chip, Pause button and touch control's box from the page in
the 1272 test game and example pictures and listed each pair that overlaps by more than 0.5 px. By eye I looked
at every test game play and pause picture (as sheets, one per size and step), the examples in play at 0.5 s on
both phones and the upright tablet, and the Site frames (by eye only). The other example pictures were judged by
the program alone.

Not done: WebKit, Firefox, real devices. Those are assumed to pass, not tested.

## Result

- Test game: in the 152 play pictures no pop-up overlaps a HUD chip, Pause or a touch control. Where there is no
  room the pop-up is not shown in play and shows on the pause screen, in all 76 runs.
- The first look's cases, each now waiting in play and shown on pause: phone sideways, Spanish, Bigger 2 with
  letters, four and six buttons; phone upright with six buttons in English Bigger 2 with letters, Spanish Bigger 2
  and Spanish with letters; the 212 box, Spanish, Bigger 2 with letters, one button; both notch sizes.
- Where it has room it still shows in play, clear of everything: every English Normal text run, the tablets and
  the computer in all six looks.
- Examples: in the 520 play pictures no pop-up overlaps a HUD chip, Pause or a touch control (shown in 484,
  waiting in 36).
- Site, sideways phone frame (Wide world, English, Normal text): the notice shows on the menu, waits in play, and
  the "Stars 0" chip is clear. Upright it sits between the chips and the buttons, clear of both.

I1 is fixed. Evidence: `/mnt/project-files/step-10c-slice-end/design-round/last-look/` (`test-game/`, `examples/`,
`site/`, `sheets/`; each run has a `log-*.json` with the measured boxes).

## Minor, for the queue (these do not reopen the round)

- A pop-up still up when a replay starts sits over the replay bar's buttons (Wide world, all five sizes, both
  languages: "Pause", "Slow", "Normal", "Fast"). The replay bar is not in the fix's list of things to keep clear.
  Named at the first look; it needs a notice held for the whole round, so it is rare. Add to row 10c-n.
- In the 212 box the pop-up, squeezed to a narrow column, is small print beside the stick (English and Spanish at
  Normal text, four and six buttons). Known, row 10c-n (b).
- On pause in short boxes at Bigger text 2 the notice squeezes the pause card ("Resume" under a fade in the 212
  box and on the sideways phone). Known, row 6-p.
