# Roadmap step 10c: fill the whole screen, one safe box, and touch buttons from the corners

> **For agentic workers:** REQUIRED SUB-SKILL: use superpowers:executing-plans to carry out the plan task by task.
> Steps use checkbox (`- [ ]`) syntax for tracking. Where superpowers and the repo's rules differ, the rules win.

This spec is a doc (lane 1) and merges on green once its plan audit passes. The slice is built the kit's way: the
Gauntlet loop first, the slice end last. The build is three units, one pull request each, in three repos, then five
slice-end units (table under "Units"). Staged because the units wait on each other and because every screen's
picture changes. Spec and plan: this plan session, Fable 5.2, medium. Plan audit: Opus 5.5, medium, a fresh thread.
Slice lead: Fable 5.2, medium. Builders, fixes and critics: Opus 5.5, medium. The one review of each lane 2 unit:
Fable 5.2, medium. The owner's 2026-12-01 17:21 UTC rule covers the merges. The owner moved this step ahead of step
10a on 2026-12-16 02:56 UTC ("we want to have it where it fills the entire screen, should we bump that up to happen
before now? I'm looking at the small phone view"): step 10a's build waits on S10c-1 merged, and this step no longer
waits on step 10b. Its build starts once step 10's retrospective pull request (row 10-r) is open, or nothing was
learned, and the slice lead reads that retrospective's audit and carries any lesson that bites.

Sources: `docs/superpowers/queue.md` row 10c and its note "Screen fill" (owner, 2026-12-09 06:15 UTC: "Safe area+
expand, add to roadmap"), rows 4-m, 5-y and 6-x; the owner's words of 2026-12-16 02:45 UTC (touch is first-class:
design for a phone's touch screen first), 02:56 UTC (above) and 02:58 UTC ("we need to design this around multiple
action buttons, look up genshin impact and the like to see how many they usually have up at once; that's part of why
the context sensitive ui is important"); step 10a's mockup, https://claude.ai/artifact/7ytoGS2FdjPYxkGLvirs3T, whose
"Open" button and list this step gives a place to; `owner-rules.md`; `REVIEW.md`; the Lessons in `history.md`; the
skills `staged-path`, `gauntlet`, `build`, `review`, `visual-check`, `release`; step 10's spec as the model. Read at
`main` 88500c8, 2026-12-16T03:08Z. Graphify's index is at 0324279 (built 02:46 UTC), so its answers are used for the
symbols it names and every reader below was also found by a search of the files, named.

What big phone games do (looked up 2026-12-16; third-party guides, no official layout page): Genshin Impact keeps a
stick on the left and five action buttons by the right thumb (attack, the biggest, with skill, burst, jump and sprint
around it), and things in reach show as a short list beside them, only while they are in reach. Sources:
https://www.touchtapplay.com/genshin-impact-mobile-controls-and-settings/ and
https://game8.co/games/Genshin-Impact/archives/297508.

**Goal:** a game fills the screen it is on, on every device, sideways and upright, with no black bars and nothing
stretched, and everything a player reads or presses sits in one safe box, measured from the real edges.

**What is already there (not rebuilt):** the canvas shown as big as its box lets it be while keeping its shape
(`packages/2d/src/features/stage/stage.ts` `fit`, `renderer/fit.ts` `fitScale`); whole-number growth for pixel art;
the draw resolution that follows the size shown (`setResolution`, the graphics setting's cap); the HUD, the touch
controls, the pop-ups and the replay's parts each kept clear of a notch by their own `env(safe-area-inset-*)` (thirteen
lines in `hud.css`, `replay.css` and `theme/classes.ts`); "Turn your phone sideways" (`page/sideways.ts`); the
touch controls (one stick and up to four buttons, placed by shares of their box, three sets of first places, a layout
editor that moves and resizes them on a grid, near misses, the floating stick, the fade); the pop-ups that find room
between the controls (`parts/place.ts` `popupsPlace`); the top bar and the controls strip around an example.

What is missing: a box of another shape than the game gets black bars (the sideways small phone shows a 377 px game
in a 640 px box; an upright phone shows a 203 px strip). A game cannot show more of its world. The controls are
placed by shares, so a wider screen pulls them away from the thumbs. Four buttons is the most. Three files each
repeat the notch's rule. A game cannot say it has no more to show.

**Architecture:** the game's `size` becomes the part always seen. One pure rule (`viewOf`) turns a box, the part of
it to keep clear and the game's size into a scale, where the canvas sits and what the game sees; the stage applies
it, so `run` and the shell fill a screen the same way (DRY). What fills an axis that may not grow is a second
Strategy of the same rule (a soft copy of the game). The shell gets one safe box: four CSS variables and one store,
set in one file, which every part reads. A touch control's place is measured from a bottom corner of the safe box.
The game's update never reads any of it, so saves, replays and state hashes do not move.

**Tech stack:** as today. No package gains a dependency.

## Product decisions

- **D1, the look: answered 2026-12-16 03:16 UTC. The owner chose "Yes, as drawn" on the card "Build step 10c, fill
  the whole screen, as drawn in the mockup?" (asked 03:04 UTC; the other answers were "Yes, but keep four buttons"
  and "Change something"): build it as drawn, six buttons included.** The mockup,
  https://claude.ai/artifact/7LxZP4jjGxju16EtWXGcZj (source `/mnt/project-files/step-10c-mockup/index.html`), draws
  four boards at four sizes (small phone 360 by 640, the same phone sideways at 640 by 360 with the example's 212 px
  game box, tablet 810 by 1080, computer 1280 by 720; a game on its own on a phone of 780 by 360 with its notch): 1
  an example on the site today and with this step; 2 a game on its own with the safe box, the stick from the bottom
  left corner, 2, 4 or 6 buttons from the bottom right and step 10a's "Open" button beside them; 3 a phone held
  upright, with the part always seen above the buttons, and the turn question for a game that says wide only; 4 edge
  fill. Every owner decision of this step is answered; the build waits on none.
- Settled by the owner, not reopened: safe area plus expand (2026-12-09 06:15 UTC); fill every device sideways,
  upright optional but highly preferred; the HUD to the real edges; an edge-fill fallback; never stretch; touch
  first; several action buttons at once, with buttons that show only when they matter (2026-12-16 02:58 UTC); the
  core examples go live together after steps 10a to 10c (2026-12-09 16:08 UTC).

## Outcome

A player opens a game on a phone held sideways and the picture runs to every edge, under the notch too. The part the
game was made for is whole in the middle, and there is a little more world each side. The hearts sit in the top left
of the safe box and the pause button in its top right, the stick is a thumb's reach from the bottom left corner and
the action buttons, one big and up to five smaller, a thumb's reach from the bottom right, at the same distances on a
small phone, a long phone and a tablet. They turn the phone upright: the game still plays, with the part always seen
above the buttons, more sky above it and more ground below. A puzzle that is one fixed screen keeps its shape and the
space around it is a soft, darker copy of its own picture. On the examples site the small phone view is a game that
fills its frame, not a strip.

## Acceptance criteria (the stop condition; each is a test, a measured number, or a picture the reviewer reads)

Unit S10c-1, Framework. Part a, the picture (`packages/core`, `packages/2d`, `packages/tools`, the starter):

1. **The rule.** `viewOf({ box, keep, size, grows, wholeSteps })` in `packages/2d/src/features/renderer/fit.ts` is
   pure and gives `{ scale, canvas, view }`. `box` is the width and height of the place the game is shown in, `keep`
   the left, top, width and height inside it that the part always seen must fit in, `size` the game's size, `grows`
   one of `both`, `wider`, `taller`, `none`, `wholeSteps` true for pixel art. `scale` is the most at which `size`
   fits in `keep` (one number for both ways, so nothing is ever stretched), a whole number when `wholeSteps` and it is
   1 or more. `canvas` is where the canvas is shown, in the box's pixels: along a way that grows it covers the whole
   box; along one that does not it is the part always seen, centred in `keep`. `view` is `{ left, top, right, bottom
   }` in the game's own pixels, with the part always seen at 0, 0 to `size`: `left` and `top` are 0 or less, `right`
   and `bottom` are `size` or more, whole numbers, rounded out. `fit.test.ts`: one table row for each screen of the
   mockup (sideways and upright, with and without a notch's `keep`, and the 212 px box), for each `grows`, and for pixel
   art; a property case (fixed seed, 500 random boxes and keeps) holds: the part always seen is whole inside `keep`;
   one scale both ways; the canvas covers the box along every way that grows; `view` holds the part always seen;
   `fitScale` gives the same scale as before for a box of the game's own shape.
2. **The stage shows it.** `openStage2D(...).fit(width, height, keep?)` applies `viewOf`: the canvas is placed and
   sized by `canvas`, the renderer draws `view`'s width by height of the game's pixels, and everything a game draws
   is moved so that 0, 0 is still the top left of the part always seen. A game that draws nothing new looks, inside
   the part always seen, exactly as it did. `view2D()` (new, exported from `@automataframework/2d`) gives `view`;
   `screenSize()` still gives the game's own size. `pointAt` gives the game's pixel under a point of the page,
   outside the part always seen too (negative, or past `size`). The renderer is resized only when `view` or the
   resolution changes (a spy counts no resize over 60 frames in a box that does not change). `manifest.grows` and the
   theme's `pixelArt` are read by the stage's caller, as `pixelArt` is today. `run` (a game with no shell) fills its
   window the same way, with the whole window as `keep`. Unit tests in `packages/2d/tests/features/stage/`; the
   journey of criterion 7 is the outer check.
3. **Edge fill.** Where a way does not grow and the box has room left that way, the stage puts one more canvas
   behind the game's, covering the box: a copy of the game's picture, 64 px wide, drawn again at most 4 times a
   second in the same task as the frame it copies, shown soft and darker by CSS (a blur and 70% brightness), scaled
   to cover with one scale both ways. It is never black and never the game stretched: where the game's canvas cannot
   be read (reading throws, or reads back clear), the fill is the game's own background colour. A game that grows
   both ways never makes that canvas. `tests/features/stage/edge.test.ts` with a fake canvas; journey case in
   criterion 7.
4. **A game says how it grows.** `automata.json` takes `"grows"`: `"both"` (the default when left out), `"wider"`,
   `"taller"` or `"none"`, next to `size` (`packages/core/src/features/content/manifest.ts`). `automata check` names
   a wrong value in plain words with its fix, through step 9's one table of words. Core's README says what `size`
   now means (the part always seen whole on every screen), what `grows` does and that a game's update must not read
   the view. The starter says nothing (so it grows both ways), draws its background and ground across `view2D()`,
   and its page has `viewport-fit=cover`; `fresh-agent/` still builds a game from it.
5. **The game's rules do not see the screen.** `view2D()` and `screenSize()` throw the renderer's own "Drawing has
   not started" error when read with no renderer, as today, so a headless check of a replay fails loudly if a game's
   update reads them. A state's JSON, its hash, a save file and a `Play` are byte for byte what they were; the test
   game's recorded replay plays to the same hash on a 640 by 360, a 780 by 360 and a 360 by 640 box (a journey reads
   the three hashes).

Unit S10c-1. Part b, the safe box (`packages/shell`):

6. **One safe box.** A new feature, `safe-box/`, sets four variables on the shell's root, `--safe-top`,
   `--safe-right`, `--safe-bottom` and `--safe-left`, and keeps a store, `safeBox`, of the safe box's left, top, width
   and height in the game box's pixels, measured again when the box changes size. Each variable is
   `var(--automata-safe-top, env(safe-area-inset-top, 0px))` and so on when the game's box is the page itself, and 0
   when the game sits in part of a page. A side of the game's box that the top bar or the controls strip covers is 0
   too, since the bar or the strip is what meets that edge (an example held upright on a phone with a notch does not
   lose the notch's room twice; case 1 measures it with the top bar and the strip on). The four `--automata-safe-*` names are the page's way to say them (a
   wrapped app, a test). The HUD, the touch controls, the pop-ups and the replay's parts read the variables; the
   stage's `keep` and `popupsPlace`'s `stage` read the store. A unit test finds `safe-area-inset` in exactly one
   file under `packages/shell/src`. Journey `fill-the-screen.spec.ts`, case 1, at 780 by 360 with a 47 px left and
   right and a 21 px bottom inset, and at 360 by 780 with 47 px on top and 34 px below: every HUD chip, the pause
   button, each touch control, a pop-up and the replay's buttons are whole inside the safe box, by their measured
   boxes; the canvas's box is the page's.
7. **No bars.** On the device matrix, each profile sideways and upright, the test game (which grows both ways and
   draws across `view2D()`): the canvas's box is the game box's, to the pixel; the part always seen is whole inside
   the safe box (read from the test API, which gains `view()`: the scale, the canvas's box and the view); the four
   corners of the game box are the game's sky or ground colour, never black; a thing the game draws at 0, 0 is at
   the top left of the part always seen. With the test game served as `"grows": "none"`: the canvas keeps the game's
   shape to the pixel, and the four corners are neither black nor the game's sharp picture (criterion 3). With
   `"wider"` on an upright phone: more above and below is edge fill, and the sides have no fill. With a pixel-art
   theme: the scale is a whole number and the canvas still covers the box. Case 2 of the journey, on all three
   profiles.
8. **The parts around the game.** The top bar and the controls strip keep their heights and the game fills what is
   between them (`layoutOf` unchanged). With a replay open the picture fills the room above the replay's bar and the
   bar keeps its place under it (`watch/watch.ts` `fitAboveBar`; `replay.spec.ts` passes, its changed steps named).
   A save's picture is the part always seen, not the whole canvas: `takePicture` is given that part's place in the
   canvas, and a save made on a wide screen and one made on a 16 by 9 screen give pictures that differ by under 2%
   of pixels (a unit case with a drawn fake, and `save-cards.spec.ts` unchanged). A saved video keeps the screen's
   own shape (not changed here).
9. **Turning the phone.** "Turn your phone sideways" is asked only when the game does not grow taller (`grows` is
   `wider` or `none`), is wider than tall, the touch screen is held upright and the page file has not turned the
   question off: `needsTurning` takes `grows`. A game that grows taller is never asked. "Play upright anyway" then
   plays with edge fill above and below. `sideways.test.ts` has a row for each `grows`; `page.spec.ts` criterion 10
   runs with the test game served as `"wider"`, the step named in the pull request.

Unit S10c-1. Part c, the touch controls (`packages/shell`):

10. **From the corners.** A place is `{ from: 'left' | 'right', across, up, size }`: the middle of the control,
    `across` px in from that side of the safe box and `up` px up from its bottom; changing one control's size in
    the editor moves nothing. Settings keep that form; a kept layout in the old form (shares) is not a place any more, so
    it is dropped as any wrong setting is and the first places are used (`settings.test.ts`). On 640 by 360, 780 by
    360 with its notch and 1680 by 720, the stick's middle and each button's middle are the same number of pixels
    from their corner of the safe box, to the pixel (journey case 3). A control is always whole inside the safe box
    (a place too far in is held at the edge, as today).
11. **First places.** `firstPlaces(actions, shape)` gives the stick from the left corner and the buttons from the
    right, for a box held upright, one held sideways and a sideways box 260 px tall or less, as board 2 draws them:
    the first button is the main one, low in the corner; the others sit around it. With one or two buttons both are
    size 1 (80 px), as today. From three buttons the main one is size 1 and the others size 0.75 (60 px), which is
    over 44 px. The stick is as today (104 px at size 1, the smaller size in a short box). The places are one table
    in `touch-places/places.ts`, laid out as boards 2 and 3 draw them and adjusted so that criterion 12 holds: the
    test decides the numbers, not the drawing.
12. **They never meet, at any size a player can reach.** Three pure rules in `touch-places/places.ts`, and one test
    over all of them (today's `layout.test.ts:76`, "at every box and size (4-o)", moved and widened, never
    narrowed):
    - **Grow as one.** `grown(places, levels)` moves every control up or down that many of the four sizes (0.75, 1,
      1.25, 1.5; held at the ends) and multiplies every `across` and `up` by how much the biggest control grew, so a
      layout grows and shrinks around its corners and keeps its shape. "Help with buttons" (the `buttons` preset,
      `access/presets.ts`) is `grown` by the number of levels that takes the biggest control to 1.5: with one or two
      buttons every control is 1.5, as today; from three the main button is 1.5 and the others 1.25, so the main
      one stays the bigger. Turned off, the preset puts back what it replaced, as today.
    - **Shown at the biggest size that fits.** `shown(places, box, pause)` is what is drawn, in play and in the
      editor: the kept places if every control is whole in the safe box and 8 px or more from every other and from
      the pause button; else the same places `grown` by minus one level, then minus two, down to every control at
      0.75; if they still meet there, the kept places as they are (a layout a player made that way by hand). The
      kept layout is never changed by this, so a bigger screen shows it bigger again.
    - **The first places hold everywhere.** As they come (criterion 11), for one to six buttons with a stick, at
      every box of the test's list (which gains 780 by 339 and 360 by 699, the safe boxes of board 2, and 1680 by
      720), each control is 8 px or more from every other, from the safe box's edges and from the pause button,
      with no exception, the short box with six buttons too.
    The test then runs every size a player can reach: the first places `grown` by minus one, one and two levels,
    and with the preset on, each passed through `shown`, for every count and box: nothing ever meets and no control
    is under 44 px. And the bigger sizes are really shown, not quietly held small: for one to four buttons, every
    level is shown as asked on every box but a short box with four buttons (today's cover, and today's one
    exception, kept); for five and six buttons the biggest level is shown as asked on every sideways box 339 px
    tall or more; the cases where a size is held smaller are one written list in the test, each with the size shown
    instead. `touch-forgiving.spec.ts` case 15 measures the first places on the real page with six buttons, in the
    212 px box too, with a pop-up showing: the pop-up meets no control. `presets.spec.ts` gains a case with six
    buttons and "Help with buttons" on: on the small phone upright and in the 212 px box no two controls meet and
    each is 44 px or more; on the small phone sideways the main button is 120 px and the others 100 px; turned off,
    every control is back where and how big it was.
13. **Six buttons.** `touchActions` gives the first stick and the first six buttons of the controls file (it was
    four). The test game's controls file gains buttons up to six, behind a fixture, so the journeys that count four
    are unchanged; the new cases use six.
14. **Upright, the game sits above the thumbs.** On a touch screen held upright (a coarse pointer, or `?touch`), the
    stage's `keep` is the safe box less the room the touch controls take at the bottom (the highest control's top,
    plus 8 px), whenever the part always seen still fits at the same scale; otherwise `keep` is the safe box.
    `thumbRoom(controls, safeBox)` is pure, with a unit table. Journey case 4, small phone and tablet upright: no
    touch control's box meets the part always seen; on a sideways phone `keep` is the safe box.
15. **Words on the buttons.** A touch button shows its whole word when the word fits on one line inside the ring at
    the player's text size, and its first letter when it does not; the whole word is always what a screen reader
    hears. Journey case 5: "Jump" shows whole at Normal text, and a twelve-letter word shows its first letter, in
    English and Spanish, with the dyslexia-friendly letters too.
16. **The editor.** The layout editor moves a control on an 8 px grid measured from the control's corner; dragging
    it past the middle of the safe box makes it a control of the other side; the four move buttons move it 8 px;
    Save, Cancel and the reset work as today; turning the phone with the editor open keeps the draft, and every
    control is still whole inside the safe box after the turn. `touch-editor.spec.ts` cases 14 and 15, their changed
    steps named, and one new case for the turn.
17. **It fits where it is tightest.** In a real example's 212 px box (640 by 360) with six buttons, at Normal and
    Bigger text 2, with the dyslexia-friendly letters, in English and Spanish: the HUD's chips, the pause button, the
    stick, the six buttons, a pop-up and the strip's hint are each whole inside the box that clips them, no word cut
    or broken mid-word, no two controls overlapping. Measured by the journey that shoots it; the pictures go on the
    screens page.
18. **The quality bar.** No new shell word. Every existing journey passes on the device matrix with no step changed
    except those named, with why (they move because the picture and the places moved: the spec is the approved
    change). Lint, typecheck, unit tests and line budgets pass. `features.md` has a row for each new journey case.
    The test game on the `small-phone` profile holds 30 frames a second or more, and its median frame time before
    and after this change is named in the body (a number to read, not a test). A game that grows both ways does no
    edge-fill work (a spy: no second canvas, no copy).

Unit S10c-2, Examples:

19. Every example in `examples/core/` fills its frame on the three sizes, sideways and upright, with no black at any
    corner of its game box: each either draws its background across `view2D()` or says how it grows in its
    `automata.json`, the choice named per example in the pull request. A new example, `examples/core/wide-world`, is
    a small game on the framework's own stack (the square and the stars are Koota entities; the stars collected are
    in the store and on the HUD): a world wider and taller than any screen, a camera that keeps the square inside the
    part always seen, a stick, Jump, and a second button, "Lines", that draws a dashed line around the part always
    seen (drawn by the game from `screenSize()` and `view2D()`), so a visitor who turns the phone or pulls the window
    sees what stays and what is added. Top bar, "Click to try", controls strip, six languages for its own words. Its
    README says what it shows, what `size` and `grows` mean, how to draw across the view, why a game's update never
    reads it, and its patterns, in the form of step 10's. Harness cases, each a row in the Examples feature map, on
    the three sizes: play is seen 0.5 s and 3.5 s apart and the square moved; sideways and upright the canvas fills
    the box and the four corners are not black; "Lines" shows a box of the game's own shape that is whole on screen,
    by touch, keys and a pad; in the 212 px box no control meets another; the same replay gives the same state hash
    on two box shapes. The pin moves to the `preview` packages S10c-1 published and every example's cases run. The
    pull request has its playable preview link.

