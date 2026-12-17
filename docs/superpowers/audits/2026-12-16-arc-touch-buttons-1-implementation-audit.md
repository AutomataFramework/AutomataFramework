f442000 PASS

## Local conflict recheck at f442000

Previous verdict at 855ad8b PASS, carried by 83bd0629. This recheck covers the merge with 22d9ba7b only.

- The remerge diff shows two test descriptions changed. The import test names both touch-arcs and modals.
  Both parents already omitted touch-drop from the description. The assertion still checks it.
- With Node 24 I ran layerProblems on the shell (no violations), matched all 65 layers to the parts table
  and compared all 55 expected budget rows in order. Touch-arcs and modals each retain 100 lines.
- Both parents' added owner decisions and feature rows survive. The shared journeys keep the arc checks
  with the stand-in pop-up. Changed source files match their respective parents byte for byte.
- The builder reported lint, typecheck, 1,450 unit tests and 35 browser cases passing. Bun was unavailable
  on my path. I did not rerun those suites or check remote CI for this local merge.

## Earlier audit at 855ad8b

- Current task: recheck of #249 (the six touch buttons as an arc), lane 2, Opus 5.5 medium standing in for Fable 5.2
  (owner, 23:46 UTC 12-16: "using opus for now").
- Last commit: 855ad8b is the head rechecked (three flaky-test fixes after fb3fb75, then a clean merge of main).
- Next step: none for this reviewer; the builder cherry-picks this file, marks ready and queues the merge.
- Open decisions: none. Both owner cards named in round 1 were answered (21:33 and 21:42 UTC).

## Recheck at 855ad8b

Old line 1: `fb3fb75 PASS`. Written 2026-12-17 02:16 UTC. Read only `git diff dd69bbb 42c4736` (tests and flaky
records, no product code; 855ad8b adds a clean merge of main).

- `earlier-save.spec.ts` (00f3a43): both saves dated today, the newer still after the earlier, so "Saved Today" holds
  just after midnight. Sound; the assertion is unchanged. Nit N6: a run that starts before midnight and reads the
  card after it still says the date; rare, and the record names the case seen.
- `tests/lib/live-game.ts` (5d37306): its own Node server on port 0 (one bind), Vite in middleware mode with
  `hmr.server` on it, closed in `close()` after Vite. Sound; removes the probe-then-bind gap the record names.
- `debug-window.spec.ts` 22 (42c4736): the wanted rate is 60 times the speed the line shows, band 3 kept. Sound:
  the slider's landing (22 to 28 %, still asserted) moved the true rate by up to 1.8, the band does not widen.
- Records: `docs/superpowers/flaky/2026-12-17-*.md`, three files, each with run, cause, fix, "never retried", closed.
- Ran: in a worktree at 855ad8b, `pnpm build`, then `live-content`, `earlier-save` and `debug-window` journeys on
  small-phone and computer, Chromium: 62 pass, 3 skipped, 0 fail. CI at 855ad8b: every job green (Graphify neutral).

## Recheck at fb3fb75

Old line 1: `41d0d60 FAIL: 3 important`. Written 2026-12-16 23:51 UTC. Only the fix diff was read
(`git diff 41d0d60 3961d5c`; fb3fb75 adds a clean merge of main, which needs no new review). Judged against the
round 1 findings, the arc mockup (https://claude.ai/artifact/9fr5fcdnCQ9SQndZHXdkHc) and the bigger-size mockup the
owner approved "as drawn", upright A (https://claude.ai/artifact/FNXZeAai63iXpWs9FPKV7y, read from the project
files copy `step-10c-slice-end/arc-bigger-mockup/index.html`: `ARCS`, `UPRIGHT_A`, `SHORT`, `SIZES`).

### What ran

- CI at fb3fb75: every job green, `test`, `browser 1 of 10` to `10 of 10`, `browser-all`, `gate`, `preview`.
- `bun test` on `touch-places`, `access`, `touch-drop` in a clean worktree at fb3fb75: 38 pass, 0 fail.
- `pnpm build`, then a throwaway journey (not committed) using the fixture's six-button game and framed box, small
  phone profile, Chromium: each pad's middle (across from its corner, up from the safe box's bottom) and width,
  first size and with Help with buttons, plus play shot twice, 0.5 s and 3.5 s apart.
