# Roadmap step 6: sound, with its example, and the touch and small-screen fixes folded into it

> **For agentic workers:** REQUIRED SUB-SKILL: use superpowers:executing-plans to carry out the plan task by task.
> Steps use checkbox (`- [ ]`) syntax for tracking. Where superpowers and the repo's rules differ, the rules win.

This spec is a doc (lane 1) and merges on green once its plan audit passes. The slice is built the kit's way: the
Gauntlet loop first, the slice end last. The build is three units, one pull request each, in three repos, then five
slice-end units (table under "Units"). Staged because the units wait on each other; its three owner decisions
(D1 to D3) are answered. Spec and plan: this plan session (Fable 5.2, medium). Plan audit: Opus 5.5, medium, a fresh thread.
Slice lead: Fable 5.2, medium. Builders, fixes and critics: Opus 5.5, medium. The one review of each lane 2 unit:
Fable 5.2, medium. The owner's 2026-12-01 17:21 UTC rule covers the merges. **No unit starts building before step
5's slice end is done** (row 5-r: its pull request open, or nothing learned); planning beside it is the owner's
word (2026-12-09 02:08 UTC: "one-thing-at-a-time refers to the slice").

Sources: `docs/superpowers/queue.md` rows 6, 6-t, 6-q and the rows folded into step 6 (3-s, 4-p1, PG-f N11, P1 and
N10, 4-m, 4-o, 4-h1, 4-h2), and the Site queue's row "Feature map check, both ways"; the owner's card answers of
2026-12-08 20:51 to 20:53 UTC (the folds) and 22:57 to 22:58 UTC (forgiving play);
`2026-12-02-back-on-track-design.md` (what a step is, and step 6's patterns); `owner-rules.md`; `REVIEW.md`; the
skills `staged-path`, `gauntlet`, `build`, `review`, `visual-check`, `release`; step 5's spec as the model. Read
at `main` 86f838c, 2026-12-09T02:10Z. Graphify's index is at 86f838c, the same commit, so its answers are used as
they are.

**Goal:** a game sounds right without its maker thinking about it. Music changes smoothly, many effects at once
never turn to noise, background sound has its own volume, and one example shows it all. With it, the touch
controls forgive a near miss and can come to the thumb, and five small faults on small screens are gone.

**What is already there (not rebuilt):** a master volume with a music and an effects bus (`createAudio` in core);
`playSound(id, { volume, bus, loop })`, which only writes a line in the game's own list (Event Queue), played once
a frame by the shell; one copy of a looping sound; sound files named in the game's manifest and loaded behind the
loading bar; the Sound screen's three sliders and "Mute all sound"; Mute in the top bar; music at 30% under a menu
or a pause; silence while the page is hidden; sound waking on the first press.

**Architecture:** the game still only asks (Event Queue: `playSound`, and new `playMusic`, `playBackground`). What
to do with the asks is decided by two small pure pieces in core that a Node test can drive with an injected clock
and a seeded random: the **director** (which track plays, the fade, where a track stopped) and the **voices**
(the limit of 16, the 0.1 s gap, the pitch). `createAudio` stays the one Facade over Web Audio and only carries
out what they decide (ports and adapters: Web Audio is the adapter). Nothing of sound is in the game's state, so
state hashes, saves and replays are untouched. The shell's `sound` feature maps the sliders to the buses. The
touch fixes are pure functions beside `touch-controls/layout.ts` (which button a finger means; where a stick that
comes to the thumb sits), drawn by `TouchControls.svelte`.

**Tech stack:** Web Audio, Svelte 5, Nano Stores, Paraglide words (English and Spanish), anime.js for every move,
Zod 4. No new dependency.

## Product decisions

Each is asked as a card, one at a time, with the recommendation below; the plan is written on the
recommendations. The spec may merge with them open; each build part waits for the decisions its row names.

- **D1, the look of what is new on screen: answered by the owner, 2026-12-09 02:13 UTC, card "Yes, build it as
  drawn", as recommended, and typed in the project chat 02:14 UTC: "approved".** The mockup (owner, 2026-12-08 13:10 UTC: "do a mockup of new ui before building"),
  https://claude.ai/artifact/5ZS5h1xqmK4P8SCCQkXMb8 (version 1796782309-cc9f), has six boards: the Sound screen
  with the "Background sound" slider; the stick that comes to the thumb; the near miss (nothing new drawn); the
  "may run slowly" notice at the bottom middle; the menu's buttons two to a row on a sideways small phone; the
  example "Music and sounds". The owner asked of the near-miss board (02:12 UTC): "what happens if you press that
  overlap between r and j?"; the answer given is criterion 13's rule (the closest button wins, a drawn button
  always wins over a neighbour's ring, a tie goes to the button listed first).
- **D2, room in the shell: answered by the owner, 2026-12-09 02:22 UTC, card "Split the two parts", as
  recommended** (the owner's rule of
  2026-12-02 15:39 UTC: a part near its budget is split, not raised). Counted at 86f838c with
  `bun scripts/check-line-budgets.ts`: `page` 545 of 550 (86 of them the `sound` feature), `controls` 693 of 700
  (313 `touch-controls`, 380 `controls-screen`), `play` 646 of 650, `look` 546 of 550, `start` 680 of 700. Step 6
  adds about 45 lines to `sound` and about 85 to `touch-controls` (table under "The shell's parts"). Answered, and planned here:
  a new part `sound` (the `sound` feature moved out of `page`, budget 200) and `controls` split into `touch`
  (`touch-controls`, 450) and `controls` (`controls-screen`, 400); no part that stays whole is raised. The budgets
  in all go from 8300 to 8650.
- **D3, the Gauntlet bar: answered by the owner, 2026-12-09 02:22 UTC, card "The plan's checks and the mockup",
  as recommended** (the owner's answer for step 5, 2026-12-08 19:47 UTC: "Just meet the plan's checks", "It's clear
  enough from the mockup"). Sound has no picture to compare, so the bar proposed in one sentence is: every
  criterion's check passes and the screens match the mockup's boards, in at most 3 rounds.
- Settled by the owner, not reopened: music fades between tracks over 1.5 s, the same track asked again does
  nothing, a track can resume where it was (part 31); each level names its music and its background sound, menus
  keep what is playing, a third bus for background sound with its own slider (32); at most 16 effects at once
  (the oldest stops), a little pitch variety, the same sound not again within 0.1 s (33); a near miss counts and
  a stick can come to the thumb, a game picking fixed or floating in its controls file (6-q); the folds above;
  one example per feature area; no caption unless it is truly needed; footsteps, landings and checkpoint sounds
  are step 14 (parts 34, 47).

## Outcome

A game asks for music by name and the framework fades from the old track to the new over a second and a half;
asking again for the track that plays does nothing; a track can pick up where it left off. Background sound
(wind, a crowd) plays under the music on its own bus, with its own slider on the Sound screen. However many
effects a game asks for, at most 16 play, the oldest stopping first; the same effect never starts twice within a
tenth of a second, and each copy is a touch higher or lower. Pausing or opening a menu keeps what plays, quieter,
as today. On touch, a finger that just misses a button presses it, and a game can have its stick come to the
thumb. The "may run slowly" notice no longer covers anything, the pause button is read as "Pause", the menu fits a
sideways small phone, Jump and Run no longer overlap, and a lifted second finger no longer stops a walk. The
example is two rooms, each with its own music and background sound, and stars that chime.

## Layout sketch (`visual-check`; the mockup above is the picture)

```
Small phone, upright (360 by 640)         Computer (1280 by 720)
+--------------------------------+        +--------------------------------------------+
|             Sound              |        |                   Sound                    |
| +----------------------------+ |        |   +------------------------------------+   |
| | Everything        ----o--  | |        |   | Everything            -------o--   |   |
| | Music             ---o---  | |        |   | Music                 -----o----   |   |
| | Effects           ----o--  | |        |   | Effects               -------o--   |   |
| | Background sound  ---o---  | |        |   | Background sound      ------o---   |   |
| | Mute all sound       ( o)  | |        |   | Mute all sound              ( o)   |   |
| +----------------------------+ |        |   +------------------------------------+   |
|            < Back              |        |                  < Back                    |
+--------------------------------+        +--------------------------------------------+
Main action: none new (a settings list; the first row has the focus). Way back: Back, Escape, B, the browser's Back.

Small phone, sideways (667 by 375), the menu in a short game box
+------------------------------------------------+
|                  Game's name                   |
|   [              Continue                  ]   |   Main action: the first button, a full row.
|   [     New game     ] [     Settings      ]   |   The rest sit two to a row when one column
+------------------------------------------------+   would not fit; no way back on a menu.

Play, upright small phone: HUD chips top left, pause top right, the notice bottom middle above the on-screen
controls; on a screen the notice sits above Back. The stick's home is low on the left; with `"touchStick":
"floating"` it shows under the thumb anywhere on its half, clear of the buttons, for that hold.
```

## Acceptance criteria (the stop condition; each is a test, a measured number, or a picture the reviewer reads)

Unit S6-1, Framework. Sound:

1. **Music by name, faded.** Core exports `playMusic(id, options?)` and `stopMusic()`. Like `playSound`, each
   only writes a line in the game's own list, so two games on one page share nothing (the `apart.test.ts` case
   gains both). When the list is played: with nothing playing, the track starts and fades in over 1.5 s; with
   another track playing, that one fades out and the new one fades in over the same 1.5 s (both are heard part
   way), and the old one is stopped at the end; `stopMusic()` fades out over 1.5 s. Music always loops. A Node
   test of the director with an injected clock reads both tracks' levels at 0, 0.75 and 1.5 s (0 and 1, both
   strictly between, 1 and 0) and that a second change mid-fade starts from the levels as they are, with no jump.