Unit S10c-3, Site:

20. The example's frame drops its fixed 16 by 9 game: under 722 px of column it is as tall as the 16 by 9 game with
    its bar and strip or 80% of the screen's height, whichever is more, and never taller than the screen; from 722
    px it is as today, and never taller than the screen. On the small phone upright the game's box is 360 px tall or
    more; on the small phone sideways the game fills the 640 px width of its 212 px box (rows 4-m and 5-y measured
    again, and the Site's held row "Small phone: the examples frame" closed by this); on the computer the frame's
    height is what it was. The examples list has a row for `wide-world` after step 10's, shown as that row is (in
    preview builds only until the core batch goes live). Tests: the frame's and the canvas's measured boxes on the
    three sizes and sideways; the row is there and its frame loads.

The slice end (units SE-1 to SE-5):

21. As step 10's criterion 11: the walk's audit has one line per step of every journey the slice added or changed,
    each PASS with its evidence at a named commit, with a touch-only, a keyboard-only and a pad-only walk of the
    example sideways and upright; the design round's reviewer looked at every screenshot of the changed screens at
    the three sizes, sideways and upright, with the notch's insets and in the 212 px box, and its Important findings
    are fixed and looked at again; the owner got one screens page link and the steps for their own walk, and their
    approval of each changed picture is a line under "Approved screens" in `history.md`; the retrospective's audit
    names every loop and each lesson's home, or says nothing was learned.

