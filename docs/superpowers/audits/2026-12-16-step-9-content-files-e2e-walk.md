6df527b PASS

# Step 9 Content files: end-to-end walk (9-w, SE-1)

- Task: 9-w, the slice-end walk of step 9 Content files (spec `specs/2026-12-09-step-9-content-files-design.md`).
- Last commit: walked Framework main 6df527b (npm `0.0.1-preview.204.sha-6df527b`; #224 after #217 = ccc09b3 changed
  tests only), Examples main 13c5294 (#87), Site main a6722d6 (#177). Main moved to 88500c8 since (#225, docs only).
- Next step: none for the walk; the nits and the pre-existing row below go to the wrap-up thread.
- Open decisions: none (one owner's call is offered under "Seen on the way": a pad cannot reach the example's pane).

Walker: a fresh thread (Opus 5.5, medium) that built nothing in step 9. Walked 2026-12-16 02:10 to 02:57 UTC on the
live main previews `automata-examples-preview/change-it-live/`, `automata-framework-preview/?edition=ultimate` and
`automata-site-preview/` (main, after Site #177 merged as a6722d6), and on a game being made: `npm create automata`
(`create-automata@0.0.1-preview.204.sha-6df527b`, Node 24) run with `npm run dev`. Every step was a real key, a
stand-in pad (a standard-layout pad given to `navigator.getGamepads`, as the journeys do), a finger (Chromium's touch
driver: down, move, up) or an editor's save (the file written on disk while the game ran), read back from the page.
`window.__automata` was used only to read (screen, ticks, state, HUD), and once to end episode one as won
(`send('win')`, a stand-in for catching every star, as `episode-files.spec.ts` does). The drop-down's own list on a
touch screen is the phone's, not the page's: a finger taps the drop-down, and the choice is made through it
(`selectOption`). Shots: `/mnt/project-files/step-9-slice-end/walk/`; scripts and the raw log:
`/mnt/project-files/step-9-slice-end/walk-scripts/` (`ex-walk.cjs`, `starter-walk.cjs`, `tip-walk.cjs`,
`menu-walk.cjs`, `site.cjs`, `first-read.cjs`, `lib.cjs`; `results.tsv`).

Sizes: computer 1280x720 (keys, pad); tablet 810x1080 with touch; small phone 360x640 with touch (the example plays
upright, `turnSideways: false`, its pane under the game); the small phone sideways at 640x360 with touch, which is the
example's 212 px box (game column 377 px, pane 263 px beside it); the 212 px box with keys and a pad (640x360). The
test game and the starter ask to turn an upright phone, so they were walked sideways. Graphify (Framework index
1e54b02, Examples 13c5294): `graphify_tests_for examples/core/change-it-live/pane.ts` links no unit test (the pane is
covered by the example's browser cases only), so the pane was walked by hand at every size and by every input.

**Result: 285 steps, 279 PASS, 6 NOTE (seen, not a criterion's step), 0 FAIL. No Important finding.**
The example's four drop-down picks, a file that fails to come and then comes, typing a good value, typing a mistake
and fixing it all pass by keys, by finger and in the 212 px box; the starter's mistake card, half a file, the cross, a
hidden page and a screen file's reload pass by keys, finger and pad; the tip, New game and Continue (both at once, in
1 to 2 frames) and the other button pass at every size.

## The two known notes (asked by the brief)

1. Review N1, the example's top bar spans only the game column (Framework). **Nit.** Seen at every wide size (shots
   `keys-computer-01-menu.png`, `touch-box-04-busy-day.png`): the bar is over the game only, and the pane runs the full
   height beside it, where the mockup draws one bar over both. Nothing in a journey breaks: Full screen, Mute and See
   the code work, and no part of the pane is covered. The fix is already on Framework #222 (dequeued on a flake).
2. Examples N6, the pane's first read of a file has no catch. **Nit**, confirmed. When only the pane's own first read
   of `content/level.json` fails (the game's read of the same file gets through), the text box is empty under "All
   good. The game is using this now.", and the page has an uncaught `TypeError: Failed to fetch` (`first-read.cjs`,
   `n6-computer-01-first-read-failed.png`). The game still starts and plays, and picking another file and then Calm
   night brings the text back. It needs one of two reads of one file to fail at start, so it is rare; the words are
   wrong while it lasts. FIX: catch the first read as the drop-down's reads are caught ("That file did not open. Try
   again."), in `examples/core/change-it-live/pane.ts` only.

## Seen on the way (not FAILs of this walk)

- Pre-existing, queue it (Framework, words plugin, last changed in #165): on `npm run dev`, a word added to
  `messages/en.json` while the game runs never reaches the page until the dev server starts again. The plugin
  compiles it (`node_modules/.automata/paraglide/messages/tipcorners1.js` on disk) and reloads the page, but the page
  still gets the old `messages.js` (`__automataWords` held only `howToPlay`), because only the virtual module is
  invalidated. In step 9 it shows as a new tip showing its name, "tipCorners", under the loading bar. FIX: invalidate the
  compiled `messages.js` and its `messages/` modules too when the words compile again, in `words/plugin.ts`; add a case
  to its plugin test.
- Nit (core words, for the design round): a mistake in a list inside a list names only the outer list. The third
  goal written `[160, "middle"]` reads 'Thing 2 in "goals" should be a number, not "middle".' on the card (line 16, which
  is right), and `automata check` says the same for the second goal's second number (line 7). "Thing 2" is read as the
  second goal. Seen on the card at every size and in `automata check`.
- Owner's call (no criterion asks it): a pad cannot reach the example's pane. The d-pad and A play the game and walk
  the shell's buttons; the drop-down and the text are the page's own and take keys and fingers only
  (`pad-computer`, `pad-boxkeys`). Criterion 16 names keys alone for the pane. A pad player can play every level the
  pane sets, but cannot pick one.
- Note: the mistake card has no pad way to close (B does nothing with it up); it goes when the file is fixed, and the
  cross is reached with Tab or a finger, as criterion 9 says. The card never takes the focus: keys, finger and pad play
  on under it at every size.
- Note: a slow font on `npm run dev` holds the whole page blank, the loading bar too, until it comes (bar at 4.5 s with
  fonts held 4 s), because the dev server imports the shell's fonts as modules. On the built previews the bar shows at
  1.0 to 1.5 s under the same hold (`probe7`). Dev only; a player never sees it.
- Note: on the upright small phone the container's one-time "no graphics card" note sits over New game in the
  example's 203 px game box until its cross is tapped (a phone with a graphics card never shows it).
- Note: sideways, the left half of the example's picture is the on-screen stick, so a finger held still on a star there
  does not pull the square (the example pulls toward a finger elsewhere). Stars on the left are reached with the stick.
- Note: Tab from the pane's text, the page's last stop, leaves the page and the game pauses; a change made while paused
  is taken on Resume, as criterion 7 says.
- Note: the Site's small-phone frame shows the game only; the pane is below it inside the frame (already queued as
  Site "Small phone: the examples frame"; `site-phone-02-after-link.png`).

## Edge cases

- Leaving mid-request: half a file written then the whole: the card names line 4 of the half, then goes when the whole
  arrives (every starter walk). A change saved while the page is hidden: no card, page kept, play goes on after
  Resume. PASS.
- Slow or failed network: a ready-made file that fails to come says "That file did not open. Try again.", puts the
  drop-down back and leaves the game as it was; picking it again brings it (every example walk). Fonts held 4 s: the
  tip shows under the bar and the screen goes as soon as the files are in (every tip walk). Episode two's file is read
  quietly on the menu with a save there, once. The pane's first read failing: N6 above. PASS.
- The smallest phone: upright the example's drop-down is 48 px tall and 7 lines of text show under the game; in the
  212 px box the pane is beside the game with 10 lines; the card's cross is 44 by 44 px. PASS.
- WebKit: not in this container; the owner's walk covers Safari on the iPad and the Mac (the spec's
  `live-content.spec.ts` on WebKit is "assumed to pass, not tested" until then).

## Steps

One line per step: walk, journey, step, result, evidence. Walk names: `keys-`, `touch-`, `pad-` are the example;
`starter-` the game being made; `tip-` the loading tip in the starter (two tips listed, fonts held 4 s, four loads at
each size); `menu-` the test game started from its menu; `site-` the Site row; `n6-` the known note; `check-` is
`automata check` on the starter.

| Walk | Journey | Step | Result | Evidence |
| --- | --- | --- | --- | --- |
| touch-box | start | tap Click to try, first-run screens, menu | PASS | screen menu |
| touch-box | menu start | New game starts play (focus "Change it live Catch the stars. Then pick another file, or ") | PASS | play after 55 ms |
| touch-box | play | the square moves; looked at 0.5 s and 3.5 s | PASS | square (300,160) -> (420.31713448088897,73.81538913293441); HUD 1 / 3 |
| touch-box | play | a star is caught; HUD counts it | PASS | caught [1]; HUD 1 / 3 |
| touch-box | play | Calm night pace | PASS | 4 px a tick (file: 4) |
| touch-box | pane | pick "Busy day" (finger tap on the drop-down, choice from its list) | PASS | drop-down "Busy day"; says "All good. The game is using this now." |
| touch-box | pane | Busy day: nine stars, the one caught stays caught | PASS | HUD 1 / 9; 8 stars out; caught [1] |
| touch-box | pane | Busy day: square faster and smaller, where it was | PASS | pace 4 -> 9 px a tick; size 28; at (404,74), before the pick (404,74) |
| touch-box | pane | a file that fails to come: said, drop-down put back, game unchanged | PASS | says "That file did not open. Try again."; drop-down "Busy day"; size 28 |
| touch-box | pane | pick it again: it comes (Giant square) | PASS | size 120; says "All good. The game is using this now."; HUD 2 / 5 |
| touch-box | pane | pick "One with a mistake": the line under it names line 7 and says the game keeps the last good file | PASS | says "Line 7: "speed" should be a number, not "fast". Write it like 4, with no quotes.The game keeps the last good file." |
| touch-box | pane | line 7 is marked and in view | PASS | marked 7; rows in view 5.0..11.5 |
| touch-box | pane | the game keeps the last good file (Giant square) | PASS | size 120; pace 3 -> 3 |
| touch-box | type | typing 9 for the speed (finger tap on the text, TEXTAREA) | PASS | says "All good. The game is using this now." |
| touch-box | type | the game takes it: the square goes 9 a tick | PASS | pace 9; size 40 |
| touch-box | type | a comma taken out: the mistake is named with its line | PASS | says "Line 8: This is not a file the game can read yet. Look for a missing comma, quote or bracket near line 8.The game keeps the last good file."; marked 8 |
| touch-box | type | the game plays on with the last good file | PASS | pace 9; screen play |
| touch-box | type | the comma put back: All good, nothing marked | PASS | says "All good. The game is using this now." |
| touch-box | layout | the pane and the game never meet; drop-down >= 44 px; >= 3 lines of text show | PASS | {"over":false,"game":[0,0,377,360],"pane":[377,0,263,360],"select":48,"lines":10} |
| touch-box | errors | no page errors | PASS | none |
| keys-computer | start | Enter on Click to try, first-run screens, menu | PASS | screen menu |
| keys-computer | menu start | New game starts play (focus "New game") | PASS | play after 14 ms |
| keys-computer | play | the square moves; looked at 0.5 s and 3.5 s | PASS | square (300,160) -> (100,100); HUD 1 / 3 |
| keys-computer | play | a star is caught; HUD counts it | PASS | caught [0]; HUD 1 / 3 |
| keys-computer | play | Calm night pace | PASS | 4 px a tick (file: 4) |
| keys-computer | pane | pick "Busy day" (Tab to the drop-down, arrows) | PASS | drop-down "Busy day"; says "All good. The game is using this now." |
| keys-computer | pane | Busy day: nine stars, the one caught stays caught | PASS | HUD 1 / 9; 8 stars out; caught [0] |
| keys-computer | pane | Busy day: square faster and smaller, where it was | PASS | pace 4 -> 9 px a tick; size 28; at (156,100), before the pick (156,100) |
| keys-computer | pane | a file that fails to come: said, drop-down put back, game unchanged | PASS | says "That file did not open. Try again."; drop-down "Busy day"; size 28 |
| keys-computer | pane | pick it again: it comes (Giant square) | PASS | size 120; says "All good. The game is using this now."; HUD 1 / 5 |
| keys-computer | pane | pick "One with a mistake": the line under it names line 7 and says the game keeps the last good file | PASS | says "Line 7: "speed" should be a number, not "fast". Write it like 4, with no quotes.The game keeps the last good file." |
| keys-computer | pane | line 7 is marked and in view | PASS | marked 7; rows in view 1.0..24.7 |
| keys-computer | pane | the game keeps the last good file (Giant square) | PASS | size 120; pace 3 -> 3 |
| keys-computer | type | typing 9 for the speed (Tab to the text, TEXTAREA) | PASS | says "All good. The game is using this now." |
| keys-computer | type | the game takes it: the square goes 9 a tick | PASS | pace 9; size 40 |
| keys-computer | type | a comma taken out: the mistake is named with its line | PASS | says "Line 8: This is not a file the game can read yet. Look for a missing comma, quote or bracket near line 8.The game keeps the last good file."; marked 8 |
| keys-computer | type | the game plays on with the last good file | PASS | pace 9; screen play |
| keys-computer | type | the comma put back: All good, nothing marked | PASS | says "All good. The game is using this now." |
| keys-computer | keys | Escape from the text hands the arrows back to the game | PASS | x 291 -> 336 |
| keys-computer | keys | arrows in the text move the caret, not the square | PASS | square (336,100) -> (336,100) |
| keys-computer | layout | the pane and the game never meet; drop-down >= 44 px; >= 3 lines of text show | PASS | {"over":false,"game":[0,0,883,720],"pane":[883,0,397,720],"select":48,"lines":26} |
| keys-computer | errors | no page errors | PASS | none |
| keys-boxkeys | start | Enter on Click to try, first-run screens, menu | PASS | screen menu |
| keys-boxkeys | menu start | New game starts play (focus "New game") | PASS | play after 21 ms |
| keys-boxkeys | play | the square moves; looked at 0.5 s and 3.5 s | PASS | square (300,160) -> (100,104); HUD 1 / 3 |
| keys-boxkeys | play | a star is caught; HUD counts it | PASS | caught [0]; HUD 1 / 3 |
| keys-boxkeys | play | Calm night pace | PASS | 4 px a tick (file: 4) |
| keys-boxkeys | pane | pick "Busy day" (Tab to the drop-down, arrows) | PASS | drop-down "Busy day"; says "All good. The game is using this now." |
| keys-boxkeys | pane | Busy day: nine stars, the one caught stays caught | PASS | HUD 1 / 9; 8 stars out; caught [0] |
| keys-boxkeys | pane | Busy day: square faster and smaller, where it was | PASS | pace 4 -> 9 px a tick; size 28; at (156,104), before the pick (156,104) |
| keys-boxkeys | pane | a file that fails to come: said, drop-down put back, game unchanged | PASS | says "That file did not open. Try again."; drop-down "Busy day"; size 28 |
| keys-boxkeys | pane | pick it again: it comes (Giant square) | PASS | size 120; says "All good. The game is using this now."; HUD 1 / 5 |
| keys-boxkeys | pane | pick "One with a mistake": the line under it names line 7 and says the game keeps the last good file | PASS | says "Line 7: "speed" should be a number, not "fast". Write it like 4, with no quotes.The game keeps the last good file." |
| keys-boxkeys | pane | line 7 is marked and in view | PASS | marked 7; rows in view 5.0..11.5 |
| keys-boxkeys | pane | the game keeps the last good file (Giant square) | PASS | size 120; pace 3 -> 3 |
| keys-boxkeys | type | typing 9 for the speed (Tab to the text, TEXTAREA) | PASS | says "All good. The game is using this now." |
| keys-boxkeys | type | the game takes it: the square goes 9 a tick | PASS | pace 9; size 40 |
| keys-boxkeys | type | a comma taken out: the mistake is named with its line | PASS | says "Line 8: This is not a file the game can read yet. Look for a missing comma, quote or bracket near line 8.The game keeps the last good file."; marked 8 |
| keys-boxkeys | type | the game plays on with the last good file | PASS | pace 9; screen play |
| keys-boxkeys | type | the comma put back: All good, nothing marked | PASS | says "All good. The game is using this now." |
| keys-boxkeys | keys | Escape from the text hands the arrows back to the game | PASS | x 279 -> 324 |
| keys-boxkeys | keys | arrows in the text move the caret, not the square | PASS | square (324,104) -> (324,104) |
| keys-boxkeys | layout | the pane and the game never meet; drop-down >= 44 px; >= 3 lines of text show | PASS | {"over":false,"game":[0,0,377,360],"pane":[377,0,263,360],"select":48,"lines":10} |
| keys-boxkeys | errors | no page errors | PASS | none |
| touch-phone | start | tap Click to try, first-run screens, menu | PASS | screen menu |
| touch-phone | menu start | New game starts play (focus "Change it live Catch the stars. Then pick another file, or ") | PASS | play after 50 ms |
| touch-phone | play | the square moves; looked at 0.5 s and 3.5 s | PASS | square (300,160) -> (423.5689473735333,71.4860731579655); HUD 1 / 3 |
| touch-phone | play | a star is caught; HUD counts it | PASS | caught [1]; HUD 1 / 3 |
| touch-phone | play | Calm night pace | PASS | 4 px a tick (file: 4) |
| touch-phone | pane | pick "Busy day" (finger tap on the drop-down, choice from its list) | PASS | drop-down "Busy day"; says "All good. The game is using this now." |
| touch-phone | pane | Busy day: nine stars, the one caught stays caught | PASS | HUD 1 / 9; 8 stars out; caught [1] |
| touch-phone | pane | Busy day: square faster and smaller, where it was | PASS | pace 4 -> 9 px a tick; size 28; at (404,71), before the pick (404,71) |
| touch-phone | pane | a file that fails to come: said, drop-down put back, game unchanged | PASS | says "That file did not open. Try again."; drop-down "Busy day"; size 28 |
| touch-phone | pane | pick it again: it comes (Giant square) | PASS | size 120; says "All good. The game is using this now."; HUD 2 / 5 |
| touch-phone | pane | pick "One with a mistake": the line under it names line 7 and says the game keeps the last good file | PASS | says "Line 7: "speed" should be a number, not "fast". Write it like 4, with no quotes.The game keeps the last good file." |
| touch-phone | pane | line 7 is marked and in view | PASS | marked 7; rows in view 5.0..10.0 |
| touch-phone | pane | the game keeps the last good file (Giant square) | PASS | size 120; pace 3 -> 3 |
| touch-phone | type | typing 9 for the speed (finger tap on the text, TEXTAREA) | PASS | says "All good. The game is using this now." |
| touch-phone | type | the game takes it: the square goes 9 a tick | PASS | pace 9; size 40 |
| touch-phone | type | a comma taken out: the mistake is named with its line | PASS | says "Line 8: This is not a file the game can read yet. Look for a missing comma, quote or bracket near line 8.The game keeps the last good file."; marked 8 |
| touch-phone | type | the game plays on with the last good file | PASS | pace 9; screen play |
| touch-phone | type | the comma put back: All good, nothing marked | PASS | says "All good. The game is using this now." |
| touch-phone | layout | the pane and the game never meet; drop-down >= 44 px; >= 3 lines of text show | PASS | {"over":false,"game":[0,0,360,351],"pane":[0,351,360,290],"select":48,"lines":7} |
| touch-phone | errors | no page errors | PASS | none |
| touch-tablet | start | tap Click to try, first-run screens, menu | PASS | screen menu |
| touch-tablet | menu start | New game starts play (focus "Change it live Catch the stars. Then pick another file, or ") | PASS | play after 47 ms |
| touch-tablet | play | the square moves; looked at 0.5 s and 3.5 s | PASS | square (300,160) -> (420.3171329689667,73.81538702222957); HUD 1 / 3 |
| touch-tablet | play | a star is caught; HUD counts it | PASS | caught [1]; HUD 1 / 3 |
| touch-tablet | play | Calm night pace | PASS | 4 px a tick (file: 4) |
| touch-tablet | pane | pick "Busy day" (finger tap on the drop-down, choice from its list) | PASS | drop-down "Busy day"; says "All good. The game is using this now." |
| touch-tablet | pane | Busy day: nine stars, the one caught stays caught | PASS | HUD 1 / 9; 8 stars out; caught [1] |
| touch-tablet | pane | Busy day: square faster and smaller, where it was | PASS | pace 4 -> 9 px a tick; size 28; at (400,74), before the pick (400,74) |
| touch-tablet | pane | a file that fails to come: said, drop-down put back, game unchanged | PASS | says "That file did not open. Try again."; drop-down "Busy day"; size 28 |
| touch-tablet | pane | pick it again: it comes (Giant square) | PASS | size 120; says "All good. The game is using this now."; HUD 2 / 5 |
| touch-tablet | pane | pick "One with a mistake": the line under it names line 7 and says the game keeps the last good file | PASS | says "Line 7: "speed" should be a number, not "fast". Write it like 4, with no quotes.The game keeps the last good file." |
| touch-tablet | pane | line 7 is marked and in view | PASS | marked 7; rows in view 1.8..16.7 |
| touch-tablet | pane | the game keeps the last good file (Giant square) | PASS | size 120; pace 3 -> 3 |
| touch-tablet | type | typing 9 for the speed (finger tap on the text, TEXTAREA) | PASS | says "All good. The game is using this now." |
| touch-tablet | type | the game takes it: the square goes 9 a tick | PASS | pace 9; size 40 |
| touch-tablet | type | a comma taken out: the mistake is named with its line | PASS | says "Line 8: This is not a file the game can read yet. Look for a missing comma, quote or bracket near line 8.The game keeps the last good file."; marked 8 |
| touch-tablet | type | the game plays on with the last good file | PASS | pace 9; screen play |
| touch-tablet | type | the comma put back: All good, nothing marked | PASS | says "All good. The game is using this now." |
| touch-tablet | layout | the pane and the game never meet; drop-down >= 44 px; >= 3 lines of text show | PASS | {"over":false,"game":[0,0,810,572],"pane":[0,572,810,508],"select":48,"lines":16} |
| touch-tablet | errors | no page errors | PASS | none |
| pad-computer | start | A on Click to try, first-run screens, menu | PASS | screen menu |
| pad-computer | menu start | New game starts play (focus "New game") | PASS | play after 139 ms |
| pad-computer | play | the square moves; looked at 0.5 s and 3.5 s | PASS | square (300,160) -> (100,104); HUD 1 / 3 |
| pad-computer | play | a star is caught; HUD counts it | PASS | caught [0]; HUD 1 / 3 |
| pad-computer | play | Calm night pace | PASS | 4 px a tick (file: 4) |
| pad-computer | pane by pad | can the d-pad reach the drop-down or the text? (no criterion asks it: a note) | NOTE | focus walk: BODY:Stars 1 / 3 Thi > BODY:Stars 1 / 3 Thi > BODY:Stars 1 / 3 Thi > BODY:Stars 1 / 3 Thi > BODY:Stars 1 / 3 Thi > BODY:Stars 1 / 3 > BODY:Stars 1 / 3 > BODY:Stars 1 / 3 ; screen play |
| pad-computer | errors | no page errors | PASS | none |
| pad-boxkeys | start | A on Click to try, first-run screens, menu | PASS | screen menu |
| pad-boxkeys | menu start | New game starts play (focus "New game") | PASS | play after 138 ms |
| pad-boxkeys | play | the square moves; looked at 0.5 s and 3.5 s | PASS | square (300,160) -> (100,100); HUD 1 / 3 |
| pad-boxkeys | play | a star is caught; HUD counts it | PASS | caught [0]; HUD 1 / 3 |
| pad-boxkeys | play | Calm night pace | PASS | 4 px a tick (file: 4) |
| pad-boxkeys | pane by pad | can the d-pad reach the drop-down or the text? (no criterion asks it: a note) | NOTE | focus walk: BODY:Stars 1 / 3 Thi > BODY:Stars 1 / 3 Thi > BODY:Stars 1 / 3 Thi > BODY:Stars 1 / 3 Thi > BODY:Stars 1 / 3 Thi > BODY:Stars 1 / 3 > BODY:Stars 1 / 3 > BODY:Stars 1 / 3 ; screen play |
| pad-boxkeys | errors | no page errors | PASS | none |
| n6-computer | first read | the pane's first read of the level fails: what the visitor sees | NOTE | requests 1:fetch 2:fetch; text box 0 letters; says "All good. The game is using this now."; unhandled rejections ["TypeError: Failed to fetch"] |
| n6-computer | first read | the game still starts and plays | PASS | screen play |
| n6-computer | first read | picking another file and then Calm night brings the text back | PASS | text box 207 letters; says "All good. The game is using this now." |
| n6-computer | errors | page errors | NOTE | TypeError: Failed to fetch |
| starter-keys-computer | start | the starter on npm run dev opens to its menu | PASS | screen menu |
| starter-keys-computer | start | New game starts play | PASS | screen play |
| starter-keys-computer | play | the white square reaches the first goal; the goal moves to its next spot (260, 140) | PASS | reached 1; goal at {"x":260,"y":140} |
| starter-keys-computer | live | a good change saved: no reload, play goes on | PASS | page kept: true; tick 113 -> 203; card "" |
| starter-keys-computer | live | the next goal is where the changed file says (160, 90), not (20, 140) | PASS | reached 2; goal at {"x":160,"y":90} |
| starter-keys-computer | live | a broken file: the card "A file has a mistake" names the file and line | PASS | card "A file has a mistake content/level.json, line 16 Thing 2 in "goals" should be a number, not "middle". Write it like 260, with no quotes. The game keeps the last good file." |
| starter-keys-computer | live | the game goes on with the card up and the keys still play (the card has not taken the focus) | PASS | tick 282 -> 303; x 257 -> 194; focus BODY |
| starter-keys-computer | live | the card is still there 3 s later (it goes only when fixed or closed) | PASS | card "A file has a mistake content/level.json, line 16 Thing 2 in " |
| starter-keys-computer | live | half a file names its mistake; the whole one takes it and the card goes | PASS | half: "A file has a mistake content/level.json, line 4 This is not a file the game can read yet. Look for a missing comma, quote or bracket near li"; then: "" |
| starter-keys-computer | live | the cross closes the card (Tab Pause > Close, Enter) | PASS | card ""; screen play |
| starter-keys-computer | live | fixed: no card; the page was never loaded again | PASS | card ""; page kept true |
| starter-keys-computer | live | a change saved while the page was hidden: taken once it shows (no card, page kept) | PASS | screen play; card "" |
| starter-keys-computer | live | a screen file changed: the page loads again (as a words file does) | PASS | page loaded again: true |
| starter-keys-computer | errors | no page errors | PASS | none |
| starter-touch-tablet | start | the starter on npm run dev opens to its menu | PASS | screen menu |
| starter-touch-tablet | start | New game starts play | PASS | screen play |
| starter-touch-tablet | play | the white square reaches the first goal; the goal moves to its next spot (260, 140) | PASS | reached 1; goal at {"x":260,"y":140} |
| starter-touch-tablet | live | a good change saved: no reload, play goes on | PASS | page kept: true; tick 117 -> 207; card "" |
| starter-touch-tablet | live | the next goal is where the changed file says (160, 90), not (20, 140) | PASS | reached 2; goal at {"x":160,"y":90} |
| starter-touch-tablet | live | a broken file: the card "A file has a mistake" names the file and line | PASS | card "A file has a mistake content/level.json, line 16 Thing 2 in "goals" should be a number, not "middle". Write it like 260, with no quotes. The game keeps the last good file." |
| starter-touch-tablet | live | the game goes on with the card up and the touch still play (the card has not taken the focus) | PASS | tick 290 -> 314; x 260 -> 197; focus BODY |
| starter-touch-tablet | live | the card is still there 3 s later (it goes only when fixed or closed) | PASS | card "A file has a mistake content/level.json, line 16 Thing 2 in " |
| starter-touch-tablet | live | half a file names its mistake; the whole one takes it and the card goes | PASS | half: "A file has a mistake content/level.json, line 4 This is not a file the game can read yet. Look for a missing comma, quote or bracket near li"; then: "" |
| starter-touch-tablet | live | the cross closes the card (finger tap on the cross (44x44 px)) | PASS | card ""; screen play |
| starter-touch-tablet | live | fixed: no card; the page was never loaded again | PASS | card ""; page kept true |
| starter-touch-tablet | live | a change saved while the page was hidden: taken once it shows (no card, page kept) | PASS | screen play; card "" |
| starter-touch-tablet | live | a screen file changed: the page loads again (as a words file does) | PASS | page loaded again: true |
| starter-touch-tablet | errors | no page errors | PASS | none |
| starter-pad-computer | start | the starter on npm run dev opens to its menu | PASS | screen menu |
| starter-pad-computer | start | New game starts play | PASS | screen play |
| starter-pad-computer | play | the white square reaches the first goal; the goal moves to its next spot (260, 140) | PASS | reached 1; goal at {"x":260,"y":140} |
| starter-pad-computer | live | a good change saved: no reload, play goes on | PASS | page kept: true; tick 122 -> 213; card "" |
| starter-pad-computer | live | the next goal is where the changed file says (160, 90), not (20, 140) | PASS | reached 2; goal at {"x":160,"y":90} |
| starter-pad-computer | live | a broken file: the card "A file has a mistake" names the file and line | PASS | card "A file has a mistake content/level.json, line 16 Thing 2 in "goals" should be a number, not "middle". Write it like 260, with no quotes. The game keeps the last good file." |
| starter-pad-computer | live | the game goes on with the card up and the pad still play (the card has not taken the focus) | PASS | tick 290 -> 311; x 260 -> 200; focus BODY |
| starter-pad-computer | live | the card is still there 3 s later (it goes only when fixed or closed) | PASS | card "A file has a mistake content/level.json, line 16 Thing 2 in " |
| starter-pad-computer | live | half a file names its mistake; the whole one takes it and the card goes | PASS | half: "A file has a mistake content/level.json, line 4 This is not a file the game can read yet. Look for a missing comma, quote or bracket near li"; then: "" |
| starter-pad-computer | live | pad B with the card up | NOTE | screen play; card "A file has a mistake content/level.json," |
| starter-pad-computer | live | fixed: no card; the page was never loaded again | PASS | card ""; page kept true |
| starter-pad-computer | live | a change saved while the page was hidden: taken once it shows (no card, page kept) | PASS | screen play; card "" |
| starter-pad-computer | live | a screen file changed: the page loads again (as a words file does) | PASS | page loaded again: true |
| starter-pad-computer | errors | no page errors | PASS | none |
| starter-touch-box | start | the starter on npm run dev opens to its menu | PASS | screen menu |
| starter-touch-box | start | New game starts play | PASS | screen play |
| starter-touch-box | play | the white square reaches the first goal; the goal moves to its next spot (260, 140) | PASS | reached 1; goal at {"x":260,"y":140} |
| starter-touch-box | live | a good change saved: no reload, play goes on | PASS | page kept: true; tick 111 -> 202; card "" |
| starter-touch-box | live | the next goal is where the changed file says (160, 90), not (20, 140) | PASS | reached 2; goal at {"x":160,"y":90} |
| starter-touch-box | live | a broken file: the card "A file has a mistake" names the file and line | PASS | card "A file has a mistake content/level.json, line 16 Thing 2 in "goals" should be a number, not "middle". Write it like 260, with no quotes. The game keeps the last good file." |
| starter-touch-box | live | the game goes on with the card up and the touch still play (the card has not taken the focus) | PASS | tick 272 -> 294; x 260 -> 202.48040077361338; focus BODY |
| starter-touch-box | live | the card is still there 3 s later (it goes only when fixed or closed) | PASS | card "A file has a mistake content/level.json, line 16 Thing 2 in " |
| starter-touch-box | live | half a file names its mistake; the whole one takes it and the card goes | PASS | half: "A file has a mistake content/level.json, line 4 This is not a file the game can read yet. Look for a missing comma, quote or bracket near li"; then: "" |
| starter-touch-box | live | the cross closes the card (finger tap on the cross (44x44 px)) | PASS | card ""; screen play |
| starter-touch-box | live | fixed: no card; the page was never loaded again | PASS | card ""; page kept true |
| starter-touch-box | live | a change saved while the page was hidden: taken once it shows (no card, page kept) | PASS | screen play; card "" |
| starter-touch-box | live | a screen file changed: the page loads again (as a words file does) | PASS | page loaded again: true |
| starter-touch-box | errors | no page errors | PASS | none |
| tip-computer-en | tip | run 1: one of the game's tips, under the bar, whole; the same tip 3 s later | PASS | "You can pause any time." after 4545 ms (bar after 4537 ms); 3 s later "(gone)"; {"under":true,"whole":true,"tip":[470,377,340,24],"bar":[470,354,340,13]} |
| tip-computer-en | tip | run 1: the loading screen goes as soon as the files are in (no wait for the tip) | PASS | ready after 11561 ms (fonts held 4000 ms); tip left on screen: 0 |
| tip-computer-en | tip | run 2: one of the game's tips, under the bar, whole; the same tip 3 s later | PASS | "The yellow square never hides in a corner." after 4561 ms (bar after 4554 ms); 3 s later "The yellow square never hides in a corner."; {"under":true,"whole":true,"tip":[470,377,340,24],"bar":[470,354,340,13]} |
| tip-computer-en | tip | run 2: the loading screen goes as soon as the files are in (no wait for the tip) | PASS | ready after 8754 ms (fonts held 4000 ms); tip left on screen: 0 |
| tip-computer-en | tip | run 3: one of the game's tips, under the bar, whole; the same tip 3 s later | PASS | "The yellow square never hides in a corner." after 4504 ms (bar after 4498 ms); 3 s later "The yellow square never hides in a corner."; {"under":true,"whole":true,"tip":[470,377,340,24],"bar":[470,354,340,13]} |
| tip-computer-en | tip | run 3: the loading screen goes as soon as the files are in (no wait for the tip) | PASS | ready after 8736 ms (fonts held 4000 ms); tip left on screen: 0 |
| tip-computer-en | tip | run 4: one of the game's tips, under the bar, whole; the same tip 3 s later | PASS | "You can pause any time." after 4547 ms (bar after 4541 ms); 3 s later "You can pause any time."; {"under":true,"whole":true,"tip":[470,377,340,24],"bar":[470,354,340,13]} |
| tip-computer-en | tip | run 4: the loading screen goes as soon as the files are in (no wait for the tip) | PASS | ready after 8700 ms (fonts held 4000 ms); tip left on screen: 0 |
| tip-computer-en | tip | picked at random each time the screen shows (4 loads) | PASS | tips seen: "You can pause any time.", "The yellow square never hides in a corner." |
| tip-phone-en | tip | run 1: one of the game's tips, under the bar, whole; the same tip 3 s later | PASS | "You can pause any time." after 4500 ms (bar after 4491 ms); 3 s later "(gone)"; {"under":true,"whole":true,"tip":[26,337,309,24],"bar":[26,314,309,13]} |
| tip-phone-en | tip | run 1: the loading screen goes as soon as the files are in (no wait for the tip) | PASS | ready after 11623 ms (fonts held 4000 ms); tip left on screen: 0 |
| tip-phone-en | tip | run 2: one of the game's tips, under the bar, whole; the same tip 3 s later | PASS | "You can pause any time." after 4548 ms (bar after 4543 ms); 3 s later "You can pause any time."; {"under":true,"whole":true,"tip":[26,337,309,24],"bar":[26,314,309,13]} |
| tip-phone-en | tip | run 2: the loading screen goes as soon as the files are in (no wait for the tip) | PASS | ready after 8743 ms (fonts held 4000 ms); tip left on screen: 0 |
| tip-phone-en | tip | run 3: one of the game's tips, under the bar, whole; the same tip 3 s later | PASS | "The yellow square never hides in a corner." after 4499 ms (bar after 4491 ms); 3 s later "The yellow square never hides in a corner."; {"under":true,"whole":true,"tip":[26,325,309,48],"bar":[26,302,309,13]} |
| tip-phone-en | tip | run 3: the loading screen goes as soon as the files are in (no wait for the tip) | PASS | ready after 8717 ms (fonts held 4000 ms); tip left on screen: 0 |
| tip-phone-en | tip | run 4: one of the game's tips, under the bar, whole; the same tip 3 s later | PASS | "You can pause any time." after 4481 ms (bar after 4476 ms); 3 s later "You can pause any time."; {"under":true,"whole":true,"tip":[26,337,309,24],"bar":[26,314,309,13]} |
| tip-phone-en | tip | run 4: the loading screen goes as soon as the files are in (no wait for the tip) | PASS | ready after 8675 ms (fonts held 4000 ms); tip left on screen: 0 |
| tip-phone-en | tip | picked at random each time the screen shows (4 loads) | PASS | tips seen: "You can pause any time.", "The yellow square never hides in a corner." |
| tip-tablet-en | tip | run 1: one of the game's tips, under the bar, whole; the same tip 3 s later | PASS | "The yellow square never hides in a corner." after 4548 ms (bar after 4541 ms); 3 s later "(gone)"; {"under":true,"whole":true,"tip":[235,557,340,24],"bar":[235,534,340,13]} |
| tip-tablet-en | tip | run 1: the loading screen goes as soon as the files are in (no wait for the tip) | PASS | ready after 11548 ms (fonts held 4000 ms); tip left on screen: 0 |
| tip-tablet-en | tip | run 2: one of the game's tips, under the bar, whole; the same tip 3 s later | PASS | "The yellow square never hides in a corner." after 4533 ms (bar after 4527 ms); 3 s later "The yellow square never hides in a corner."; {"under":true,"whole":true,"tip":[235,557,340,24],"bar":[235,534,340,13]} |
| tip-tablet-en | tip | run 2: the loading screen goes as soon as the files are in (no wait for the tip) | PASS | ready after 8668 ms (fonts held 4000 ms); tip left on screen: 0 |
| tip-tablet-en | tip | run 3: one of the game's tips, under the bar, whole; the same tip 3 s later | PASS | "The yellow square never hides in a corner." after 4514 ms (bar after 4509 ms); 3 s later "The yellow square never hides in a corner."; {"under":true,"whole":true,"tip":[235,557,340,24],"bar":[235,534,340,13]} |
| tip-tablet-en | tip | run 3: the loading screen goes as soon as the files are in (no wait for the tip) | PASS | ready after 8678 ms (fonts held 4000 ms); tip left on screen: 0 |
| tip-tablet-en | tip | run 4: one of the game's tips, under the bar, whole; the same tip 3 s later | PASS | "The yellow square never hides in a corner." after 4506 ms (bar after 4501 ms); 3 s later "The yellow square never hides in a corner."; {"under":true,"whole":true,"tip":[235,557,340,24],"bar":[235,534,340,13]} |
| tip-tablet-en | tip | run 4: the loading screen goes as soon as the files are in (no wait for the tip) | PASS | ready after 8651 ms (fonts held 4000 ms); tip left on screen: 0 |
| tip-tablet-en | tip | picked at random each time the screen shows (4 loads) | NOTE | tips seen: "The yellow square never hides in a corner." |
| tip-box-en | tip | run 1: one of the game's tips, under the bar, whole; the same tip 3 s later | PASS | "The yellow square never hides in a corner." after 4525 ms (bar after 4514 ms); 3 s later "(gone)"; {"under":true,"whole":true,"tip":[150,197,340,24],"bar":[150,174,340,13]} |
| tip-box-en | tip | run 1: the loading screen goes as soon as the files are in (no wait for the tip) | PASS | ready after 11607 ms (fonts held 4000 ms); tip left on screen: 0 |
| tip-box-en | tip | run 2: one of the game's tips, under the bar, whole; the same tip 3 s later | PASS | "You can pause any time." after 4509 ms (bar after 4496 ms); 3 s later "You can pause any time."; {"under":true,"whole":true,"tip":[150,197,340,24],"bar":[150,174,340,13]} |
| tip-box-en | tip | run 2: the loading screen goes as soon as the files are in (no wait for the tip) | PASS | ready after 8729 ms (fonts held 4000 ms); tip left on screen: 0 |
| tip-box-en | tip | run 3: one of the game's tips, under the bar, whole; the same tip 3 s later | PASS | "You can pause any time." after 4499 ms (bar after 4493 ms); 3 s later "You can pause any time."; {"under":true,"whole":true,"tip":[150,197,340,24],"bar":[150,174,340,13]} |
| tip-box-en | tip | run 3: the loading screen goes as soon as the files are in (no wait for the tip) | PASS | ready after 8830 ms (fonts held 4000 ms); tip left on screen: 0 |
| tip-box-en | tip | run 4: one of the game's tips, under the bar, whole; the same tip 3 s later | PASS | "You can pause any time." after 4546 ms (bar after 4540 ms); 3 s later "You can pause any time."; {"under":true,"whole":true,"tip":[150,197,340,24],"bar":[150,174,340,13]} |
| tip-box-en | tip | run 4: the loading screen goes as soon as the files are in (no wait for the tip) | PASS | ready after 8806 ms (fonts held 4000 ms); tip left on screen: 0 |
| tip-box-en | tip | picked at random each time the screen shows (4 loads) | PASS | tips seen: "The yellow square never hides in a corner.", "You can pause any time." |
| menu-keys-computer | no save | first visit: past the first questions to the menu | PASS | screen menu |
| menu-keys-computer | no save | the menu offers New game first (no save yet), with focus on it | PASS | buttons New game / Settings › / Bring in a save / Close; focus "New game" |
| menu-keys-computer | no save | New game starts at once: no loading screen, play within 2 frames of the press | PASS | 1 frames to the first tick; loading screen false; episode one; level-2.json fetched 0 |
| menu-keys-computer | no save | play runs (looked at 0.5 s and 3.5 s) | PASS | ticks 32 -> 214 |
| menu-keys-computer | episodes | episode two's file is not read while episode one plays | PASS | level-2.json fetched 0 |
| menu-keys-computer | episodes | win card Next, then the next-episode button: episode two plays, its file read once | PASS | win: Next episode › / Play again / Credits › / Main menu; next: Play next episode / Main menu; episode two; level-2.json fetched 1 |
| menu-keys-computer | with a save | back on the page: to the menu | PASS | screen menu |
| menu-keys-computer | with a save | the menu offers Continue first, then New game; focus on Continue | PASS | buttons Continue / New game / Settings ›; focus "Continue" |
| menu-keys-computer | with a save | episode two's file is read quietly on the menu, before the press | PASS | level-2.json fetched 1 on the menu |
| menu-keys-computer | with a save | Continue opens Your saves (focus "Autosave Stars 0 · Under 1 min"); the newest save starts at once: no loading screen, play within 2 frames, in episode two | PASS | 1 frames; loading screen false; episode two; level-2.json fetched 1 |
| menu-keys-computer | with a save | the other button, New game, still works (starts episode one) | PASS | 11 frames; asked ""; episode one; loading screen false |
| menu-keys-computer | errors | no page errors | PASS | none |
| menu-touch-tablet | no save | first visit: past the first questions to the menu | PASS | screen menu |
| menu-touch-tablet | no save | the menu offers New game first (no save yet), with focus on it | PASS | buttons New game / Settings › / Bring in a save; focus "Test Game New game Settings ›Bring in a save" |
| menu-touch-tablet | no save | New game starts at once: no loading screen, play within 2 frames of the press | PASS | 2 frames to the first tick; loading screen false; episode one; level-2.json fetched 0 |
| menu-touch-tablet | no save | play runs (looked at 0.5 s and 3.5 s) | PASS | ticks 31 -> 214 |
| menu-touch-tablet | episodes | episode two's file is not read while episode one plays | PASS | level-2.json fetched 0 |
| menu-touch-tablet | episodes | win card Next, then the next-episode button: episode two plays, its file read once | PASS | win: Next episode › / Play again / Credits › / Main menu; next: Play next episode / Main menu; episode two; level-2.json fetched 1 |
| menu-touch-tablet | with a save | back on the page: to the menu | PASS | screen menu |
| menu-touch-tablet | with a save | the menu offers Continue first, then New game; focus on Continue | PASS | buttons Continue / New game / Settings ›; focus "Test Game Continue New game Settings ›" |
| menu-touch-tablet | with a save | episode two's file is read quietly on the menu, before the press | PASS | level-2.json fetched 1 on the menu |
| menu-touch-tablet | with a save | Continue opens Your saves (focus "Your saves Autosave Stars 0 "); the newest save starts at once: no loading screen, play within 2 frames, in episode two | PASS | 2 frames; loading screen false; episode two; level-2.json fetched 1 |
| menu-touch-tablet | with a save | the other button, New game, still works (starts episode one) | PASS | 2 frames; asked ""; episode one; loading screen false |
| menu-touch-tablet | errors | no page errors | PASS | none |
| menu-touch-box | no save | first visit: past the first questions to the menu | PASS | screen menu |
| menu-touch-box | no save | the menu offers New game first (no save yet), with focus on it | PASS | buttons New game / Settings › / Bring in a save; focus "Test Game New game Settings ›Bring in a save" |
| menu-touch-box | no save | New game starts at once: no loading screen, play within 2 frames of the press | PASS | 2 frames to the first tick; loading screen false; episode one; level-2.json fetched 0 |
| menu-touch-box | no save | play runs (looked at 0.5 s and 3.5 s) | PASS | ticks 31 -> 213 |
| menu-touch-box | episodes | episode two's file is not read while episode one plays | PASS | level-2.json fetched 0 |
| menu-touch-box | episodes | win card Next, then the next-episode button: episode two plays, its file read once | PASS | win: Next episode › / Play again / Credits › / Main menu; next: Play next episode / Main menu; episode two; level-2.json fetched 1 |
| menu-touch-box | with a save | back on the page: to the menu | PASS | screen menu |
| menu-touch-box | with a save | the menu offers Continue first, then New game; focus on Continue | PASS | buttons Continue / New game / Settings ›; focus "Test Game Continue New game Settings ›" |
| menu-touch-box | with a save | episode two's file is read quietly on the menu, before the press | PASS | level-2.json fetched 1 on the menu |
| menu-touch-box | with a save | Continue opens Your saves (focus "Your saves Autosave Stars 0 "); the newest save starts at once: no loading screen, play within 2 frames, in episode two | PASS | 2 frames; loading screen false; episode two; level-2.json fetched 1 |
| menu-touch-box | with a save | the other button, New game, still works (starts episode one) | PASS | 2 frames; asked ""; episode one; loading screen false |
| menu-touch-box | errors | no page errors | PASS | none |
| menu-pad-computer | no save | first visit: past the first questions to the menu | PASS | screen menu |
| menu-pad-computer | no save | the menu offers New game first (no save yet), with focus on it | PASS | buttons New game / Settings › / Bring in a save / Close; focus "New game" |
| menu-pad-computer | no save | New game starts at once: no loading screen, play within 2 frames of the press | PASS | 2 frames to the first tick; loading screen false; episode one; level-2.json fetched 0 |
| menu-pad-computer | no save | play runs (looked at 0.5 s and 3.5 s) | PASS | ticks 37 -> 220 |
| menu-pad-computer | episodes | episode two's file is not read while episode one plays | PASS | level-2.json fetched 0 |
| menu-pad-computer | episodes | win card Next, then the next-episode button: episode two plays, its file read once | PASS | win: Next episode › / Play again / Credits › / Main menu; next: Play next episode / Main menu; episode two; level-2.json fetched 1 |
| menu-pad-computer | with a save | back on the page: to the menu | PASS | screen menu |
| menu-pad-computer | with a save | the menu offers Continue first, then New game; focus on Continue | PASS | buttons Continue / New game / Settings ›; focus "Continue" |
| menu-pad-computer | with a save | episode two's file is read quietly on the menu, before the press | PASS | level-2.json fetched 1 on the menu |
| menu-pad-computer | with a save | Continue opens Your saves (focus "Autosave Stars 0 · Under 1 min"); the newest save starts at once: no loading screen, play within 2 frames, in episode two | PASS | 2 frames; loading screen false; episode two; level-2.json fetched 1 |
| menu-pad-computer | with a save | the other button, New game, still works (starts episode one) | PASS | 18 frames; asked ""; episode one; loading screen false |
| menu-pad-computer | errors | no page errors | PASS | none |
| menu-keys-boxkeys | no save | first visit: past the first questions to the menu | PASS | screen menu |
| menu-keys-boxkeys | no save | the menu offers New game first (no save yet), with focus on it | PASS | buttons New game / Settings › / Bring in a save / Close; focus "New game" |
| menu-keys-boxkeys | no save | New game starts at once: no loading screen, play within 2 frames of the press | PASS | 1 frames to the first tick; loading screen false; episode one; level-2.json fetched 0 |
| menu-keys-boxkeys | no save | play runs (looked at 0.5 s and 3.5 s) | PASS | ticks 32 -> 213 |
| menu-keys-boxkeys | episodes | episode two's file is not read while episode one plays | PASS | level-2.json fetched 0 |
| menu-keys-boxkeys | episodes | win card Next, then the next-episode button: episode two plays, its file read once | PASS | win: Next episode › / Play again / Credits › / Main menu; next: Play next episode / Main menu; episode two; level-2.json fetched 1 |
| menu-keys-boxkeys | with a save | back on the page: to the menu | PASS | screen menu |
| menu-keys-boxkeys | with a save | the menu offers Continue first, then New game; focus on Continue | PASS | buttons Continue / New game / Settings ›; focus "Continue" |
| menu-keys-boxkeys | with a save | episode two's file is read quietly on the menu, before the press | PASS | level-2.json fetched 1 on the menu |
| menu-keys-boxkeys | with a save | Continue opens Your saves (focus "Autosave Stars 0 · Under 1 min"); the newest save starts at once: no loading screen, play within 2 frames, in episode two | PASS | 1 frames; loading screen false; episode two; level-2.json fetched 1 |
| menu-keys-boxkeys | with a save | the other button, New game, still works (starts episode one) | PASS | 10 frames; asked ""; episode one; loading screen false |
| menu-keys-boxkeys | errors | no page errors | PASS | none |
| site-computer | site | the home page has a "Change it live" row, after "Record and replay" | PASS | {"text":"Change it live","href":"https://automata-site-preview.ruken-beta.workers.dev/examples/change-it-live/","img":null}; text order live@303 replay@285 |
| site-computer | site | its link opens the "Change it live" example, its pane there | PASS | url https://automata-site-preview.ruken-beta.workers.dev/examples/change-it-live/; example at https://automata-examples-preview.ruken-beta.workers.dev/change-it-live/ |
| site-computer | errors | no page errors | PASS | none |
| site-phone | site | the home page has a "Change it live" row, after "Record and replay" | PASS | {"text":"Change it live","href":"https://automata-site-preview.ruken-beta.workers.dev/examples/change-it-live/","img":null}; text order live@271 replay@253 |
| site-phone | site | its link opens the "Change it live" example, its pane there | PASS | url https://automata-site-preview.ruken-beta.workers.dev/examples/change-it-live/; example at https://automata-examples-preview.ruken-beta.workers.dev/change-it-live/ |
| site-phone | errors | no page errors | PASS | none |
| site-tablet | site | the home page has a "Change it live" row, after "Record and replay" | PASS | {"text":"Change it live","href":"https://automata-site-preview.ruken-beta.workers.dev/examples/change-it-live/","img":null}; text order live@303 replay@285 |
| site-tablet | site | its link opens the "Change it live" example, its pane there | PASS | url https://automata-site-preview.ruken-beta.workers.dev/examples/change-it-live/; example at https://automata-examples-preview.ruken-beta.workers.dev/change-it-live/ |
| site-tablet | errors | no page errors | PASS | none |
| check-starter | automata check | a level with a typo ("far" for a number): named with its file and line, no Zod words | PASS | public/content/level.json, line 7: Thing 2 in "goals" should be a number, not "far". Write it like 260, with no quotes. (exit 1) |
| check-starter | automata check | the file put back: check passes | PASS | All good. The game is ready to play. |