2. **The same track again does nothing.** `playMusic` of the track that plays, or that is fading in, makes no
   new copy and does not restart it: the count of sounds started does not move (a director test, and the journey
   of criterion 8). **So a game asks every step, from its state, never only when something changes:** the ask is
   free when nothing changed, and after a Load, a Continue or a retry the right track plays by itself, because
   the state says which. Core's README says so in two lines, and the test game and the example do it (a system
   that asks for the music of the episode or room the state is in, each step).
3. **A track can resume where it was.** `playMusic(id, { resume: true })` starts the track at the place it had
   reached when it last stopped or faded out (kept per track, wrapped to its length); without `resume` it starts
   at its beginning. A director test: play 10 s of a 30 s track, change, come back with `resume`, and the start
   offset is 10 s within 0.05 s; a track never played starts at 0.
4. **Background sound, a third bus.** Core exports `playBackground(id)` and `stopBackground()`, which behave as
   music does (looping, one at a time, the same again does nothing, a 1.5 s fade between) on a third bus,
   `background`, under the master. `playSound`'s `bus` option takes `'background'` too. `createAudio`'s
   `setGain` and `gain` take `'background'`. Music and background are apart: changing one never touches the other
   (a director test).
5. **At most 16 effects.** When a 17th effect would start while 16 play, the one that started first is stopped
   and the new one plays. Music and background tracks are never counted and never stopped for room. A voices
   test starts 40 with a clock that never ends one: 16 play, and they are the newest 16.
6. **Not the same sound twice within 0.1 s.** An effect asked for again less than 0.1 s after a copy of it
   started is dropped (two things hitting on one frame make one sound, not a louder one). A voices test at 0,
   0.099 and 0.1 s: one, one, two. A different sound is never held back by this.
7. **A little pitch variety.** Each effect plays at a speed between 0.95 and 1.05 of its own, drawn from a
   seeded random that belongs to the audio (never the game's: a core test steps a game that plays 50 sounds and
   compares its state hash and its replay with one that plays none). `playSound(id, { pitch })` sets the spread
   for that sound, 0 for none (a voice line, a tune), at most 0.5. Loops, music and background are never varied.
   A voices test with a fixed seed reads the first five speeds, all inside the spread and not all equal.
8. **Heard in a real browser.** A journey `sound.spec.ts` on the device matrix (`small-phone` and `computer` on
   Chromium, `tablet` on WebKit): the test game plays its first track; reaching its second episode fades to a
   second track (read from the shell's test API, new `sound()`: the tracks by bus with each one's level, and the
   count of effects playing): both are there part way, and only the new one after; pausing, Settings and the main
   menu keep the track (same id, no new copy, the music bus at 30% of its slider as today); a burst of 40 score
   sounds leaves at most 16 playing; a save made in the first episode and loaded from the second brings the
   first track back, and after a reload of the page Continue plays the track of the episode the save is in; each
   wait is on the audio clock reaching a time (`waitForFunction`), never a
   sleep. Core's own `audio.spec.ts` reads the gain nodes: the track's own gain is strictly between 0 and 1 part
   way through a fade and 1 at its end, and a source's `playbackRate` is inside the spread.