## Edge cases (`build`'s quality bar; each is settled by a test or a run, never by reading the code)

- **The person leaves mid-request.** Here the request is a turn of the phone or a pull of the window. A turn while
  the files still load: the loading screen covers the box, and the first frame shown already fills it (journey: the
  files held 2 s, the viewport turned at 1 s, the canvas's box read at the first frame). A turn with the layout
  editor open keeps the draft (criterion 16). A turn mid-press: a held stick is let go once and never keeps walking
  (the journey holds the stick, turns, and reads the square's place two frames apart). Closing the page stores
  nothing new: no setting is written by a turn or a resize (a spy on the store).
- **A slow or failed network.** Filling the screen reads nothing from the network. With every file slow, the
  loading screen fills the box and the safe box's variables are already set (the bar is inside it); with a file
  failed, the plain problem page shows as today.
- **The smallest phone.** Criteria 7, 12, 14 and 17: 360 by 640 upright, 640 by 360 sideways and the 212 px box,
  measured, with six buttons.
- **Safari's engine.** `fill-the-screen.spec.ts`, `touch-forgiving.spec.ts` and `touch-editor.spec.ts` run on the
  `tablet` profile (an iPad on WebKit) in CI's browser job, named in the pull request: `env()` behind the
  variables, the box's size changes, and the edge fill's copy of a WebGL canvas in the same task as its frame are the
  three things WebKit does its own way.

## Boundaries

- Not built: a camera helper (a game moves its own camera with `view2D()`; step 11-camera owns the helper); a 3D
  stage's view (its name will end in `3D`); menus, questions and cards moved (they stay in the middle of the box); a
  setting for left-handed play; more than one stick; step 10a's list of actions (this step gives it the safe box and
  corner places, and it finds the buttons as the pop-ups do, by their measured boxes); a saved video cut to the part
  always seen; a way for a game to place a shell part itself; changing a game's `size` while it runs; the go-live of
  the core batch.
- Not changed: the game's update, state, saves and replays; the theme; the graphics setting's levels and caps; the
  top bar's and the strip's heights; the near miss, the floating stick and the fade; every shell word.
- A kept touch layout from before this step is dropped once (criterion 10). The packages are previews at 0.0.1 and
  no game has shipped, so there is no step to carry it over (YAGNI).
- Budget: S10c-1 about 9 hours of builder time across its three parts, S10c-2 about 4, S10c-3 about 2, the slice end
  about 4 across its threads. Overrun is twice that. Gauntlet critique rounds: at most 2 a piece (owner, 2026-12-09
  14:03 UTC), then a queue row for what is left.

## Units

| Unit | Repo, lane | Waits on | Owns | Output | Check |
|---|---|---|---|---|---|
| S10c-1 | Framework, lane 2 (`packages/core/`, `packages/2d/`, `packages/shell/`) | this spec merged; step 10's retrospective pull request open | the files under "Files, S10c-1"; three parts on one shared branch, one pull request (part b owns it) | criteria 1 to 18 | 1 to 18 |
| S10c-2 | Examples, lane 2 | S10c-1 merged and its `preview` packages on npm | `examples/core/wide-world/`, each core example's draw or `grows`, the harness cases and feature-map rows, the `@automataframework/*` versions | the examples | 19 |
| S10c-3 | Site, lane 2 (`src/`) | S10c-2 merged and on the Examples preview Worker | the frame's rule in `src/styles.css`, the row in `src/examples/list.ts`, their tests | the frame and the row | 20 |
| SE-1 | walk, a fresh thread (Opus 5.5, medium), never a builder | S10c-1 to S10c-3 merged and green | `audits/<date>-step-10c-fill-the-whole-screen-e2e-walk.md` | every step PASS | 21 |
| SE-2 | design round, a fresh reviewer (Fable 5.2, medium); fixes by the unit's builder | S10c-1 to S10c-3 merged; beside SE-1 | its findings; the fixes in one pull request per repo touched | every screenshot checked, fixes looked at again | 21 |
| SE-3 | screens page (the coordinator) | SE-1 and SE-2 done | one link, grouped by flow, each screen at each size with its name and commit, old beside new | the owner has the link | 21 |
| SE-4 | the owner's walk | SE-3, and every step of SE-1 passing | steps for the owner's iPad and Mac on the preview links: play sideways and upright, pull the window wide, press "Lines", move a button in the editor | the owner's word, and the "Approved screens" line | 21 |
| SE-5 | retrospective, a fresh thread (Opus 5.5, medium) | SE-1 and SE-2 each have their audit | `audits/<date>-step-10c-fill-the-whole-screen-retrospective.md`; at most one rule-change pull request (lane 3, the owner's yes) | lessons homed, memory tidied, rules pruned | 21 |

### Building S10c-1 in parallel (owner, 2026-12-08 19:48 and 19:58 UTC: several threads, one shared branch)

| Part | Waits on | Owns (nobody else edits these) |
|---|---|---|
| a, the picture | nothing | `packages/core/src/features/content/manifest.ts`, `packages/2d/**`, `packages/tools/**`, `packages/create-automata/**`, `fresh-agent/**`, core's and 2d's READMEs |
| b, the safe box | nothing for the safe box; a's `fit` and `view2D` for criteria 7 to 9 | `packages/shell/src/features/safe-box/`, `page/sideways.ts`, `watch/`, `start/`, `strip/`, `api/`, `saves-screen/picture.ts` and its caller, `screens/styles/*.css` (the safe lines only), `theme/classes.ts`, `tests/parts.ts`, `tests/architecture.test.ts`, the test game, `fill-the-screen.spec.ts` cases 1 and 2, `playwright.config.ts`, `features.md`; the pull request and its body |
| c, the touch controls | b's safe box (its first commit) | `packages/shell/src/features/touch-places/`, `touch-controls/`, `settings/settings.ts`, `access/presets.ts`, `host/host.ts` and `make-host/make-host.ts` (the touch members only), `screens/List.svelte` (the move buttons only), `screens/styles/hud.css` (the `.pad` rules and the editor's `.grid` lines only), the journeys `touch-editor`, `touch-forgiving`, `presets` and `fill-the-screen` cases 3 to 5 |

Parts a and b start together; b lands the safe box first so c can start. A part that needs a file it does not own
stops and asks the part that does. Part b rewrites the pull request's body after the last part's last fix and before
the review is asked (`history.md`, Lessons). S10c-2 and S10c-3 are small and their approach is plain: each builder
writes its own short plan in its pull request body from criteria 19 and 20, with its repo's `this-repo` and `verify`
skills. A changed picture goes on the screens page before its pull request merges (`visual-check`); the mockup's
approval is not a picture's approval. S10c-2 starts with the Examples pin on the `preview` packages S10c-1
published, and the walk and the design round read that pin against npm's `preview` tag before they judge.

Queue: row 10c's own words and waits are being changed by step 10a's plan (Framework #227: 10a waits on S10c-1, 10c
no longer waits on 10b). This spec's pull request adds the slice-end rows 10c-w, 10c-d, 10c-s, 10c-o and 10c-r, and
points row 10c at this spec, only once #227 has merged, so the two never edit the same rows.

## The Gauntlet (`gauntlet`; the coordinator fills the two blanks and starts the lead; the slice's first step)

- `[GOAL]`: "A game fills the screen it is on, sideways and upright, with no black bars and nothing stretched; the
  HUD, the pop-ups and the touch controls sit in one safe box, the controls measured from its bottom corners, up to
  six buttons; and the example `wide-world` shows it, as
  `docs/superpowers/specs/2026-12-16-step-10c-fill-the-whole-screen-design.md` says."
- `[OPTIONAL REFERENCES]`: the spec's criteria and the mockup, https://claude.ai/artifact/7LxZP4jjGxju16EtWXGcZj; for
  where a thumb reaches and how many buttons sit by it, Genshin Impact's phone layout (the owner, 2026-12-16 02:58
  UTC).