- The mockup's own `shot.js` on the bigger-size mockup, for its boards.
- The live preview (link in the body), small phone sideways with touch, two looks 3 s apart: one button and the stick
  as see-through rings, the main lighter, the knob soft; the controls fade between the looks as the opacity setting
  says.
- Graphify: its Framework graph is still at de83a0f and answers "unresolved symbol: grown"; callers were read from
  the checkout. `scaleBetween`: `places.ts` (`grown`), `touch-drop/dropped.ts`. `arcLevel`, `firstPlaces`:
  `access/presets.ts`, `places.ts`. `placesFor`: `touch-controls/state.ts`. `## Reaches` names each.

### Measured beside the mockup (button middles across, up; width)

| Box | Build | Mockup | Apart |
| --- | --- | --- | --- |
| sideways 640x360, first | main [62,62] 80; [154,62] [127,127] [62,154] [202,120] [120,202] 60; stick 76,76 104 | the same | 0 px |
| upright 360x640, first | the same as sideways | the same | 0 px |
| tablet 810x1080, first | the same | the same | 0 px |
| sideways 640x360, Help with buttons | stick 102,102 156; main [70,70] 120; [212,70] [170,170] [70,212] [278,156] [156,278] 100 | `ARCS[2]`, `SIZES[2]`, stick 102 | 0 px |
| sideways 667x375 and tablet, Help with buttons | as the row above | "grow like sideways phones" | 0 px |
| upright 360x640, Help with buttons (A) | stick 68,68 104; main [70,70] 120; [192,81] [152,160] [70,192] [244,156] [140,251] 80 | `UPRIGHT_A`, stick 68 104, main 120, others 80 | 0 px |
| the 212 px box, first and Help with buttons | stick 66,64 78; main [80,80] 80; [171,38] [177,106] [137,162] [235,66] [208,169] 60 | `SHORT`, first sizes always | 0 px |

### Round 1 findings

