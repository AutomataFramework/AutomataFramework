368d61b FAIL: 1 important

- Current task: SE-2 (queue row 10c-d), the design round for step 10c Fill the whole screen. First look done.
- Last commit: this file only, on Framework branch `claude/project-thread-htwfaw` (no pull request).
- Next step: the builder fixes I1; then my one last look, on what the fix touches.
- Open decisions: none of mine. Owner looks for the screens page are listed under "Owner looks".

# Step 10c Fill the whole screen: design round

Written 2026-12-16 16:26 UTC. Judged against the approved mockup (https://claude.ai/artifact/7LxZP4jjGxju16EtWXGcZj,
source `/mnt/project-files/step-10c-mockup/index.html`), the spec's criteria 12 and 14 to 17
(`docs/superpowers/specs/2026-12-16-step-10c-fill-the-whole-screen-design.md`) and the drunk-grandma test.

## Commits seen

- Framework `main` 368d61b (#241 on top of #239 = 2197256; the difference is documents only), its preview test game.
- Examples `main` 3ccac97 (#96), all eleven core examples on the examples preview.
- Site `main` 23a17b1 (#181), the home page's examples block and the row "Wide world" on the Site preview.
- Pin: Examples pins `@automataframework/*` at `0.0.1-preview.221.sha-2197256`; npm's `preview` tag reads
  `0.0.1-preview.222.sha-368d61b`. They differ by one commit that changes documents only, so the examples run the
  same code as the test game.
- Graphify: its Framework graph is built from de83a0f, before step 10c merged, so the files named below were read
  from the checkout at 368d61b, not from the graph.

## What was shot

889 pictures, every one looked at (as sheets of one run each). Chromium only, as browser profiles.

- Sizes: small phone upright 360x640 and sideways 640x360, the 640 by 212 box (an example's frame), tablet upright
  810x1080 and sideways 1080x810, computer 1280x720, and a notch's insets sideways 780x360 and upright 360x780.
- Looks: English and Spanish, Normal text and Bigger text 2 with the dyslexia-friendly letters. Where it mattered
  also Bigger text 2 without the letters.
- Test game, 294 pictures: play at 0.5 s and 3.5 s, pause, a pop-up in play, the saves picture, the win card, the
  replay, with 1, 2, 4 and 6 buttons; the three ways to grow (both, wider, none) for the turn question and the edge
  fill. The pop-up was made to stay (the "no graphics card" notice, its 5 s timer held), so in real life it leaves
  by itself after about 5 s.
- Layout editor, 237 pictures: 42 clean runs (7 sizes, English and Spanish Bigger 2 with letters, 2, 4 and 6
  buttons): the Controls screen, the editor, the main button, the last button and the stick picked, the card's foot.
- Examples, 323 pictures: Wide world (cover, menu, play twice, Lines, win) at every size in both looks; the other
  ten examples cover, menu and play twice at five sizes, for the corners.
- Site, 35 pictures: five sizes, the home block, the Wide world row top and bottom, the frame's cover, menu and
  play twice; plus a finger swipe up and down on the margin, the bar, the game and the strip, measured.
- What moves, moves: in every play pair the player, the camera or the count differs between 0.5 s and 3.5 s.
- Not done: WebKit, Firefox, real devices, a gamepad, a real notch (insets were set by hand). Those are assumed to
  pass, not tested. Sizes read from a picture are within a few px; sizes read from the page are exact.
- A first run of the editor was spoiled by the held pop-up and thrown away; only the clean runs are judged.

Evidence: `/mnt/project-files/step-10c-slice-end/design-round/` (`shots/`, `sheets/`, `editor-shots/`,
`editor-sheets/`, `scripts/`; each run has a `log-*.json` with the measured boxes).

## What is right

- The picture fills its box at every size; no corner is black in play (the replay bar's strip is black by design).
- The safe box holds the HUD chips, Pause, the stick and the buttons clear of the notch at both notch sizes.
- Upright, the part always seen sits above the thumbs; the least gap between two touch controls is 21 px.
- The turn question shows for "grows wider" and "grows none" on the upright phone, tablet and notch, in plain
  words ("Turn your screen sideways", "Play upright anyway"; "Pon la pantalla de lado"), and not sideways.
- The edge fill is soft and dark, never black, and the HUD sits on it (sides at the notch size and in the box,
  top and bottom on tablets).
- In the 212 box the part always seen is whole (377x212, centred). Save picture, win card and replay are right.
- Wide world reads well at every size in both looks; the Lines box is whole. All eleven examples fill their box.
- Site: the frame is 310x364 of game on the upright phone, 590x212 sideways, 512x288 on the upright tablet and
  662x372 on the sideways tablet and the computer; the Wide world row is there, loads and plays.

## Important

### I1. A pop-up in play covers the HUD chips and Pause (criteria 12 and 17)

What is wrong: when a pop-up shows during play and is placed above or between the controls (not as the side
column), it is drawn over the HUD chips and the Pause button. The "wait for the next screen" rule from #239 holds
only for the side column.

Evidence (pop-up box as left, top, width x height, CSS px):

- Phone sideways 640x360, Spanish, Bigger 2 + letters, six buttons: pop-up 32.7, 44.4, 574.6x128.1 meets
  "Estrellas 0", "Tiempo 90" and Pause. The same with four buttons. Notch sideways, six buttons: the same.
- Phone upright 360x640, six buttons: English Bigger 2 + letters, pop-up 15.5, 45.2, 329x225.3 over Stars, Time
  and Pause; Spanish Bigger 2 without letters, over "Tiempo 90"; Spanish with letters, over all three. Notch
  upright, Spanish, six buttons: over the Time chip.
- The 212 box, Spanish, Bigger 2 + letters, ONE button: pop-up 120.5, 63, 374x185.6 over Stars and Time.
- The real example in the Site's sideways phone frame (590x212, English, Normal text, two buttons): the notice's
  corner sits under the "Stars 0" chip by about 22 by 6 px (chip ends at 96.1, 101.3; the pop-up row starts at 74
  and, read from the picture, at about 96 down). Small, but it is the plain look of a shipped example.
- Not hit: English at any size with one to four buttons outside that frame; Spanish with one or two buttons on the
  phone; the 212 box with two, four or six buttons in Spanish (there the pop-up waited, as built).
- Pictures, in `shots/` (the play pictures hold the pop-up): `tg-phoneS-es2l-b6-main-02-play-0.5s.png`,
  `tg-phoneS-es2l-b4-turn-02-*`, `tg-notchS-es2l-b6-main-02-*`, `tg-phoneU-en2l-b6-turn-02-*`,
  `tg-phoneU-es2-b6-turn-02-*`, `tg-phoneU-es2l-b6-main-02-*`, `tg-notchU-es2l-b6-main-02-*`,
  `tg-box-es2l-b1-turn-02-*`, `site-phoneS-05-wide-world-frame-play-0.5s.png`.

Cause: `packages/shell/src/features/parts/Popups.svelte` computes
`waits = !card && 'side' in place && (noRoom || meetsAny(box, stage.querySelectorAll('.hud .chip')))`, so the check
against the chips and Pause runs only for the side column.

Expected: criterion 17, "a pop-up ... each whole, ... no two controls overlapping", and criterion 12. A pop-up
that cannot sit whole in play without meeting a chip, Pause or a control waits for the next screen, wherever it
was placed.

Bounded fix: run the `.hud .chip` meet check for every placement in play, not only `'side'`. Journey cases, failing
first: 640x360 Spanish Bigger 2 + letters with six buttons; 360x640 English Bigger 2 + letters with six buttons;
the 212 box Spanish Bigger 2 + letters with one button. Then a pin bump for the examples.

Why it blocks: it is the same miss the #239 review named as its I1, fixed there for one placement only, and it
shows in English on a plain phone with six buttons and, slightly, in a shipped example's frame.

## Not blocking: queue rows

- Layout editor on small screens (one new row, with an owner look). The card covers buttons the player came to
  move: phone sideways with six buttons, the upper row; phone upright, one of four and three of six; the box, two.
  In the 212 box the card shows its title and one row in English and only its title in Spanish at Bigger 2 with
  letters, so Save and Cancel are reached only by scrolling the card. The label under a picked control
  ("Move · Normal") is cut by the box's bottom edge, in Spanish at Bigger 2 also by the side edges
  ("verse · Normal", "Habilidad · Pequ", "Spellcasting · Sm" on the tablet), and it can sit over a neighbour
  button. On tablets the card scrolls ("Save" under a fade) though there is room. With two buttons in English it
  is clean and usable. The spec keeps "today's cover" for four buttons in a short box, and the card predates 10c
  (not checked against an older build), so it is a row, not an Important.
- A held pop-up on screens in short boxes at Bigger text 2 squeezes the screen's card (the box's menu and pause
  show only the title; in the Site frame "New game" is half under a fade). Known row 6-p; nothing new.
- Replay, upright phone, Spanish Bigger 2 + letters: the record button meets the Stars chip and "Rápido" runs
  about 9 px past the screen. Add to row 10c-n.
- Notch upright, Spanish Bigger 2 + letters: the "Tiempo" chip wraps to a second row. Add to row 10c-n.
- Spanish Bigger 2 pause: the "›" meets "Guardar", "Cargar" and "Ajustes". Seen before 10c; own row or 6-p.
- Examples: in One more episode the player's start spot is under the stick in the 212 box and the upright phone
  frame; in Wide world on the sideways tablet at Bigger 2 a star sits under Pause; in the Wide world menu in the
  212 box, Spanish Bigger 2, "Ajustes" is under the fold. One Examples row.
- Say hello, upright phone: the greeting chip (90, 487.9, 180x44.2) meets the stick (24, 416, 104x104). Already
  row 7-e (a).

## Known notes, judged

- 10c-n (a), six buttons in the 212 box put Block over the top-middle chip: confirmed; at Bigger 2 the number is
  hidden ("Time 9" under the button). Test game only, with six buttons. Not blocking; the row stands; owner look.
- 10c-n (b), the same first letter on two buttons and the column pop-up's empty gap: confirmed (English Bigger 2
  reads "S D S / B Run Jump"; the column's text is about 11 to 12 px). Nit; the row stands.
- 10c-n (c), the dyslexia letters do nothing on a page without the letters' font: confirmed, the examples draw
  Noto Sans with the setting on. The row stands.
- Music and sounds, very dark edge fill: confirmed, with a blurred ghost of the player's square in the margin.
  Owner look.
- Site, sideways phone: recorded as known, not a finding. A finger on the bar, the game or the strip moves the
  page 0 px; only the 25 px margins move it (about 110 px for a 100 px swipe). The frame is 590x360 of a 640x360
  screen. The page is usable now, just: the margins scroll it and "Play full screen" is one scroll below. The
  owner's word (the game takes the finger, the bar and the strip scroll the page) is queued as its Site row.

## Builder calls, judged (none reversed)

- A pop-up that cannot sit whole waits for the next screen: the right call, and I1 asks for the rest of it.
- Site frame at 80% of the screen's height on phones only: right; the upright phone gets 310x364 of game with the
  bar and strip whole, and tablets keep 16:9.
- Site sideways frame 590 wide, not 640: right today, as the margins are the only place that scrolls the page.
- The word on a touch button at 0.7 size, and "J" for Jump with the dyslexia letters on a computer: fine on
  phones. On the sideways tablet at Normal text three of six buttons fall to letters, and at Bigger 2 with letters
  every button is one letter (Wide world's "Líneas" is "L"). Owner look.

## Owner looks (for the screens page)

1. Six buttons: a 3 by 2 grid of solid light discs, not the mockup's arc of see-through rings.
2. Upright phone and tablet: a wide band of ground or fill under the part always seen.
3. Buttons that fall to one letter (tablet sideways, Bigger text 2 with letters).
4. Music and sounds: the very dark edge fill and the ghost square.
5. Wide world: the world's left edge reads as a dark brown block.
6. The layout editor in the 212 box and on the sideways phone.
7. The Site's sideways phone page (known, queued).
8. Block over the Time chip with six buttons in the 212 box (10c-n a).

## Last look, owed

After the I1 fix: the pop-up in play at 640x360, 360x640, both notch sizes and the 212 box, with one, four and six
buttons, English and Spanish, Normal and Bigger 2 with letters; and the Site's sideways frame once the pin moves.