- The line that travels with the lead: "Each piece gets at most 2 critique rounds; what a critic still finds then
  becomes a `queue.md` row and does not hold the step. Report the bar reached, the evidence and what is left."
- The lead only reads. Pieces it may cut: the picture (part a); the safe box and no bars (part b); the touch
  controls (part c); the example. A critic of part b or c drives a real example built against the branch, sideways
  and upright, with the notch's insets set, in its 212 px box, at Normal and Bigger text 2, with the
  dyslexia-friendly letters, in English and Spanish, with six buttons, and measures every part of each shot with the
  script that took it, the short-lived parts too (a pop-up, the strip's hints, the replay's bar). On `small-phone`
  and `tablet` a press is a finger, not a click (`history.md`, Lessons).
- A critic is not the review. Each lane 2 pull request still gets its one fresh reviewer after the Gauntlet's last
  round, and a fix nobody judged never passes.

## The shell's parts (`packages/shell/tests/parts.ts`; counted at `main` 88500c8)

| Part | Now | Change | After, about |
|---|---|---|---|
| `safe-box` (new, budget 100) | none | new feature folder `safe-box/`, right after `theme` in the layer list: the four variables, the store, the one class for a part that fills the safe box | 45 |
| `page` | 461 of 550 | `needsTurning` takes `grows` | 463 |
| `touch-places` (new, budget 200) | none | new feature folder `touch-places/`, right before `touch-controls`: `layout.ts` moved here as `places.ts` (79 lines today) with the corner form, the six-button table, `moved`, `resized`, `grown`, `shown`, `thumbRoom` | 175 |
| `touch` | 457 of 460 | `layout.ts` moves out (less 79); places drawn from corners; the word-or-letter rule | 400 |
| `settings` | 298 of 400 | the place's new form and its check | 302 |
| `access` | 389 of 450 | the `buttons` preset calls `grown` | 390 |
| `play` | 350 of 350 | none: `takePicture` reads the part's place from the stage it is already handed, so `session.ts` changes a call and gains no line; if the count says otherwise, `play` is split | 350 |
| `screens` | 587 of 600 | the move buttons on 8 px; `hud.css` and `replay.css` lose their own `env()` lines | 583 |
| `look` | 550 of 550 | `classes.ts`'s pop-up line reads the variable (same length) | 550 |
| `host` | 422 of 450 | `moveTouch` takes a place's corner form | 424 |
| `watch` | 54 of 100 | the stage's fit moves here whole from `start` (three lines) with `keep` and the thumbs' room | 75 |
| `start` | 696 of 700 | opens the safe box; the fit's three lines move to `watch` | 696 |
| `strip` | 90 of 100 | `needsTurning`'s new argument | 91 |
| `api` | 86 of 150 | `view()` | 92 |
| `saves` | 346 of 350 | `takePicture` given the part's place (step 10 moves `picture.ts` to `save-picture`; whichever lands second follows) | 348 |
| `facade` | 241 of 250 | the touch members | 243 |