- **I1, fixed.** Sideways takes the mockup's arc (`first`, 62/92/152, 0 to 90): 0 px apart above. The 212 px box
  keeps the built arc (80/100/156, -25 to 55), which the bigger-size mockup draws and names ("the curve is the one
  built ... its top button stays 8 px from the top edge"), approved as drawn at 21:42 UTC; the owner's line is in
  `owner-rules.md`.
- **I2, fixed.** An arc as drawn is no longer scaled: `biggest` picks the drawn level 2 and `placesFor` maps it to the
  box shape, so Help with buttons upright draws 104/120/80 (first 104/80/60): nothing smaller. The short box keeps
  the first sizes, as the approved mockup says. For a layout a player moved, `grown` now scales by `scaleBetween`
  (the smallest control), so down undoes up exactly; `places.test.ts` checks it at 1 and 2 levels, and every level
  of every shape is checked 8 px from edges, Pause and each other in every box of the table (edge check on). The
  journey `presets.spec.ts` asserts upright none smaller (new), sideways 120/100, and none meet in the 212 px box.
- **I3, fixed.** The feature map rows name the renamed tests; `tests/feature-map.test.ts` is green in CI's `test`.
  The ten browser pieces ran to their end at fb3fb75, all green (every Playwright project, on the sized list).
- **N1, N2** fixed (`main` derived once; `onArc` takes `[number, number]`). **N3** stands.

### New, from the fix

- Nit N4. Level 1 of `arcLevels` (the mockup's "Bigger") has no way in today: the only whole-layout size change is
  Help with buttons (level 2); a player's per-button resize makes a moved layout. The mockup draws it, so it is
  kept; it costs two table rows.
- Nit N5. `state.ts` sends an upright box 500 px across or more to the sideways table; the mockup does the same
  (`keepStick` needs `w < 500`). No test names the 500 px line itself (the unit box 768 by 1024 is on the sideways
  side only); a 499/500 pair in `places.test.ts` would pin it.
- Pre-existing P2 (not this change; seen on the live preview). The "Flashing lights" notice shows over play while the
  game's Time chip counts on (6, then 3, three seconds apart): play does not wait for "OK, let's play". For the
  notice's own row (step 10a S10a-1d), not this pull request.

### Edge cases at the recheck

- The smallest phone: 640 by 360, 360 by 640 and the 212 px box measured above. PASS.
- WebKit: CI's browser pieces (no project filter, so `phone-webkit` on the sized list) green at fb3fb75. PASS.
- Leaving mid-request and slow network: the fix makes no request. PASS, as round 1.
- Not run: the 212 px box at dyslexia letters (owed from round 1). The fix leaves the short box's places and sizes
  exactly as at 41d0d60 and does not touch words or letters, so it is left to the step's design round.

# #249, the six touch buttons as an arc: implementation audit 1

Written 2026-12-16 21:11 UTC. Judged against the pull request's acceptance criteria, `REVIEW.md` and the feature
map read from `main` (3825629), and the owner-approved arc mockup (https://claude.ai/artifact/9fr5fcdnCQ9SQndZHXdkHc,
read at 21:00 UTC: its `ARC` table is the same as the copy in the project files). The owner approved it "as drawn"
(19:28 UTC), and since the 18:22 UTC card any difference from an approved mockup blocks a merge.

## What ran, at 41d0d60

- `pnpm lint`: pass. `pnpm typecheck`: pass (524 files, 35 Svelte files).
- Unit tests, read from CI's `test` job: 1435 pass, 1 fail (I3).
- Journeys, Chromium, small phone and computer: `touch-forgiving`, `presets`, `fill-the-screen`, `touch-editor`,
  `action-hints`: 141 pass, 29 skipped, 0 fail (7.3 min).
- A measuring script on `places.ts` at 41d0d60 and at main, and a measuring journey on both builds (small phone
  profile); their numbers are quoted below. Shots: project files, `step-10c-slice-end/arc-review/`.
- Graphify: its Framework graph is at de83a0f and knows neither `grown` nor `touch-places/places.ts` ("unresolved
  symbol", "not indexed"), so callers were read from the checkout. `## Reaches` is complete: `grown` in
  `access/presets.ts`; `shown` in `touch-drop/dropped.ts`; `firstPlaces` and `placesFor` in `touch-controls/state.ts`;
  `thumbRoom` in `fit/fit.ts`; `gapBetween` (unchanged) in `hint-place/place.ts` and `hint-hold/hold.ts`.
  `roomBetween` is new and has no caller outside `places.ts`.
- Not done this round: the two looks apart at the preview, and the 212 px box at dyslexia letters. They are owed at
  the recheck; the verdict does not rest on them.

## CI at 41d0d60 (run 49903289797)

| Job | Result |
| --- | --- |
| plan, rules, lint, typecheck, budgets, build, preview | success |
| commit-authors (2), private-names (2) | success |
| test | failure (I3) |
| browser 1 of 10 to 10 of 10, browser-all | cancelled: no journey ran in CI at this head |
| gate | failure |

## Findings

### I1. The sideways and short-box arcs are not the mockup's

UNIT: `packages/shell/src/features/touch-places/places.ts` (`table`, sideways and short).
TAG: Important.
REQUIREMENT: `REVIEW.md` "A changed picture, shot beside its approved mockup board by board, differs only where the
owner OK'd"; criterion 1 ("as the arc mockup draws them") and criterion 7 ("match the mockup's places").
REASON: upright is the mockup to the pixel; sideways and short are a different arc, and the body names neither
difference nor an OK for it.
EVIDENCE: each button's middle, across and up from the bottom right corner, build against mockup:

| Box | Build | Mockup | Farthest apart |
| --- | --- | --- | --- |
| upright | [62,62] [154,62] [127,127] [62,154] [202,120] [120,202] | the same | 0 px |
| sideways | [66,66] [153,51] [136,120] [74,154] [202,99] [133,189] | [62,62] [154,62] [127,127] [62,154] [202,120] [120,202] | 21 px (Block), 18 px (Spellcasting) |
| short | [80,80] [171,38] [177,106] [137,162] [235,66] [208,169] | [74,74] [159,45] [155,114] [102,160] [216,83] [167,182] | 43 px (Spellcasting), 35 px (Skill) |

The mockup's words say the next three sit "from straight left of it to straight above it"; sideways the build starts
10 degrees below straight left (Run is 15 px lower than Jump's middle). The build shot `arc-build/side-6-en-0-build.png`
beside `arc-mockup/side-6-en-0-new.png` shows it. The mockup's sideways places hold every rule at the first sizes
(measured at 640 by 360: nearest edge 22 px, least room between two 10.4 px, Pause 60 px), so nothing forced the move.
The mockup's short places cannot be built as drawn under criterion 3: Spellcasting's top is 0 px from the box's top
edge at 640 by 212.
EXPECTED: sideways as the mockup draws it; the short box either as drawn or with the owner's written OK for the built
arc.
FIX: (a) sideways takes the mockup's arc, which is the upright row's numbers (main 62, inner 92, outer 152, 0 to 90),
with `places.test.ts` and `fill-the-screen.spec.ts` case 3 following; or the owner OKs the built sideways arc. (b) the
short box goes to the owner as one card (the mockup's board touches the top edge; the built arc is up to 43 px
wider), and the body names the OK. Files: `places.ts`, `places.test.ts`, `fill-the-screen.spec.ts`, the body.

### I2. Asked bigger, the controls come out smaller upright, and bigger sizes no longer show there

UNIT: `places.ts` (`grown`, `shown`), `places.test.ts` (`heldSmaller`).
TAG: Important.
REQUIREMENT: the mockup's own line "Bigger sizes in Settings and the layout editor work as today"; the game default
"accessibility first" (`REVIEW.md`); criterion 3 ("8 px from its edges ... every size a player can reach"); the
lesson on a changed check.
REASON: `grown` now scales distances by the most grown control, which does not undo itself, so a layout asked bigger
and then shown smaller to fit lands below its first sizes; the written list accepts that as expected.
EVIDENCE: measured in the running test game, six buttons, 360 by 640, Help with buttons turned on (stick, main, others):

| | First | With Help with buttons |
| --- | --- | --- |
| main (3825629) | 104, 80, 60 | 156, 120, 100 |
| #249 (41d0d60) | 104, 80, 60 | 78, 60, 60 |

The setting that promises the biggest buttons makes the stick and the main button a quarter smaller. The unit table
says the same for five and six buttons at +1 and +2 on 360 by 640 and 360 by 699 (`heldSmaller` lines "... : 0.75"),
under a test still named "the bigger sizes really are shown". With two to four buttons upright (360 to 390 px across)
and with three to six in the 212 px box nothing grows at all; on main every one of those grew (upright 156, 120, 100;
the box 104, 100, 80). `presets.spec.ts` checks upright only for "none meet", so no journey sees it. Sideways at
640 by 360, six buttons at +2, one control is drawn 0.0 px from an edge (main: 16.5 px): `faults` runs with its edge
check off there.
EXPECTED: a layout asked bigger is never drawn smaller than its first places; and bigger sizes show upright and in
the short box as today, or the owner OKs that they do not.
FIX: (a) in `places.ts`, make the smaller steps in `shown` end at the first sizes at worst (one scale that undoes
itself, used by `grown` and by `dropped.ts`'s `scaled`, which repeats the same sum); no `heldSmaller` line under 1;
`presets.spec.ts` asserts upright that no control is smaller than before Help with buttons. (b) Where the arc as
drawn leaves no room to grow (a button straight left of the main one meets a bigger stick at 360 px across), that is
a product choice: one owner card. Files: `places.ts`, `touch-drop/dropped.ts`, `places.test.ts`, `dropped.test.ts`,
`presets.spec.ts`.

### I3. CI is red: two feature map rows name tests this change renamed

UNIT: `docs/superpowers/features.md` (rows "With big text in a small box ..." and "With the buttons drawn smaller ...").
TAG: Important.
REQUIREMENT: criterion 6 (unit tests); `REVIEW.md` order 3 (every journey the change touches still has its test);
"Edge cases and CI".
REASON: `touch-forgiving.spec.ts` and `presets.spec.ts` renamed two tests and the map still names the old titles.
EVIDENCE: CI `test` job at 41d0d60, `tests/feature-map.test.ts`: "every journey on the feature map has a test that is
there" fails with both rows; 1435 pass, 1 fail. The body's "bun test --isolate (1436 pass)" does not hold at this
head. `gate` failed and all ten browser pieces were cancelled, so the tablet and WebKit runs the body leaves to CI
never happened.
EXPECTED: green `test`, and the browser pieces run to their end.
FIX: rewrite the two rows: the first row's journey changed too (the message now shows in play beside the arc; the
waiting case lives in `small-screens.spec.ts`, the framed box with one button), the second names Run. Correct the
Checks line. File: `docs/superpowers/features.md`, the body.

### P1. The layout editor's panel lies over arc buttons in the 212 px box

UNIT: the move-controls screen in an example's short box. TAG: Pre-existing (the body's "Found, not fixed").
EVIDENCE: measured at 640 by 360 in the framed box, what `elementFromPoint` finds at each control's middle. Main:
Skill and Block are under the panel's step buttons. #249: Dash, Skill and Spellcasting are under the panel (Dash
under its "+" row, the other two under its title); shot `arc-review/editor-212.png`. Two covered before, three now,
so the body's "The old grid kept them lower" is not quite right: say "two were covered, now three".
EXPECTED and FIX: the editor card's own row (10c-ed in the wrap-up's rows, sketch first); not this pull request.

### Nits

- N1. `TouchControls.svelte`: `class:main` runs `findIndex` once per control on every draw; one derived index reads
  simpler.
- N2. `places.ts` `onArc`: `at` takes `number[]` with defaults for a pair that is always there; a `[number, number]`
  row type drops the defaults.
- N3. The circle sum is written out in `presets.spec.ts` and `touch-forgiving.spec.ts` beside `roomBetween`; fine
  inside `page.evaluate`, but `presets.spec.ts`'s `meeting` runs in Node and could import it.

## The four points asked about

- Circle gaps: sound. The pads are round (`border-radius: 50%`), `roomBetween` is used only pad to pad, Pause, the
  HUD chips and the hint bar keep the box measure, and a unit test pins the corner case. The first places hold 8 px
  by circle at every box in the table (least 8.3 px, in the 212 px box).
- Grown by the most grown ratio: keeps the arc's gaps going up, but it does not undo itself going down (I2).
- Bigger sizes held smaller: not acceptable as built (I2); the list records a loss, and for five and six buttons a
  shrink.
- The editor panel in the 212 px box: P1, one button worse than main, with its own row.

## Edge cases

- Leaving mid-request: the change makes no request; the journeys that reload mid-flow (`presets.spec.ts`, Help with
  buttons on, reload, play) ran green on Chromium. PASS.
- Slow or failed network: no request in the change; nothing to run. PASS by the journeys above loading as before.
- The smallest phone: 640 by 360, 360 by 640 and the 212 px box measured above. FAIL (I1, I2).
- WebKit: no run. CI's browser pieces were cancelled at 41d0d60 and this container has no WebKit. FAIL until a green
  `browser-all` at the fixed head.