9. **The slider.** A new setting `background` (0 to 100, 70 at first) that a screen file lists like the other
   three; `mix` gives the background bus its share, and 30% of it off play, as music. The words are "Background
   sound" and "Sonido de fondo". The test game's Sound screen lists it after Effects; a game with no background
   sound simply does not list it. Mute and a hidden page silence it with the rest. The journey moves the slider
   by touch, by keys alone and by pad and reads the bus. Measured at the three sizes, in English and Spanish, at
   each text size and with the dyslexia-friendly letters on: no word of the five rows is cut off, nothing
   overlaps, every row is at least 44 px tall, and Back can be reached. Measured too in the short box
   (`REVIEW.md`'s lesson from step 5: a page of 640 by 360 with the game's box 212 px tall, as an example's
   frame gives a sideways small phone; the journey sets the box's height itself), in English and Spanish at
   Normal text: no word is cut, a word broken mid-word counts as cut, at least one whole row shows between the
   title and Back, the rest scroll, and Back is in view.
10. **Sound that cannot play never stops the game.** A track or sound that did not load, or an id the game never
    listed, plays nothing, changes nothing that is playing (asking for a missing track keeps the old one) and
    logs one warning that names the id, once per id. A browser with no Web Audio plays the game silent, as today.
11. **Sound before the first press is not lost.** Browsers keep sound off until the person first touches or
    presses. Music and background asked for before then start, from their beginning, at that first press; effects
    asked for before it are dropped, not played late in a burst. The journey reads it on Chromium and on WebKit.
12. **Fast enough.** Playing the frame's list with 64 asks in it takes under 1 ms at the median of 100 frames on
    the computer profile in CI (emulation evidence, not a phone's budget). The test game's sound files, all
    together, stay under 400,000 bytes, measured.

Unit S6-1, Framework. Touch that forgives (row 6-q, with 4-o, 4-h1 and 4-h2):

13. **A near miss counts.** A finger (`pointerType` touch) that lands outside every on-screen control but no
    further from one's edge than half that control's width presses the closest one, by distance to the edge. A
    finger on a drawn control always presses that control, whatever ring it is also inside. A tie goes to the
    control the game lists first, so the same finger always does the same thing. It holds and lets go like a press
    on the control itself (the finger is followed by its `pointerId`). It never happens while the layout editor is
    open, never for a finger that landed on anything else a person can press (the pause button, a menu, a pop-up),
    never for a mouse, and a near miss is not also read as the game's picture finger. A pure function
    `controlMeant(point, controls)` with unit cases: inside, just outside, at exactly half a width, a hair past
    it, between two rings nearer one, the exact tie, two sizes of button. A journey on the small phone taps 12 px
    outside Jump and sees the jump, and taps the overlap of Jump's and Run's rings nearer Run and sees Run.
14. **A stick that comes to the thumb.** A game's controls file may say `"touchStick": "floating"` (`"fixed"`,
    today's, when it says nothing; `automata check` names any other word). Floating: a finger that lands on the
    half of the game's box where the stick's home is, clear of every control's near-miss ring and of anything
    else a person can press, puts the stick's middle under it for that hold (kept whole inside the box); moving
    the finger pushes the stick as today; letting go, or the browser cancelling the finger, lets the stick go and
    it slides home (an anime.js move; at once with Less motion). While it floats, that finger is not the game's
    picture finger. The layout editor shows and moves the home, as today. Pure functions with unit cases (which
    half; clear of the rings; kept inside the box at each corner); a journey on the small phone holds mid-left,
    sees the stick there and the square walk, lets go and sees the stick home and the square still, 0.5 s and
    3 s apart.
15. **Jump and Run never overlap (4-o).** The starting places of the on-screen buttons are changed so that, on
    the upright small phone at every button size, no two controls overlap and a gap of at least 8 px is between
    any two. A unit test over `firstPlaces` for one to four buttons at 360 by 640, 667 by 375, 768 by 1024 and
    1280 by 720, at each size level; the journey measures the boxes on the upright small phone. A layout a player
    already kept is not moved.
16. **A lifted second finger does not stop a walk (4-h2).** In the shell's play session the picture finger ends
    only when the pointer that started it is lifted or cancelled, or the page loses focus. A journey with two
    fingers: hold the picture, press and lift Jump, and the square still walks.
17. **A cancelled finger stops a walk without the shell (4-h1).** `packages/2d`'s own `run` ends its picture
    finger on `pointerup` of that pointer, on `pointercancel` and on `blur`. A browser test, a new case in
    `packages/2d/tests/features/run/run.spec.ts` (it runs on `small-phone`, the profile that runs every spec),
    holds the picture, cancels the finger and sees the square stand still.

Unit S6-1, Framework. Small screens (3-s, 4-p1, PG-f N11, P1 and N10, 4-m):

18. **The "may run slowly" notice covers nothing.** Pop-ups sit at the bottom middle of the game's box. Measured
    with the no-graphics-card notice up, on the three sizes and the sideways small phone, on the menu, Settings,
    the pause screen and in play with the on-screen controls: the notice overlaps no title, no HUD part, no
    button, no on-screen control and not Back, and the pause button can be pressed while it shows. It still
    closes by its button and is still read aloud once. The same measure is taken in the short box of criterion
    9 (640 by 360, the game's box 212 px tall), and no word of the notice is cut or broken mid-word there.
19. **The pause button says what it does (P1).** In play the HUD's pause button is read aloud as "Pause"
    ("Pausa"), a new word; "Paused" stays the pause screen's title.
20. **The menu fits a sideways small phone (4-m).** When a menu's buttons in one column would not fit the game's
    box, they sit two to a row after the main button, which keeps a full row. On the sideways small phone with the
    top bar and the controls strip on, every button of the test game's menu, pause and win screens is in view
    without scrolling, at Normal text in English and Spanish. Taller boxes keep one column, as today. Up and Down
    walk every button in reading order, Left and Right move within a row, by keys and by pad; the focus ring
    shows only for keyboard focus. A screen whose buttons still do not fit scrolls inside its panel, as today.
    The short box of criterion 9 (640 by 360, the game's box 212 px tall) is measured too, in English and
    Spanish at Normal text: every button of the menu, pause and win screens is whole and in view without
    scrolling, and no word is cut or broken mid-word. With it, design round E2 of step 5 (queue row 4-m): with
    the can't-keep-saves notice on, the pause screen in that box shows its title, the notice and the whole of
    Resume, and every other button is reached without the notice covering it.
21. **A game's build keeps the debug library's licence line (N10).** After a game is built with the starter's own
    build, each chunk of the `?debug` library still starts with its licence line. A tools test builds the
    template game and reads the chunks.
22. **The quality bar.** Every new word is in English and Spanish and follows a language change at once; each of
    1 to 21 that a person can see or hear has a journey on the device matrix with a row in
    `docs/superpowers/features.md`. Lint, typecheck, the unit tests and the line budgets pass. The four edge
    cases under "Edge cases" each have their test. No existing journey step changes but those named, with why,
    in the pull request.

Unit S6-2, Examples:

23. `examples/core/music-and-sounds` is a small game on the framework's own stack: the square and the stars are
    Koota entities with `position2D`, the star count and the room are in the store. Two rooms side by side; a
    content file `content/rooms.json` names each room's `music` and `background`, and one system asks for them
    every step for the room the square is in (`playMusic(room.music, { resume: true })`,
    `playBackground(room.background)`; criterion 2 makes the repeat free), so a load lands on the right track.
    A star chimes with `playSound`. Its controls file says `"touchStick": "floating"`, so the owner can feel it
    on the iPad. It has the top bar and "Click to try"; a menu; play with a HUD that counts stars and names the
    room whose music plays; pause with Resume, Sound and Main menu; the Sound screen with the four sliders and
    Mute. Its sound files are made by a small script kept in the example (plain tones and noise, no outside
    recording, so no licence to carry), each under 200,000 bytes. Its README says what it shows, how it was made,
    how a game names its music and its patterns, in the form of step 5's. Harness cases, each a row in the
    Examples feature map, on the three sizes: play is seen 0.5 s and 3.5 s apart and the square or the count
    changed; crossing to the other room changes the room's name on the HUD and the track that plays, both heard
    part way; crossing back resumes the first track where it was; a save made in the Garden, then a walk to the Cave, then
    a load of that save, and the Garden's track plays; the pause screen keeps the track; the
    Background sound slider sets its bus and Mute silences all; a star's chime plays; the stick comes to the
    thumb. The controls strip cases cover it. The pull request has its playable preview link.

Unit S6-3, Site:

24. The examples list has a row for it after step 5's, shown as that row is (in preview builds only until the
    core batch goes live), with a test that the row is there and its frame loads. And the folded Site row:
    `tests/docs/feature-map.test.ts` also fails when a journey test has no row, and matches a row's title as a
    test's own title, not anywhere in its file; any row or test it then finds missing is added in the same pull
    request.

The slice end (units SE-1 to SE-5):

25. As step 5's criterion 16: the walk's audit has one line per step of every journey the slice added or changed,
    each PASS with its evidence at a named commit, with a touch-only, a keyboard-only and a pad-only walk of the
    Sound screen; the design round's reviewer looked at every screenshot of the changed screens at the three
    sizes and its Important findings are fixed and looked at again; the owner got one screens page link and the
    steps for their own walk (with sound on, on the iPad and the Mac), and their approval of each changed picture
    is a line under "Approved screens" in `history.md`; the retrospective's audit names every loop and each
    lesson's home, or says nothing was learned.

## Edge cases (`build`'s quality bar; each is settled by a test or a run, never by reading the code)

- **The person leaves mid-request** (hides, closes or goes back while music fades or sounds load). Hidden: all
  sound is silent at once, as today; back again, the fade has ended, the new track alone plays at its full level
  and no second copy was made. Test: the journey of criterion 8 hides the page 0.5 s into a fade, shows it 3 s
  later and reads one track at level 1. Leaving while sounds still load: the game starts and plays, and a sound
  that arrives late plays from then on (a journey holds one sound file back with a route).
- **A slow or failed network.** A sound file that fails or never answers is a quiet sound: the loading bar still
  ends, the game plays, a track that failed keeps the old one playing, one warning names it (criterion 10; a
  journey aborts the second track's request). After loading, sound uses no network: the journey goes offline in
  play and changes track; the request count is 0.
- **The smallest phone.** Criteria 9, 13, 14, 15, 18 and 20 are measured on the small phone, upright and
  sideways, the Sound screen also at the biggest text size in Spanish. Criteria 9, 18 and 20 are measured as
  well at 640 by 360 inside the Examples' 212 px game box (`REVIEW.md`), where a word broken mid-word is a cut
  word; 20 there includes the pause screen with the can't-keep-saves notice on (E2).
- **Safari's engine.** Sound wakes only on a real press there, a fade is a ramp on a gain and pitch a
  `playbackRate`: `sound.spec.ts` and core's `audio.spec.ts` run on the `tablet` profile (an iPad on WebKit) in
  CI's browser job, named in the pull request. Touch events differ too: `touch-forgiving.spec.ts` and
  `small-screens.spec.ts` run there as well. What an emulated iPad cannot show (real speakers, the silent switch,
  a real thumb) is in the owner's walk (SE-4), and until then "assumed to pass, not tested".

## Boundaries

- Not built: footsteps, landing and checkpoint sounds (step 14); sound that knows where it is (left and right,
  near and far); lowering music under speech; a playlist or a shuffle; recording; a per-sound slider; sound in a
  game run without the shell beyond what `createAudio` gives; a framework-made "level" (step 6 gives the calls
  and the example reads its own rooms file; the level change that calls them for a game is step 14, part 20); a
  setting for the near miss or its size; a floating stick as the default; a second stick.
- Not changed: `playSound`'s meaning for a game that uses it as today (the test game's music moves to
  `playMusic`, named in the pull request); the three sliders and Mute; music at 30% off play; the manifest's
  `sound` kind; saves, state hashes and replays; the controls file's `format`; a layout a player kept.
- The starter gains nothing (it has no sound and no Sound screen today); the Site's own pages do not change
  beyond the row.
- Budget: S6-1 about 9 hours of builder time across its parts, S6-2 about 3, S6-3 about 1, the slice end about 4
  across its threads. Overrun is twice that. Gauntlet rounds: 3 (Settings), then stop and report.

## Units

| Unit | Repo, lane | Waits on | Owns | Output | Check |
|---|---|---|---|---|---|
| S6-1 | Framework, lane 2 (`packages/core/`, `packages/shell/`, `packages/2d/`) | this spec merged; step 5's slice end done; no owner decision (D1 and D2 are answered) | the files under "Files, S6-1", shared out among five builder threads under "Building S6-1 in parallel" | criteria 1 to 22 | 1 to 22 |
| S6-2 | Examples, lane 2 (root `package.json`) | S6-1 merged and its `preview` packages on npm; D1 | `examples/core/music-and-sounds/`, its harness cases and feature-map rows, the `@automataframework/*` versions | the example | 23 |
| S6-3 | Site, lane 2 (`src/`) | S6-2 merged and on the Examples preview Worker | the row in `src/examples/list.ts` and its test; `tests/docs/feature-map.test.ts` | the row and the check | 24 |
| SE-1 | walk, a fresh thread (Opus 5.5, medium), never a builder | S6-1 to S6-3 merged and green | `audits/<date>-step-6-sound-e2e-walk.md` | every step PASS | 25 |
| SE-2 | design round, a fresh reviewer (Fable 5.2, medium); fixes by the unit's builder | S6-1 to S6-3 merged; runs beside SE-1 | its findings; the fixes in one pull request per repo touched | every screenshot checked, fixes looked at again | 25 |
| SE-3 | screens page (the coordinator) | SE-1 and SE-2 done | one link, grouped by flow, each screen at each size with its name and commit, old beside new | the owner has the link | 25 |
| SE-4 | the owner's walk | SE-3, and every step of SE-1 passing | steps written for the owner (iPad and Mac, sound on, on the preview links): hear the fade between rooms, hear that a burst of stars is not noise, move the Background sound slider, miss a button by a little, let the stick come to the thumb | the owner's word, and the "Approved screens" line | 25 |
| SE-5 | retrospective, a fresh thread (Opus 5.5, medium) | SE-1 and SE-2 each have their audit (`staged-path`, Slice end); it does not wait for SE-3 or SE-4 | `audits/<date>-step-6-sound-retrospective.md`; at most one rule-change pull request (lane 3, the owner's yes) | lessons homed, memory tidied, rules pruned | 25 |

S6-1 is one pull request, S6-2 one, S6-3 one. S6-2 and S6-3 are small and their approach is plain: each builder
writes its own short plan in its pull request body from criteria 23 and 24, following step 5's example
(`save-and-come-back`, Examples #73) and its Site row (Site #169), with its repo's `this-repo` and `verify`
skills. A changed picture in S6-1 goes on the screens page for the owner before that pull request merges
(`visual-check`); SE-3 is the whole slice's page. Step 7 is planned while step 6 wraps up; step 7's build starts
when SE-5's pull request is open, or nothing was learned.

## Building S6-1 in parallel (owner, 2026-12-08 19:48 UTC and card 19:58 UTC: one shared branch)

S6-1 is cut into five parts that own different files, so no two threads write the same file. Each part is a
builder thread (Opus 5.5, medium). The slice ships as one branch and one pull request with one review. The rules
are step 5's, which worked: every part pushes to the one slice branch (the branch of the first thread the
coordinator starts, named in every later brief with the owner's answer of 2026-12-08 19:58 UTC, "All push to one
shared branch", which is each thread's permission to push there, and which the coordinator confirms still stands
for step 6 when it starts the first brief); a part commits only files it owns and names its part first in each
commit's subject ("S6-1b: ..."); before each push it fetches the slice branch and merges it in with a merge
commit, never a rebase or a force-push, and a merge that is not clean means a part wrote a file it does not own:
it stops and tells the coordinator; each part keeps its four live-state lines in its own file,
`docs/superpowers/live/<slice branch>-<part>.md` (a reading of `CLAUDE.md`'s `live/<branch>.md` under the owner's
exception), and deletes it in the commit where it reports. At most 2 parts write at once: the slice lead takes
one of the 3 code-writing places (`gauntlet`).

| Part | Starts | Owns (and nothing else) | Tasks | Its own check before it reports |
|---|---|---|---|---|
| S6-1a, the ground | at once | `packages/shell/tests/parts.ts`, `tests/architecture.test.ts` (D2 as answered); `settings/settings.ts` (the `background` setting); `formats/formats.ts` (the setting's name); `host/host.ts` (the `touchStick` member) with its stand-in line in `make-host/make-host.ts`; `start/api.ts` (the type of `sound()`); every word of the Words table in `packages/shell/messages/en.json` and `es.json`, and the files under `compiled/messages/` their tool makes; core `input/controls.ts` (the `touchStick` key) and its test; `playwright.config.ts` (the three new journeys on `tablet` and `computer`, and core's `audio.spec.ts` on `tablet`, which is WebKit) | S6-1.1 | the architecture test, the line budgets, typecheck, every shell and core unit test as before |
| S6-1b, core sound | at once, beside S6-1a | everything under `packages/core/src/features/audio/` and `packages/core/tests/features/audio/`; `packages/core/src/index.ts`, `browser.ts`; `packages/core/README.md` (sound, and the one line on `touchStick`); the two new cases in `tests/features/context/apart.test.ts` | S6-1.2, S6-1.3, S6-1.4 | core's unit tests and `audio.spec.ts`, typecheck, the budgets |
| S6-1c, shell sound (owns the pull request) | when S6-1a and S6-1b have reported their checks green on the slice branch | `sound/sound.ts` and its test; `start/start.ts`; the test game's `src/game.ts`, `public/automata.json`, `public/screens/sound.json`, `public/sounds/`, and its message files; the journey `sound.spec.ts` and every changed step of an existing journey, with its feature-map rows | S6-1.5, S6-1.6, S6-1.10 | everything in S6-1.10, on the slice branch with all five parts in |
| S6-1d, touch | when S6-1a has reported, beside S6-1c; and D1 answered | everything under `touch-controls/` and its tests; `make-host/make-host.ts` after S6-1a's line; `play/session.ts`; `packages/2d/src/features/run/controls.ts` and its test; the journey `touch-forgiving.spec.ts` with its feature-map rows | S6-1.7, S6-1.8 | its unit tests; its journey on the three profiles; the measures of criteria 13 to 15 |
| S6-1e, small screens | when S6-1c or S6-1d has reported; and D1 answered | `parts/Popups.svelte`, the pop-ups' lines of `theme/classes.ts`, `hud/Hud.svelte`, `screens/Screen.svelte`, `screens/Shell.svelte`; the starter's and the tools' build files that N10 needs and its tools test; the journey `small-screens.spec.ts` with its feature-map rows | S6-1.9 | its journey on the three profiles and the sideways small phone; the measures of criteria 18 and 20 |

- After S6-1a has reported, `make-host/make-host.ts` is S6-1d's; `host/host.ts`, `start/api.ts`, the message
  files, `settings/settings.ts` and `formats/formats.ts` stay S6-1a's, and no later part edits them: a member, a
  word or a setting found missing goes to the coordinator, who has S6-1a's thread add it.
- S6-1b fixes the names S6-1c reads (`playMusic`, `stopMusic`, `playBackground`, `stopBackground`, the
  `background` bus, and what `createAudio().state()` gives: the tracks by bus with their levels, and the count of
  effects playing); this spec fixes them too, so S6-1c can write its journey before S6-1b is in.
- `docs/superpowers/features.md` is the one file three parts add rows to, each at the end of a different
  section, so their lines never meet: S6-1c at the end of "Playing through the shell", S6-1d at the end of
  "Running and drawing a game", S6-1e at the end of "The page around the game". S6-1b's core rows go to S6-1c,
  who adds them with its own.
- The five parts are the owner's choice to build a step with several threads (2026-12-08 19:48 UTC); the
  Gauntlet's lead works inside them and does not cut the unit another way.
- A part that finds it must change a file another part owns stops and tells the coordinator; it does not edit it.
- The coordinator starts S6-1a and S6-1b together, then S6-1c and S6-1d together, then S6-1e when one of those
  reports. S6-1c opens the draft pull request from the slice branch when it starts, and is the one thread that
  marks it ready, answers the review and queues the merge; it also checks that no live-state file is left. Fixes
  after the review go to the part that owns the file. The one reviewer (Fable 5.2, medium) reads the whole pull
  request once, after S6-1c reports with all five parts in.

## The Gauntlet (`gauntlet`; the coordinator fills the two blanks and starts the lead; the slice's first step)

- `[GOAL]`: "Music that fades between tracks and resumes, background sound on its own bus and slider, effects
  that never turn to noise, touch controls that forgive a near miss and can come to the thumb, five small-screen
  faults fixed, and the example `music-and-sounds`, as
  `docs/superpowers/specs/2026-12-09-step-6-sound-design.md` says."
- `[OPTIONAL REFERENCES]`: D3 as answered: the spec's criteria and the mockup,
  https://claude.ai/artifact/5ZS5h1xqmK4P8SCCQkXMb8; no other game.
- The line that travels with the lead: "Stop after 3 rounds and report the bar reached, the evidence and what is
  left."
- The lead (Fable 5.2, medium) only reads. It splits each unit into the smallest pieces that can be judged alone
  and writes each builder's and critic's brief; the coordinator starts them (Opus 5.5, medium) as threads, at
  most 5 at once and 3 writing, the lead among the 3. This spec fixes what each unit and part owns and the
  criteria; how a part is cut finer is the lead's call, inside that part's files only.
- A critic is not the review. Each lane 2 pull request still gets its one fresh reviewer (Fable 5.2, medium)
  after the Gauntlet's last round, and a fix nobody judged never passes. A critic of sound judges by the numbers
  the test API gives (levels, counts, speeds) and by listening where its runtime can; what only ears can judge
  is the owner's walk.

## The shell's parts (D2 as answered; `packages/shell/tests/parts.ts`, counted at 86f838c)

| Part | Features, in layer order | Lines today | After step 6, about | Budget |
|---|---|---|---|---|
| `base` | formats, words, bus, settings | 750 | 756 | 800 |
| `look` | theme | 546 | 546 (the pop-ups' place changes in its own lines; any new class is written in its Svelte file) | 550 |
| `page` | graphics, page, top-bar, press-to-start | 545 with `sound` | 459 | 550 |
| `sound` (new) | sound | 86, in `page` today | 130 | 200 |
| `pieces` | parts, loading, error, host, hud, frame-counter, startup, controls-banner | 1144 | 1150 | 1200 |
| `touch` (new) | touch-controls | 313, in `controls` today | 400 | 450 |
| `controls` | controls-screen | 380 | 380 | 400 |
| `screens` | screens | 804 | 825 | 850 |
| `play` | play, navigate | 646 | 649 | 650 |
| `facade` | make-host | 199 | 202 | 250 |
| `start` | start | 680 | 688 | 700 |

In the layer list of `tests/architecture.test.ts`, `sound` moves from after `page` to after `press-to-start`, so
`page` stays a run of neighbours; the first test's name, which spells the list out, changes with it. That move is
sound: `sound/sound.ts` imports only core and the `Settings` type, and its one importer is `start/start.ts`
(Graphify, `connectSound`; `top-bar.ts` names sound only in a comment and its own icon). `touch-controls` and
`controls-screen` are already neighbours, so their split moves no file. The parts not in the table (`input` 540 of 600, `access` 366 of 450, `saves` 342 of
350, `flow` 239 of 300, `debug` 188 of 350) gain no line and keep their budgets. `play`
has 4 lines of room and criterion 16 is planned at 3: a part that would still pass its budget is a new card
naming the part, never a quiet move of lines. Core goes from 2652 to about 2800 of 3500; `2d` from 796 to about
800 of 1200.

## Reaches (Graphify at 86f838c, which is `main`)

- Core `audio/audio.ts` `createAudio`: its one caller is the shell's `sound/sound.ts` `connectSound`; its tests
  are core's `audio.spec.ts`. `audio/queue.ts` `playSound`: called by the test game (`catchStars`, `music`) and
  `tests/features/context/apart.test.ts`; `takeSounds` by `createAudio().playQueued`. `SoundOptions` is exported
  from `core/src/index.ts`. Outside this repo, Examples call `playSound` in their games (S6-2's builder lists
  them; none changes meaning).
- Shell `sound/sound.ts` `connectSound`: its one caller is `start/start.ts` `begin()` (lines 256 to 266, 324,
  405, 443, 448, 504); `mix` is read by `tests/features/sound/sound.test.ts`. The test API's `gain` and `played`
  (`start/api.ts`) are read by `page.spec.ts`, `access.spec.ts`, `top-bar.spec.ts` and `cues.spec.ts`.
- Shell `settings/settings.ts` `Settings`: read across the shell; a new key reaches `settings.test.ts`,
  `presets.ts` (which lists the keys a preset sets; `background` joins none) and `formats.ts`'s list of settings
  a screen file may name.
- Shell `touch-controls/TouchControls.svelte`: imported only by `screens/Shell.svelte`; it reads `layout.ts`,
  `fade.ts`, `host/host.ts` and `theme/moves.ts`. `layout.ts` is also read by `state.ts` and `screens/List.svelte`
  (`nudge`, `sizeLevel`); `firstPlaces` by `placesFor` in the same file and by `layout.test.ts`.
- Shell `play/session.ts`: its one caller is `begin()`; the picture finger is lines 62 to 73.
- `packages/2d` `run/controls.ts` `readControls`: called by `run/run.ts`; its tests are 2d's run tests.
- `tests/parts.ts` is read by `tests/architecture.test.ts` and `scripts/check-line-budgets.ts`.
- `playwright.config.ts`: the `tablet` and `computer` profiles run fixed lists of shell journeys, so `sound`,
  `touch-forgiving` and `small-screens` are added to both (`small-phone` runs every spec already), and core's `audio.spec.ts` to
  `tablet`. Its readers:
  `scripts/select-browser-tests.ts` and `tests/scripts/select-browser-tests.test.ts`, which must pass as they are.
- The starter template: only if N10's fix is in its build file; then `REVIEW.md`'s lesson applies and the builder
  lists and runs every reader (`scripts/check-line-budgets.ts`, `packages/tools/tests/lib/tools.ts`
  `templateGame`, the tools' `newcomer` journey, `automata check`, the layout test).
- Journeys reached: `page` (criterion 8's music cases there move to `sound.spec.ts` or stay, each named),
  `access`, `top-bar`, `cues`, `settings`, `presets`, `inputs`, `touch-editor`, `layouts`, `menus`, `shell`,
  `look`, `letters`, `episodes`, and the tools' `newcomer` journey. Screens reached: Sound, the menu, pause, win,
  play with the on-screen controls, every screen a pop-up can show over.

## Global constraints

- Owner rules: full words in names; a `2D` or `3D` ending only for a thing with both forms (`position2D` in the
  example; nothing new in core or the shell has two forms); config in `config/`, content in `content/`,
  `screens/` only for screens; examples use Koota and the store, with the top bar and "Click to try"; a mockup
  before any new screen or control is built (D1); no caption unless truly needed (the near miss and the floating
  stick explain nothing on screen); every pull request carries its playable preview link; touch first: each
  touch part is built and shot on the small phone first; plain words a drunk grandma could use; a browser test
  taps a key (down and up) and never holds one across frames on a screen (the lesson of #170).
- No new dependency in any package.
- Patterns, named in each pull request and in the example's README; one that does not fit is dropped with a line
  saying why, never forced in:
  - **Design:** **Facade** (`createAudio` over Web Audio; the shell's `connectSound` over the sliders);
    **Observer** (the mixer hears the settings store); **State** (the director's track: silent, fading in,
    playing, fading out); **Strategy** in its small form (`fixed` or `floating` for the stick, picked by the
    controls file); **dependency injection** (the clock and the random the director and the voices are given).
  - **Architecture:** **event-driven** (a game's step only asks; the page plays); **ports and adapters** (the
    director and the voices are pure and know no Web Audio; `createAudio` is the adapter); **layered** (the
    shell's parts; core knows nothing of sliders); **validation at the boundary** (`touchStick` in the controls
    schema; a sound id checked once where it is played).
  - **Game** (gameprogrammingpatterns.com): **Event Queue** (the asks, bounded, taken once a frame, and its
    chapter's own cure for the same sound asked twice in a frame: criterion 6); **Service Locator** (the game's
    own context finds its list, so two games on a page share nothing); **Object Pool** in its small form (the 16
    voices, the oldest given up first); **Update Method** (the list is played once a frame).
- Pure logic lives in `.ts` files with unit tests; Svelte files draw. One job per file.
- A change does not edit its own check: a changed or deleted journey step is named, with why, in the pull request.

## Files, S6-1 (line counts are estimates of what is added)

| File | Part | Change | Lines |
|---|---|---|---|
| `packages/shell/tests/parts.ts`, `tests/architecture.test.ts` | a | the parts and the layer order above (D2), and the first test's name | 12 |
| `packages/shell/src/features/settings/settings.ts`, `formats/formats.ts` | a | the `background` setting (0 to 100, 70) and its name for screen files | 4 |
| `packages/shell/src/features/host/host.ts`, `make-host/make-host.ts`, `start/api.ts` | a | `touchStick` on `Host` with a `'fixed'` stand-in; the type of the test API's `sound()` | 6 |
| `packages/shell/messages/en.json`, `es.json`, `compiled/messages/` | a | the words below | data |
| `packages/core/src/features/input/controls.ts` | a | `touchStick: 'fixed' | 'floating'`, optional, in the type and the schema | 4 |
| `playwright.config.ts` | a | `sound`, `touch-forgiving` and `small-screens` join the `tablet` and `computer` lists; `**/core/tests/features/audio/audio.spec.ts` joins `tablet`'s `testMatch`, so core's sound runs on WebKit (today it runs on `small-phone` only) | 3 |
| `packages/core/src/features/audio/queue.ts` | b | `playMusic`, `stopMusic`, `playBackground`, `stopBackground`; the `background` bus and `pitch` in `SoundOptions`; one bounded list of asks | 25 |
| `packages/core/src/features/audio/director.ts` (new) | b | the tracks of one bus: what plays, the fade's levels at a time, where each track stopped | 55 |
| `packages/core/src/features/audio/voices.ts` (new) | b | the 16, the 0.1 s gap, the speed of each copy | 35 |
| `packages/core/src/features/audio/audio.ts` | b | the third bus; carries out the director and the voices (gain ramps, `playbackRate`, start offsets); asks before the first press; one warning per missing id; `state()` | 45 |
| `packages/core/src/index.ts`, `README.md` | b | the four new calls exported; the README's sound section and the `touchStick` line | 4, words |
| `packages/shell/src/features/sound/sound.ts` | c | the background bus in `mix` and `apply`; `state()` handed on | 12 |
| `packages/shell/src/features/start/start.ts` | c | `setup.api.sound` | 2 |
| the test game's `src/game.ts`, `public/automata.json`, `public/screens/sound.json`, `public/sounds/`, messages | c | music by `playMusic`, asked every step from the episode the state is in (not only at tick 0, so a load plays the right track), a second track on episode 2 and a background sound, each a small file made by a script kept beside them; the Background sound slider | data, 8 |
| `packages/shell/src/features/touch-controls/nearest.ts` (new) | d | `controlMeant(point, controls)`: the control a finger means, or none | 25 |
| `packages/shell/src/features/touch-controls/floating.ts` (new) | d | whether a point is the stick's to take, and where the stick then sits | 25 |
| `packages/shell/src/features/touch-controls/layout.ts` | d | starting places that never overlap (criterion 15) | 5 |
| `packages/shell/src/features/touch-controls/TouchControls.svelte` | d | one listener for fingers that miss; the stick drawn where it floats and its slide home | 30 |
| `packages/shell/src/features/make-host/make-host.ts` | d | `touchStick` from the controls file | 3 |
| `packages/shell/src/features/play/session.ts` | d | the picture finger remembers its `pointerId` (criterion 16) | 3 |
| `packages/2d/src/features/run/controls.ts` | d | the same, with `pointercancel` and `blur` (criterion 17) | 4 |
| `packages/shell/src/features/parts/Popups.svelte`, `theme/classes.ts` | e | pop-ups at the bottom middle, clear of Back and the controls | 0 to 6 |
| `packages/shell/src/features/hud/Hud.svelte` | e | the pause button's word | 0 |
| `packages/shell/src/features/screens/Screen.svelte`, `Shell.svelte` | e | two to a row when one column does not fit; Left and Right within a row | 21 |
| the build file N10 needs (found by its builder: where a game's build minifies the debug chunks) | e | the licence line is kept | about 3 |

## Words (the builder keeps the message files' own spelling and adds any small word in the same plain style)

| Use | Name | English | Spanish |
|---|---|---|---|
| The new slider | `background` | Background sound | Sonido de fondo |
| The HUD's pause button, read aloud | `pause` | Pause | Pausa |

The example's own words (English, as step 5's example has): its name "Music and sounds", its goal line "Walk
between the rooms and listen. Collect stars.", "Stars", "Garden", "Cave".

## Review focus

- Nothing of sound reaches the game's state, a hash, a save or a replay (criterion 7's test).
- The director and the voices are pure: no Web Audio, no `Date`, no `Math.random` in them.
- A fade never jumps: a change mid-fade starts from the levels as they are (criterion 1).
- Music and background are never stopped to make room for an effect (criterion 5).
- A near miss never steals a press meant for something else, and is never also the picture finger (13, 14).
- A kept layout is not moved by the new starting places (15).
- The parts table and the layer list agree; `sound` moved in the list with no change of its own in that commit.
- Every changed or removed journey step is named in the pull request; every changed picture is on the screens
  page; the `tablet` (WebKit) run of each new journey is named.

## Plan, S6-1 (test first; each task ends with its checks run through `check.mjs` and a commit with `Checked:`)

- [ ] **S6-1.1 The ground (a).** Change `parts.ts` and the layer list as D2 is answered, moving nothing else.
  Add the `background` setting with its unit cases (default 70; 0 and 100 kept; 101 and "loud" refused) and its
  name in `formats.ts`; `touchStick` on `Host` and in the controls schema with its cases (absent reads fixed;
  `"floating"` kept; `"wobbly"` named with its file and line); the words; the three journeys in the two profile
  lists and core's `audio.spec.ts` in `tablet`'s (it passes there as it is today, before S6-1b adds to it; if a
  case of today's fails on WebKit, that is a finding told to the coordinator, not a test to loosen). Check: the architecture test, `bun scripts/check-line-budgets.ts`, typecheck, and every shell and core
  unit test as before.
- [ ] **S6-1.2 The director (b).** Unit tests first in `packages/core/tests/features/audio/director.test.ts`,
  with an injected clock: criteria 1, 2 and 3's cases, a stop, a change mid-fade, two buses apart. Then
  `director.ts`.
- [ ] **S6-1.3 The voices (b).** Unit tests first (`voices.test.ts`), with an injected clock and a seeded
  random: criteria 5, 6 and 7's cases; loops and tracks never counted. Then `voices.ts`.
- [ ] **S6-1.4 The adapter (b).** `queue.ts`'s new asks with their cases in `queue.test.ts` and `apart.test.ts`;
  the state-hash test of criterion 7. Then `audio.ts`: the third bus, the ramps, the speeds, the asks kept until
  the first press, the warning, `state()`. `audio.spec.ts` gains criterion 8's node reads and criteria 10 and
  11, on Chromium and WebKit. The README.
- [ ] **S6-1.5 The outer journey, failing (c).** New `packages/shell/tests/journeys/sound.spec.ts` with its
  feature-map rows: criteria 8 and 9, the edge cases (hidden mid-fade, a late sound, a failed track, offline),
  criterion 12's time, and criterion 9's short-box case (640 by 360, the game's box 212 px tall). It may be
  written before S6-1b is in, against the names this spec fixes. Confirm each fails because the part is not
  there.
- [ ] **S6-1.6 The shell's mixer and the test game (c).** `mix`'s unit cases first (the background share, 30%
  off play, mute, hidden). Then `sound.ts`, `start.ts`, the test game's tracks, its second episode's music, its
  background sound and its slider. Existing journey steps that change are listed with why.
- [ ] **S6-1.7 A near miss, and the fingers (d).** Unit tests first for `nearest.ts` (criterion 13's cases) and
  `firstPlaces` (criterion 15's). Then the listener in `TouchControls.svelte`; the journey
  `touch-forgiving.spec.ts` for 13, 15 and 16; 2d's test and fix for 17. Small phone first.
- [ ] **S6-1.8 The stick that comes to the thumb (d).** Unit tests first for `floating.ts`. Then the drawing, the
  slide home, `make-host.ts`; the journey for criterion 14 with a controls file that says `"floating"` (the test
  game's own file stays fixed; the journey hands the page a copy with the key).
- [ ] **S6-1.9 Small screens (e).** The journey `small-screens.spec.ts` first, failing: criteria 18, 19 and 20
  on the three sizes and the sideways small phone, and 18 and 20 in the short box (640 by 360, the game's box
  212 px tall) with E2's pause screen under the can't-keep-saves notice. Then the pop-ups' place, the pause word, the paired buttons
  and their arrows. Then N10: the tools test first, failing, then the fix.
- [ ] **S6-1.10 Finish (c).** All three new journeys pass on the device matrix; the journeys under "Reaches"
  pass; `verify` drives new game, the second episode's fade, pause, the Sound screen and its new slider, then on
  the small phone a near miss and a two-finger walk; shots of the Sound screen, the menu on the sideways small
  phone, play with the notice and the on-screen controls at the three sizes for the screens page, and play
  0.5 s and 3.5 s apart; lint, typecheck, unit tests, budgets; the pull request body (Lane, Acceptance
  criteria, Reaches, patterns, changed journey steps, the `tablet` WebKit runs named); the review.

## Calls made in writing (each is the planner's, and the owner may overrule any)

- "Each level names its music" is shown by the example's own rooms file and one system. The framework has no
  level of its own until step 14, so step 6 gives the calls a level change will make and builds no level.
- Background sound fades over the same 1.5 s as music, and is 30% under a menu, as music is.
- Pitch variety is on for every effect by a little (5% either way) and a game turns it off per sound; the number
  is small enough that a tune of single notes still sounds right.
- The 0.1 s gap drops the second ask; it does not delay it.
- Effects asked for before the first press are dropped; music and background wait for it.
- The near miss reaches half a control's width past its edge, the same for a stick and a button, and has no
  setting. The floating stick takes the whole half of the box its home is in.
- The stick stays fixed unless a game asks for floating, so no game built today changes under its player; the
  new example asks for floating.
- The notice goes to the bottom middle for every pop-up, not only the slow-phone one, so there is one place.
- The second track the test game needs comes from its second episode, which it already has, so no new screen or
  level is made for the test.

## Self-review

- Every queue row is covered: 6 (criteria 23, 24), 6-t (1 to 9), 6-q (13, 14), 3-s, 4-p1 and PG-f N11 (18), PG-f
  P1 (19), PG-f N10 (21), 4-m (20, with design round E2 and the 212 px box), 4-o (15), 4-h1 (17), 4-h2 (16), the Site's feature-map row (24), and the
  slice end (25).
- Every criterion names a check a program can run; 9, 18 and 20 also give the reviewer pictures; 25 names files.
- No part owns a file another owns; the three repos do not share a file.
- The four edge cases each have a test, named under "Edge cases".
- Plan audit round 1 (`audits/2026-12-09-step-6-sound-1-plan-audit.md`, FAIL at efc7d5d): I1 is answered in
  S6-1a's row, the Files table, task S6-1.1 and Reaches (core's `audio.spec.ts` joins the `tablet` list); I2
  under "Building S6-1 in parallel" (a section of `features.md` for each part); I3 in criteria 2, 8 and 23 and
  the test game's row (music is asked every step from the state). N1 is under "The shell's parts", N2 under
  "Building S6-1 in parallel", N3 in criterion 17; N4 is done before this pull request merges.
- Plan audit round 3 (`audits/2026-12-09-step-6-sound-3-plan-audit.md`, FAIL at e683008, after `main` brought in
  step 5's retrospective rules): J1 is answered in SE-5's row, the line under the Units table and queue row 6-r
  (the retrospective begins once the walk and the design round have audits; only step 7's build waits); J2 in
  criteria 9, 18 and 20, the smallest-phone edge case, tasks S6-1.5 and S6-1.9 and the 4-m line above (the
  212 px box and E2).
- Open: none. D1 answered 2026-12-09 02:13 UTC (build it as drawn), D2 02:22 UTC (split the two parts), D3
  02:22 UTC (the plan's checks and the mockup). Nothing waits on the owner.