`packages/2d` is 802 of 1200 and takes about 110; core's `content` is 750 of 800 and takes about 4. The builders
count first (task 1 of each part). A part with less room than this table needs is split into smaller parts with
their own budgets, named in the pull request, with no card (owner, 2026-12-09 14:23 UTC). `touch` would not hold the
change, so its split is planned here.

## Reaches (Graphify at 0324279 for `fitScale`, `screenSize`, `needsTurning`, `createTouchState`, `firstPlaces`, `popupsPlace`; the rest by a search of the files, named)

- 2d `renderer/fit.ts` `fitScale`: called by `stage/stage.ts` and `tests/features/renderer/fit.test.ts`; it stays,
  under `viewOf`. `stage/stage.ts` `openStage2D`: called by 2d `run/run.ts` and shell `start/start.ts`; its `fit`
  gains `keep`; its `pointAt` is read by 2d `run/controls.ts`, shell `play/session.ts` and `pointer/pointer.ts`.
  `renderer/renderer.ts` `screenSize`: exported from `2d/src/index.ts`, read by no file in this repo's source
  (search); read by examples (S10c-2 lists them). `view2D` is new beside it. `setResolution`: called by the stage.
- Core `content/manifest.ts` `Manifest`: read by 2d's stage, shell `start/start.ts`, `strip/strip.ts`, tools' check
  and the starter's `automata.json`; `grows` is new and optional, so every reader still reads.
