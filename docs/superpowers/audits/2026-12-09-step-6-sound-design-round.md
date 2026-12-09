# Step 6 Sound: design round (slice-end row 6-d)

- Current task: design round for step 6 Sound, first look, written 2026-12-09 10:57 UTC.
- Last commit: this file only, on `claude/project-thread-xmw3ut`, cut from `df27703`.
- Next step: a builder fixes F1 and F2 in one fix pull request each repo needs; then the last look, by this reviewer.
- Open decisions: the owner sees the notice's side column for the first time on the screens page (see "For the owner").

**df27703 FAIL: 2 important**

## What was judged

| Repo | Commit | Where it was looked at |
| --- | --- | --- |
| Framework | `df27703` (main, CI 43 passed, 1 skipped) | the test game on the Framework preview |
| Examples | `a0ccc7a` | `music-and-sounds` on the Examples preview |
| Site | `4154ec5` | home page and `/examples/music-and-sounds/` on the Site preview |

Bar: the approved mockup (six boards) and `docs/superpowers/specs/2026-12-09-step-6-sound-design.md`, criteria 9, 18,
20, 23, 24 and 25, with the owner's rules: no blank space in cards, long screens use drop-downs, no needless captions,
and "how does AAA do it?".

Sizes: small phone upright 360 by 640, small phone sideways 640 by 360, the Examples' short box 640 by 212, tablet 810
by 1080, computer 1280 by 720, and the Site's small-phone frame (shell box 310 by 174). English and Spanish. Text at
Normal, Bigger 1, Bigger 2, and Bigger 2 with dyslexia letters. With the "no graphics card" notice up and after it is
closed.

Limits, said plainly:

- Chromium only. This container has no WebKit; the tablet here is a size, not Safari. CI's tablet profile is the only
  WebKit look.
- Graphify's index of this repo is at `69c248d`, older than `df27703`. Its answers did not cover the step 6 top bar
  and pop-up code, so those files were read directly.
- The example's own words are English only (by the spec), so its "es" pictures repeat the English ones.
- The Examples preview is built on a shell from before #186 (see F2).

## Pictures

286 pictures and the measure logs (`log-*.json`) are in `/mnt/project-files/step-6-slice-end/design-round/`, taken
10:45 to 10:56 UTC, at one pixel per pixel. Every picture was opened and looked at, none sampled. Names:
`game-<size>-<lang>[-bigger1|-bigger2|-bigger2-dyslexia]-NN-<screen>.png`, `example-<size>-<lang>-NN-<screen>.png`,
`site-<size>-NN-<screen>.png`. Boxes below are `[left, top, width, height]` in pixels.

Measured on every screen of the test game: no word is split over two lines, no two controls overlap, and the notice's
close button is 44 by 44.

Play, looked at twice (0.5 s and 3.5 s): the test game's Time read 6 then 2 ("Tiempo" in Spanish). In the example the
square walked right, the chip changed from "♫ Garden" to "♫ Cave", and the tracks changed from garden-music and birds
to cave-music and drips at level 1.00. The Site's frames were not touched and nothing moved, which is right: an
example does not start by itself.

## Findings

### F1

- UNIT: `packages/shell/src/features/top-bar/top-bar.ts` (line 32, the name's `white-space:nowrap` with
  `text-overflow:ellipsis`).
- TAG: Important.
- REQUIREMENT: REVIEW.md lesson, "a word broken mid-word is a cut word (Important)"; criterion 24.
- REASON: in the Site's small-phone frame the example's top bar cuts its name mid-word.
- EVIDENCE: `site-phone-03` to `site-phone-07`: the bar reads "Music and s…". The name needs 150 px and has 118 px.
  The home page's first example reads "The page ar…" the same way. Step 5's design round saw "Save and co…" (its E1),
  left it a Nit, and it was never fixed. This is the second time.
- EXPECTED: the whole name shows at every size the Site shows an example, 310 px wide included. It may wrap at a space
  to a second line or shrink, but never ends in "…" mid-word.
- FIX: in `top-bar.ts`, let the name wrap at spaces (two lines at most) or tighten the icons at narrow widths. Add a
  journey to `packages/shell/tests/journeys/top-bar.spec.ts` at 310 px wide with a three-word name that reads the name whole.
  Only those two files, plus the Site's pin of the shell if the Site needs it to show the fix.

### F2

- UNIT: Examples root `package.json` and `pnpm-lock.yaml`.
- TAG: Important.
- REQUIREMENT: criteria 18 and 20 ("the notice covers nothing"), and criterion 25: the owner walks the example.
- REASON: Examples `a0ccc7a` pins the four `@automataframework/*` packages at `0.0.1-preview.169.sha-46812cb`, which
  is before #186. The real example, and the Site's frame of it, still show the old notice.
- EVIDENCE: `example-sideways-en-03-menu-notice` (640 by 360, the real 212 px box): the notice `[99,189,442,63]` covers
  the menu's only button, "New game". In play it covers the lower half of the picture. The npm `preview` tag is
  `0.0.1-preview.171.sha-df27703`, published 10:42 UTC.
- EXPECTED: the example runs the shell that step 6 merged, so the notice sits in its side column and "New game" shows
  whole.
- FIX: bump the four packages to `0.0.1-preview.171.sha-df27703` in Examples (lane 2), run the harness. Only
  `package.json` and the lockfile. The last look shoots the example again.

### Nits

- N1, `Sound` rows: at Bigger 2 on the upright phone the number "70" of "Background sound" drops under the name, at
  the left, while every other row keeps its number at the right (`game-phone-en-bigger2-04`, `-05`,
  `game-phone-es-bigger2-dyslexia-04`). Keep the number on the name's line and let the name wrap.