- Shell `page/sideways.ts` `needsTurning`: called by `watchSideways` (same file), `strip/strip.ts` and
  `tests/features/page/sideways.test.ts`. `watch/watch.ts` `fitAboveBar`: called by `start/start.ts` and
  `wireReplay`. `parts/place.ts` `popupsPlace`: called by `parts/Popups.svelte`; unchanged, given the safe box as
  its `stage`. `saves-screen/picture.ts` `takePicture`, `coverPart`: called by `play/session.ts` and its test.
- Shell `settings/settings.ts` `TouchPlace`: read by `access/access.ts`, `access/presets.ts`, `host/host.ts`,
  `touch-controls/state.ts`, `touch-controls/layout.ts`. `touch-controls/layout.ts` (`touchActions`, `firstPlaces`,
  `placesFor`, `moved`, `resized`, `sizeLevel`, `nudge`, `stickPx`, `buttonPx`, `stickPush`): read by `state.ts`,
  `TouchControls.svelte`, `screens/List.svelte` and the tests `touch-controls/layout.test.ts` and
  `access/presets.test.ts`. `host.moveTouch`, `resizeTouch`, `touchBoxHeight`: `make-host/make-host.ts`,
  `TouchControls.svelte`, `screens/List.svelte`.
- Journeys reached: `page` (criterion 10's turn question), `small-screens`, `touch-editor`, `touch-forgiving`,
  `presets`, `replay`, `save-cards`, `shell`, `controls-banner`, `look`, and the new `fill-the-screen`; `layouts`, `inputs` and
  `things` are run for the moved pointer. Screens reached: play on every size, the layout editor, the replay.
- `playwright.config.ts`: `fill-the-screen` joins the `small-phone`, `tablet` and `computer` lists; its readers are
  `scripts/select-browser-tests.ts` and its test.
- The starter (`packages/create-automata/template/`): its readers are `scripts/check-line-budgets.ts`,
  `packages/tools/tests/lib/tools.ts` (`templateGame`) and `fresh-agent/` (`REVIEW.md`, Lessons).
- Outside this repo: every example reads the new packages and is redrawn or marked in S10c-2; the Site's frame in
  S10c-3.

## Global constraints

- Step 9's "Global constraints" hold here as written (owner rules on names, folders, mockups, captions, previews,
  touch first, plain words, tapped keys, checks that name what turned them red, the 212 px box). `view2D` ends in
  `2D` because a 3D stage will have its own; `screenSize`, `grows` and the safe box have one form.
- KISS, DRY, YAGNI, SOLID and separation of concerns. Here: **DRY**: one rule (`viewOf`) behind `run`, the shell,
  the save's picture and the test API; one place that knows about a notch; one table of first places. **KISS**: a
  game keeps drawing from 0, 0 and gets more room around it; a place is two distances from a corner; edge fill is a
  small soft copy, not a second render. **YAGNI**: no camera helper, no carry-over of old layouts, no setting for
  the fill, nothing for step 10a but the safe box and the corners. **Separation of concerns and SOLID**: what the
  game sees is the stage's (2d, pure rule, tested in Node); where a person's thumbs and eyes are safe is the
  shell's; the game's rules know neither.
- Patterns, named in each pull request and in the example's README; one that does not fit is dropped with a line
  saying why: **Architecture:** layered (the shell's parts; `safe-box` and `touch-places` low in the list), ports
  and adapters (the stage's `fit` is the one door between a page and the picture), data-driven (`grows` in the
  game's file; the places in one table). **Design:** Strategy (more world, or edge fill, per way), Observer (the
  safe box's store; the box's size), Memento (a kept layout). **Game** (gameprogrammingpatterns.com): Dirty Flag
  (the renderer is resized, and the soft copy redrawn, only when what they show changed), Update Method untouched.
- Pure logic lives in `.ts` files with unit tests; Svelte files draw. One job per file.
- A change does not edit its own check: a changed or deleted test step is named, with why, in the pull request.

## Files, S10c-1 (line counts are estimates of what is added)

| File | Part | Change | Lines |
|---|---|---|---|
| `packages/core/src/features/content/manifest.ts`, core `README.md` | a | `grows`; what `size` means | 4, words |
| `packages/2d/src/features/renderer/fit.ts`, `tests/features/renderer/fit.test.ts` | a | `viewOf`; criterion 1 | 40, tests |
| `packages/2d/src/features/renderer/renderer.ts`, `src/index.ts` | a | `view2D`; the view's size and the moved origin; resize only on change | 25 |
| `packages/2d/src/features/stage/stage.ts`, `stage/edge.ts` (new), their tests | a | `fit` with `keep`; `pointAt`; the soft copy | 45 |
| `packages/2d/src/features/run/run.ts`, 2d `README.md` | a | `grows` handed on; the whole window as `keep` | 3, words |
| `packages/tools/` (the check's words), its test | a | a wrong `grows` in plain words | 4, tests |
| `packages/create-automata/template/` (`index.html`, `src/game.ts`) | a | `viewport-fit=cover`; drawn across the view | 6 |
| `packages/shell/tests/parts.ts`, `tests/architecture.test.ts` | b | the parts `safe-box` and `touch-places` and their places in the layer list | 8 |
| `packages/shell/src/features/safe-box/safe-box.ts` (new), its test | b | the variables, the store, the class | 45 |
| `packages/shell/src/features/screens/styles/hud.css`, `replay.css`, `theme/classes.ts` | b | the thirteen `env()` lines read the variables | less 6 |
| `packages/shell/src/features/watch/watch.ts`, `start/start.ts` | b | the fit, with `keep`, lives in `watch`; `start` opens the safe box | 20 |
| `packages/shell/src/features/page/sideways.ts`, `strip/strip.ts`, `tests/features/page/sideways.test.ts` | b | `grows` | 4, tests |
| `packages/shell/src/features/saves-screen/picture.ts`, `play/session.ts`, their tests | b | the picture is the part always seen | 4, tests |
| `packages/shell/src/features/api/` | b | `view()` | 6 |
| `packages/shell/tests/fixtures/test-game/` | b | drawn across the view; a `grows` fixture; six buttons behind a fixture | data |
| `packages/shell/tests/journeys/fill-the-screen.spec.ts` (new), `page.spec.ts`, `replay.spec.ts`, `playwright.config.ts`, `docs/superpowers/features.md` | b | criteria 6 to 9 | tests |
| `packages/shell/src/features/touch-places/places.ts` (moved from `touch-controls/layout.ts`), `tests/features/touch-places/` | c | the corner form, the table, `grown`, `shown`, `thumbRoom` | 95 |
| `packages/shell/src/features/settings/settings.ts`, `access/presets.ts`, their tests | c | the place's form | 6, tests |
| `packages/shell/src/features/touch-controls/TouchControls.svelte`, `state.ts`, `floating.ts` | c | drawn from corners; six; the word or its letter; the editor's grid | 25 |
| `packages/shell/src/features/host/host.ts`, `make-host/make-host.ts`, `screens/List.svelte`, `screens/styles/hud.css` (`.pad`) | c | the touch members; the move buttons | 8 |
| `packages/shell/tests/journeys/touch-editor.spec.ts`, `touch-forgiving.spec.ts`, `presets.spec.ts`, `fill-the-screen.spec.ts` cases 3 to 5 | c | criteria 10 to 17 | tests |

## Review focus

- Nothing is stretched: one scale both ways, in `viewOf` and in the soft copy.
- The part always seen is whole inside the safe box on every screen of the matrix, sideways and upright.
- A state, its hash, a save and a replay are byte for byte what they were; no update reads the view.
- `safe-area-inset` is in one file; no part keeps its own rule.
- No two controls meet with six buttons, in the 212 px box and on the small phone upright.
- A game that grows both ways makes no second canvas and does no copy.
- The renderer is not resized on frames where nothing changed.
- The old form of a kept layout is dropped cleanly, never half read.
- The `tablet` (WebKit) runs of the three journeys are named in the pull request.

## Plan, S10c-1 (test first; each task ends with its checks run through `check.mjs` and a commit with `Checked:`)

Part a, the picture:

- [ ] **a.1 The count and the rule.** `git config user.name` and `user.email` set to McThayDT before the first
  commit. `bun scripts/check-line-budgets.ts`, compared with the numbers above. Graphify's index commit read; if it
  is behind the branch's base, each changed export's callers are found by search and the body says so.
  `fit.test.ts`'s table and property case first, failing; then `viewOf`, with `fitScale` under it.
- [ ] **a.2 The stage.** Unit tests first for `fit` with `keep`, `view2D`, the moved origin, `pointAt` outside the
  part always seen and the resize spy; then `renderer.ts`, `stage.ts`, `run.ts`, the export and the READMEs.
- [ ] **a.3 Edge fill.** `edge.test.ts` first (the copy's size, its pace, the unread canvas, none when the game
  grows both ways); then `edge.ts` and its use in the stage.
- [ ] **a.4 The game's file and the starter.** The manifest's `grows` with core's test, the check's words with
  tools' test, the starter drawn across the view with `viewport-fit=cover`; `fresh-agent/` run.

Part b, the safe box:

- [ ] **b.1 The count and the safe box (c waits on this commit).** The identity and the count as a.1. The parts
  `safe-box` and `touch-places` in `parts.ts` and the layer list first (the architecture test goes red, then
  green). `safe-box.test.ts` first; then `safe-box.ts`; then the thirteen `env()` lines onto the variables, with the
  one-file test. Every journey passes with no step changed: nothing a player sees has moved yet.
- [ ] **b.2 The outer journey, failing.** `fill-the-screen.spec.ts` cases 1 and 2 with their feature-map rows, the
  test game drawn across the view, its `grows` fixtures and the test API's `view()`. Confirm each case fails because
  the part is not there. Presses on touch profiles are fingers; keys are tapped, never held.
- [ ] **b.3 No bars.** With part a's stage: the fit in `watch` with `keep` from the safe box, `start` opening the
  safe box, the replay's bar, the save's picture as the part always seen (unit case first). Small phone first, then
  the 212 px box. Cases 1 and 2 pass.
- [ ] **b.4 Turning.** `sideways.test.ts` rows first; then `needsTurning` with `grows`, the strip, `page.spec.ts`'s
  step.
- [ ] **b.5 Finish (after part c's last fix).** Every shell journey passes on the device matrix; `verify` drives the
  test game sideways and upright on a phone-sized window with the notch's insets set, plays, opens the editor, moves
  a button, saves, turns. Shots of play at the three sizes, sideways and upright, with insets, and in the 212 px box
  at criterion 17's looks, each measured, old beside new, for the screens page. The median frame time before and
  after (criterion 18), named in the body. Lint, typecheck, unit tests, budgets. The pull request body rewritten
  after the last fix (Lane, Acceptance criteria, Reaches with every reader, patterns and principles, changed test
  steps, the `tablet` WebKit runs named) before the last push; the review; after auto-merge is on, the timeline read
  for `added_to_merge_queue` within 10 minutes.

Part c, the touch controls:

- [ ] **c.1 The places.** The identity as a.1. `layout.test.ts` moved to `touch-places/` and widened first (the
  corner form, one to six buttons, the new boxes, every size through `grown` and `shown`, the written list of where
  a size is held smaller), failing; then `places.ts` with the table, `moved`, `resized`, `grown`, `shown` and
  `thumbRoom`; then the settings' form with `settings.test.ts`, and the `buttons` preset on `grown` with
  `presets.test.ts`.
- [ ] **c.2 Drawn from the corners.** Journey cases 3 to 5, the changed steps of `touch-forgiving` and the new
  case of `presets.spec.ts` first, failing; then `TouchControls.svelte`, `state.ts`, `floating.ts`, the six buttons, the word or its letter, the
  thumbs' room handed to part b's fit.
- [ ] **c.3 The editor.** `touch-editor.spec.ts`'s changed steps and the turn case first; then the 8 px grid, the
  change of side, the move buttons in `List.svelte`.
- [ ] **c.4 The tight places.** Criterion 17's shots in a real example built against the branch, measured; fixes;
  report to part b for the body.

## Calls made in writing (each is the planner's, and the owner may overrule any)

- `screenSize()` keeps its meaning (the game's own size) and `view2D()` is new. Row 10c said `screenSize()` would
  give the real visible size; that would move every game that centres by it. A game that reads nothing new looks
  the same in the part always seen.
- `grows` is in `automata.json` beside `size`, not in the page file as row 10c said: the stage reads it, `run` has
  no page file, and it is a fact of the game, not of the page it sits on.
- The part always seen fits inside the safe box, not the whole screen, so a notch never covers it. The picture
  still runs under the notch.
- The default is `both`, as row 10c says, so a wide game held upright plays without being asked to turn, with the
  part always seen above the thumbs (board 3). `turnSideways: false` in a page file still turns the question off
  for a game that says `wider`.
- Edge fill is a soft, darker copy scaled to cover; "stretched-out edges" in row 10c is not built (one way is
  enough, and a stretched edge reads as a fault on a busy picture).
- Places are measured from the safe box's bottom corners, because thumbs are. A control in the top half is still
  measured from the bottom; no game has asked for a top anchor.
- The main button is size 1 and the others one size smaller, using the sizes there already are, so "one big, the
  rest around it" needs no new idea of size.
- "As drawn" is the layout and the idea, not the mockup's exact pixels: the mockup draws the main button at 84 px,
  the others at 64 and the short box's stick at 88; the build uses the sizes there already are (80, 60 and 78), and
  the first places are adjusted until criterion 12's test holds, upright most of all.
- A layout grows and shrinks as one, around its corners, and is shown at the biggest size that fits the screen it
  is on. So "Help with buttons" can never make controls meet, and a kept layout is never rewritten by a small
  screen. Today's check of every size is kept and widened to six buttons; its one exception (a short box with four
  buttons) stays, now with what the player sees there: the biggest size that fits.
- "Help with buttons" keeps the main button one size bigger than the rest from three buttons up; with one or two it
  is what it is today.
- Six is the most buttons: five is what the big phone games keep by the thumb, and six still fits beside a stick on
  the smallest phone. A game with more actions than six shows them when they matter (step 10a's list).
- A touch button shows its word when it fits. Today it shows one letter; six one-letter buttons cannot be told
  apart.
- Old kept layouts are dropped once, with no carry-over.
- A save's picture is the part always seen, so the saves list looks the same on every device.
- The example has no pane: its one extra button draws the lines. So this step has no new screen and no new shell
  word, and the mockup's four boards are all there is to approve.
- The Site's frame on a phone is 80% of the screen's height: the game is big, and a strip of page stays in sight
  above and below so a visitor can still scroll past it.

## Self-review

- Every part of row 10c is covered: (a) criteria 1, 2 and 4; (b) 2 and 7; (c) 6 and 10; (d) 4 and 9; (e) 3 and 7;
  (f) 1 and 3; (g) 1 and 7; its checks 7, 17, 19 and 20; rows 4-m, 5-y and the Site's small-phone row in 20.
- What step 10a needs is here: one safe box (criterion 6), places from the bottom corners (10), six buttons (13).
- Every criterion names a check a program can run; 6, 7, 12 and 17 also give the reviewer pictures; 21 names files.
- The edge cases each have a test or a run, named under "Edge cases".
- The lessons whose trigger this work matches are carried: the one open choice asked as soon as it was drawn, with
  one spec pull request and one audit round; parts split by the files each owns on one shared branch; the 640 by 360
  page with a 212 px box and its whole list of looks; a critic of a shell screen drives a real example and measures
  each shot, the short-lived parts too; fingers on touch profiles; keys tapped; a new check names what turned it
  red; the starter's readers listed; the example's pin read against npm's `preview` tag; McThayDT on both sides of
  every commit; the body rewritten after the last fix and before the last push; the merge queue read within 10
  minutes; split, never ask for a budget.
- Plan audit 1 (ac1a2a5, FAIL, 1 Important) is answered here: I1 in criteria 10 to 12 (grow as one, shown at the
  biggest size that fits, every size checked, the preset's journey case), the parts, Files and the plan; its four
  nits in the parts table (`play`), the ownership table (the editor's grid), criterion 6 (a side the bar or the
  strip covers) and "Calls made in writing" (the mockup's pixels).
- Open: nothing of the owner's (D1 is answered: build it as drawn). Two risks, named where they bite: `start`, `look`, `touch` and
  `saves` are within five lines of their budgets, so each part counts first and the moves that make room come
  before anything is added; and the edge fill's copy of a WebGL canvas is the one new thing WebKit may do its own
  way, so its `tablet` run is named in the body and its fallback (the background colour) is a criterion.