- N2, `Screen.svelte`: an odd count of paired buttons leaves a hole. On the win screen "Main menu" sits alone in the
  left half (`game-box-*-11-win`, `game-sideways-*-11-win`). The owner's rule is no blank space in cards: the last odd
  button should take the whole row.
- N3, `Screen.svelte` (lines 68 to 77): pairing sticks. On the upright phone, pause stays two to a row after the
  notice is closed, with about 380 px free above (`game-phone-en-07-pause`). `pairs` is only reset on a resize.
  Criterion 20 says taller boxes keep one column.
- N4: on the upright phone in Spanish at Bigger 2 with dyslexia letters, the paired button "Traer una partida" wraps
  to three lines while the notice is up.
- N5: Sound rows are two lines each (name and number, then the slider), while board 1 and the spec's sketch draw one
  line. In short boxes one whole row shows of five; one-line rows would show about three. The row shape is older than
  this slice.
- N6: in play on the upright phone the notice sits over the middle of the game's picture (`[12,305,336,85]`). It
  covers no control.
- N7: in the example's 212 px box the home stick's near-miss ring takes most of the left half (a touch 30% across,
  45% down was read as the home stick), so little room is left where the stick comes to the thumb. It works on the
  upright phone and the tablet (`example-phone-en-09`, `example-tablet-en-09`).
- N8: the example's Sound screen at 1280 by 720 shows four of five rows; Mute needs a scroll.
- N9: the side column's words are small and there is a blank gap under its ×. See "For the owner".

## For the owner

The notice's new look (#186, built under the overnight go, not seen yet). When a screen needs the whole short box,
the notice becomes a narrow column at the left: `[6,65,96,136]` in English, `[6,34,96,167]` in Spanish, 96 px wide,
words at 11.9 px where the rest is 17 px, two or three words a line. The same column shows on the real sideways phone
for Settings, Sound and pause. On the computer it shows for Settings and Sound, `[8,602,350,102]`, words 15.4 px
against 22 px. At Normal text it covers nothing in either language and every button stays in view, so it is not a
defect; whether it looks right is the owner's call on the screens page.

How AAA does it: a one-time warning about the device is a start-up question with one button, shown before the menu.
It is not a small note that shares the screen with menus. The shell already asks questions that way. Moving the
notice there would remove the side column and the pre-existing item P1 below at every size. This is a direction for
the owner, not a fix for this round.

## Pre-existing

- P1, the notice at bigger text in short boxes. Wider than reported, and on main before #186. Needs a queue row.
  - 640 by 212 box, English, Bigger 2: on Settings and Sound the notice `[33,115,575,82]` covers "‹ Back" and no row
    shows whole; on the menu "New game" is half under the fade.
  - Same box, Spanish, Bigger 1: Settings shows 0 of 7 rows whole, Sound 0 of 5.
  - Same box, Spanish, Bigger 2 with dyslexia letters: the notice `[33,57,575,139]` covers "Juego nuevo", "Idioma"
    and "‹ Volver". Only the title shows, and a real press on the Sound row failed because it was under the notice.
  - The real sideways phone, 640 by 360, Bigger 2: Settings and Sound show no row whole; with dyslexia letters the
    title wraps to two lines and no menu button shows.
  - All of it is right once the notice is closed. The spec measures the short box at Normal text only, and the
    journey skips this case (`2d34a18`). The notice shows once, only on a device with no usable graphics card.
- P2, the Site's small-phone frame (shell box 310 by 174), even on the new shell (`game-sitebox-en-*`): the notice
  `[12,55,286,107]` covers the menu button and Back, and in play it sits 70 px above the box, over Stars, Time and
  Pause. "Turn your screen sideways" has its only button under the fade. Belongs to the held Site row "Small phone:
  the examples frame".
- P3: dyslexia letters space capitals oddly ("E ste", "S onido", "I dioma").
- P4: the controls strip fades "Enter" at the edge on the upright phone.
- P5: the example is English only and has no dyslexia letters, even with Spanish picked. By the spec; step 7.

## Right, by size

- Computer and tablet: every test-game screen in English and Spanish. Sound shows five rows and Back, as board 1.
- Upright phone: Sound shows five rows and Back at Normal text.
- Short box and sideways phone, Normal text, both languages: menu, pause and win show every button whole, in pairs as
  board 5. "Sonido de fondo" shows whole everywhere.
- Example: the ♫ chip, yellow stars and white square match board 6. It has no room captions, which the owner's "no
  needless captions" rule makes right.
- Site: the "Music and sounds" row is 44 px tall at all four sizes; the page is right on tablet, computer and sideways
  phone. The whole-page captures show the controls strip part way through its slide, which is the capture, not a fault.

## Edge cases

- Leaving part way through a request: not driven here. Sound makes no request after the game loads; the walk and the
  journeys cover leaving a screen.
- Slow or failed network: not driven here, for the same reason.
- Smallest phone: 360 by 640 both ways, plus the 640 by 212 box and the 310 by 174 Site frame. F1, P1 and P2 are
  from these.
- WebKit: not run here (Chromium only). CI at `df27703` is green with its tablet profile.

## Verdict

**df27703 FAIL: 2 important.** F1 (the top bar cuts the name mid-word in the Site's phone frame) and F2 (the example
still runs the shell from before #186). Site `4154ec5` has no Important of its own. The nits may ride with the fix
where it touches their file. P1 and P2 need queue rows. The last look shoots the Site's phone frame and the example
again once the fixes are on the previews.
