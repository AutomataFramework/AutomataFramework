226c948 PASS

# Step 8 Record and replay: end-to-end walk (8-w, SE-1)

- Task: 8-w, the slice-end walk of step 8 Record and replay (spec `specs/2026-12-09-step-8-record-and-replay-design.md`).
- Last commit: rechecked Framework main 226c948 (#218) and Examples main 46159d6 (#85); first walk was on Framework
  f8dbce7, Examples 6036a69 (pin `0.0.1-preview.187.sha-df54e57`), Site 3d0e9ec.
- Next step: none for the walk; the Examples strip shows #218's fix once its shell pin moves past 187.
- Open decisions: none.

## Recheck at 226c948 (2026-12-16 00:20 to 00:45 UTC)

First walk: `f8dbce7 FAIL: 2 important`. Rerun on the live main previews after Framework #218 (226c948) and Examples
#85 (46159d6): the failed journeys and the ones #218 touched. Same ways of driving as below. Shots in
`/mnt/project-files/step-8-slice-end/walk/` (`framed-*`, `debug-touch-*`, `flag-*`); new scripts `framed.cjs`,
`framed-all.cjs`, `flag.cjs`, `pad-cover.cjs` in `walk-scripts/`.

- F1 replay hints at 640x360 (test game framed with the controls strip, as the journeys' `framed()`): PASS in all 12
  of keys, pad, touch x English, Spanish x Normal text, Bigger text 2. Keyboard: four hints on two rows, "Close Esc"
  52-135 px on row 2, the line ends at 588, Next arrow at 592 (es "Cerrar Esc" 52-141). Pad: one row, "Close B" 422-490
  (es "Cerrar B" 500-576). Touch: "Tap a button" / "Toca un botón". No hint cut, none under an arrow.
- Saved sign after Save video (touched by #218): PASS in every one of the 12. Whole, inside the stage, cut nowhere,
  over no button or bar (en 271x44 px, Bigger text 2 255x88, es 277x68). Note for the design round: for its 2 s it sits
  over the HUD's middle "Time" / "Tiempo" chip.
- F2 debug window by finger: PASS. `debug-touch` tablet (60 ms taps) and 212 box (250 ms): tap 25% -> speed 0.24, tap
  again -> 0.24, Normal -> 1, again -> 1; each tap acts where the finger is. `tg-walk` touch tablet: Speed 25% gives 29
  ticks in 2 s, Normal 109; open, drag and fold pass.
- Flag (Examples 46159d6, keys, computer): three gates PASS; right of the pole and under the cloth gives no win (grey
  pole drawn, `flag-keys-computer-02-under-the-flag.png`); up into the red cloth wins; a full keyboard round through
  the pole to the win card, the replay and its saves pass.
- The example still pins shell preview 187, so its strip has no #218 fix yet: the shell fixes were judged on the
  Framework preview only, as asked.
- Not findings: pad A on the framed cover does nothing while the page is still loading, and works 8 s after load
  (`pad-cover.cjs`). The example's keyboard run then walked into Language instead of Accessibility on the way to the
  drop-downs (script timing, as on the first walk's first box run); drop-downs were not in this rerun's scope and
  passed in the first walk.
- Still open from the first walk (pre-existing, queue rows owed): a d-pad held into the win card moves focus to Main
  menu after about 1 s.

Walker: a fresh thread (Opus 5.5, medium) that built nothing in step 8. Walked 2026-12-15 22:50 to 23:25 UTC on the
live main previews: `automata-examples-preview/record-and-replay/`, `automata-framework-preview/` (`?debug`) and
`automata-site-preview/`. Every step was a real key, a stand-in pad button (a standard-layout pad given to
`navigator.getGamepads`, as the journeys do), a finger (Chromium's touch driver: down, move, up) or a mouse press on the
page, read back from the page. `window.__automata` was used only to read: the screen's name, the tick, the HUD values,
`replay()` and `speed()`, and `debug.at()` to find the debug window's lines. Shots:
`/mnt/project-files/step-8-slice-end/walk/` (named in the evidence). Scripts and the raw log:
`/mnt/project-files/step-8-slice-end/walk-scripts/` (`keys-example.cjs`, `touch-example.cjs`, `pad-example.cjs`,
`tg-walk.cjs`, `site.cjs`, `edges.cjs`, the probes `strip.cjs`, `debug-touch.cjs`, `hold-into-win.cjs`; `results.tsv`).

Sizes: computer 1280x720; tablet 810x1080 with touch (upright: "Play upright anyway"); small phone 360x640 with touch
(asks to turn the screen), then turned to 640x360, which is the example's 212 px box; the 212 px box with keys and a pad
(640x360 window). Graphify (Framework, index e97413a): `graphify_tests_for film.ts` links only `film.test.ts` (the
saves have no journey on the feature map; walked here by hand); `createViewer` found in `replay/viewer.ts`.

**Result: 200 steps, 197 PASS, 3 FAIL (2 Important findings).** The round to the flag, the win card, every replay
command, Save picture and Save video, Game speed and every Accessibility drop-down pass by touch, keys and pad at every
size. The two findings are the keyboard strip's last hint cut in the 212 px box, and finger taps on the debug window.

## FAIL (Important)

1. UNIT: the controls strip's replay hints (`packages/shell/src/features/controls-banner/`). TAG: Important.
   REQUIREMENT: REVIEW.md lesson 4 (a shell part measured in the example's 212 px box; a word cut is Important) and the
   standing rule "no two controls overlap". REASON: in the replay, the keyboard slide's last hint "Close Esc" runs under
   the strip's Next arrow: the "Esc" key cap is cut. EVIDENCE: `strip.cjs boxkeys` at 640x360: "Esc" spans 567-605 px,
   its slide is clipped at 588 and the Next arrow starts at 592; shot `keys-boxkeys-06-replay-3.5s.png` (and
   `strip-boxkeys-replay.png`). The pad slide fits ("cut: none", `pad-boxkeys-02-replay.png`); Spanish words are
   longer and were not measured. EXPECTED: every replay hint whole in the 212 px box, in English and Spanish, at Normal
   text and Bigger text 2. FIX: the strip's replay hints only (wrap to a second line, or shorter hints in narrow
   strips), in `controls-banner/`; add a 640 by 360 measure of the keyboard slide in a replay to
   `controls-banner.spec.ts`.
2. UNIT: the debug window's lines by finger (`packages/shell/src/features/debug/`, `debug-frame/`). TAG: Important.
   REQUIREMENT: criterion 22 (the Speed line runs the game at the speed set, Normal puts it back) and the standing
   rule "touch first". REASON: on a touch screen each tap acts where the finger was the time before: the first tap on
   Speed does nothing, and the next tap, on Normal, drags the Speed slider to 1000% instead. EVIDENCE:
   `debug-touch.cjs tablet 60` (and `250`, `box 80`): tap 25% -> speed 1 (nothing); tap 25% again -> 0.24; tap Normal
   -> 10; tap Normal again -> 1. With the mouse the same line passes (`tg-keys-computer`: 24%, 30 ticks in 2 s, Normal
   120). In the touch walk the round ran out at 1000% (`tg-touch-tablet` first run). EXPECTED: one finger tap presses
   what is under it, as one click does. FIX: give Dear ImGui the finger's position (a move) a frame before its down,
   and the up after, in the debug window's input wiring only; add a finger case to `debug-window.spec.ts`'s Speed test
   on the small phone.

## Seen on the way (not FAILs of this walk)

- Pre-existing: a d-pad direction still held when the win card comes up moves the focus off "Watch the replay" after
  about a second (focus at 0.5 s, 1.5 s, 3 s: Watch the replay, Main menu, Main menu; `hold-into-win.cjs pad`). The
  pad reader's `rest` (a held direction waits the whole delay again as a screen opens) is older than step 8. A player
  who holds right through the flag lands on Main menu. Queue it.
- Nit (for the design round): a pad player is told nowhere that X saves a video and Y a picture; the strip's replay
  slide names A, the d-pad, LB/RB and B only (`pad-computer-02-replay.png`).
- Note: no game on the previews offers ready-made layouts, so the "Ready-made layouts" drop-down on Controls was not
  on screen to walk; the test game's Controls shows only "Your keys" (or "Your buttons" after a pad), and on a
  touch-only tablet no drop-down at all (correct: no keys, no pad). Its journey runs in `drop-downs.spec.ts`.
- Note: the folded debug bar stays where the window was dragged, so it can sit on a card (`tg-keys-computer-06`); it is
  the player's own placement.
- Note: the replay's checkpoint dots sit above the line, not on it, at every size (for the design round).

## Edge cases

- Leaving mid-request: Escape while a video is being made is Stop (the strip says "Stop Esc"); no file is saved, the
  replay is put back where it was (it had ended: "Watch again", 0:06 / 0:06), Space plays it from the start, a second
  Escape closes it, and reopened it plays from the start (`edges.cjs`). PASS.
- Slow or failed network: offline from the start of play, the round, the win, the replay and two jumps work; the film
  camera is hidden (the video maker never loaded), a picture still saves; back online, the next replay shows the film
  camera (`edges.cjs`, `edges-computer-01-offline-replay.png`). PASS.
- The smallest phone: 360x640 asks to turn the screen; turned (640x360, the 212 px box) every touch step passes
  (`touch-phone`). PASS.
- WebKit: not in this container; Framework ci run 49646343226 at f8dbce7 ran all ten browser pieces green, whose tablet
  profile is WebKit (`playwright.config.ts`); the owner's walk covers Safari on the iPad.

## Steps

One line per step: walk, journey, step, result, evidence. Three lines of the raw log were judged again by hand, said
in their evidence: a Site check that looked for a picture inside the row (the share picture is the page's `og:image`,
fetched: 200, PNG, `site-share-picture.png`), a reopen check that missed that Escape is Stop while saving, and a
Controls return on a tablet that has no drop-down. The held-pad line is under "Seen on the way".

| Walk | Journey | Step | Result | Evidence |
| --- | --- | --- | --- | --- |
| keys-computer | start | Tab to Click to try, Enter, first-run screens by keys, menu | PASS | tabs 0; met pick-language @ "Pick your language English ✓E" > pick-language @ "English ✓" > pick-language @ "Español" > pick-language @ "Português" > pick-language @ "日本語" > pick-language @ "中文" > pick-language @ "한국어" > pick-language @ "Go on" |
| keys-computer | round | Enter on New game starts play | PASS | focus "New game", screen play |
| keys-computer | round | arrow keys steer through the three gates; HUD counts up | PASS | HUD start "0 / 3", after each leg: 0 / 3 / 1 / 3 / 1 / 3 / 2 / 3 / 2 / 3 / 3 / 3 / 3 / 3 / 3 / 3 |
| keys-computer | round | touching the flag after 3 gates slows, then the win card | PASS | screen win |
| keys-computer | win card | "Watch the replay" is the main, focused button | PASS | focus "Watch the replay"; buttons Watch the replay / Play again / Main menu / Full screen / Mute |
| keys-computer | replay | Enter opens the replay, playing from the start | PASS | {"tick":1,"first":0,"last":538,"speed":"normal","same":null} |
| keys-computer | replay | it plays by itself (looked at 3 s apart) | PASS | tick 34 -> 215; HUD 0 / 3 |
| keys-computer | replay | Space pauses; the button reads Play | PASS | tick 218 = 218, button "Play" |
| keys-computer | replay | Left jumps back 5 s (or to the start) | PASS | 218 -> 0 (first 0) |
| keys-computer | replay | Right jumps forward 5 s | PASS | 0 -> 300 (last 538) |
| keys-computer | replay | Down Slow, Up Up Fast, Down Normal; the bar shows it | PASS | slow, fast, normal; checked "Normal" |
| keys-computer | replay | the line has a dot for each gate | PASS | 3 dots |
| keys-computer | replay | it ends on "Watch again" | PASS | button "Watch again" |
| keys-computer | replay | Space on Watch again starts it over | PASS | {"tick":25,"first":0,"last":538,"speed":"normal","same":null} |
| keys-computer | replay | Tab walks the bar, the cross and the save buttons, focus visible | PASS | Close [none 3px false] ; close-css:chip pausebtn cross outline:rgb(19, 26, 34) none 3px shadow:none matches-focus-visible:true ; Save the video [solid 3px false] ; Save a picture of this moment [solid 3px false] ; Pause [solid 3px false] ; Replay [solid 3px false] ; Slow [solid 3px false] ; Normal [solid 3px false] ; Fast [solid 3px false] ; Full screen [solid 3px false] ; Mute [solid 3px false] ; |
| keys-computer | save | Save picture saves a picture of the moment and says so | PASS | file record-and-replay 2026-12-15 22-51 0-01.png; said "Picture saved to this device" |
| keys-computer | save | Save video makes an MP4 of the round and puts the replay back | PASS | file record-and-replay 2026-12-15 22-51.mp4; said "Video saved to this device"; replay after {"tick":59,"first":0,"last":538,"speed":"normal","same":null} |
| keys-computer | replay | Escape closes the replay back to the win card | PASS | screen win |
| keys-computer | drop-downs | first visit: all four closed | PASS | quick-help:closed seeing:closed hearing:closed playing:closed |
| keys-computer | drop-downs | Down walks headings and open rows; Enter opens one and closes the other | PASS | quick-help:open seeing:closed hearing:closed playing:closed / quick-help:closed seeing:open hearing:closed playing:closed / quick-help:closed seeing:closed hearing:open playing:closed / quick-help:closed seeing:closed hearing:closed playing:open |
| keys-computer | game speed | Left three times on Game speed: 100% -> 70% | PASS | kept 100 -> 70; focus "Game speed"; row "Game speed 70%" |
| keys-computer | drop-downs | Escape leaves; on return the last-opened (Playing) is open | PASS | left to settings; quick-help:closed seeing:closed hearing:closed playing:open |
| keys-computer | game speed | at 70% the game runs about 126 ticks in 3 s | PASS | 126 ticks in 3 s (100% = 180); speed() 0.7 |
| keys-computer | errors | no page errors | PASS | none |
| keys-boxkeys | start | Tab to Click to try, Enter, first-run screens by keys, menu | PASS | tabs 0; met pick-language @ "Pick your language English ✓E" > pick-language @ "English ✓" > pick-language @ "Español" > pick-language @ "Português" > pick-language @ "日本語" > pick-language @ "中文" > pick-language @ "한국어" > pick-language @ "Go on" |
| keys-boxkeys | round | Enter on New game starts play | PASS | focus "New game", screen play |
| keys-boxkeys | round | arrow keys steer through the three gates; HUD counts up | PASS | HUD start "0 / 3", after each leg: 0 / 3 / 1 / 3 / 1 / 3 / 2 / 3 / 2 / 3 / 3 / 3 / 3 / 3 / 3 / 3 |
| keys-boxkeys | round | touching the flag after 3 gates slows, then the win card | PASS | screen win |
| keys-boxkeys | win card | "Watch the replay" is the main, focused button | PASS | focus "Watch the replay"; buttons Watch the replay / Play again / Main menu / Full screen / Mute |
| keys-boxkeys | replay | Enter opens the replay, playing from the start | PASS | {"tick":1,"first":0,"last":538,"speed":"normal","same":null} |
| keys-boxkeys | replay | it plays by itself (looked at 3 s apart) | PASS | tick 34 -> 214; HUD 0 / 3 |
| keys-boxkeys | replay | Space pauses; the button reads Play | PASS | tick 217 = 217, button "Play" |
| keys-boxkeys | replay | Left jumps back 5 s (or to the start) | PASS | 217 -> 0 (first 0) |
| keys-boxkeys | replay | Right jumps forward 5 s | PASS | 0 -> 300 (last 538) |
| keys-boxkeys | replay | Down Slow, Up Up Fast, Down Normal; the bar shows it | PASS | slow, fast, normal; checked "Normal" |
| keys-boxkeys | replay | the line has a dot for each gate | PASS | 3 dots |
| keys-boxkeys | replay | it ends on "Watch again" | PASS | button "Watch again" |
| keys-boxkeys | replay | Space on Watch again starts it over | PASS | {"tick":24,"first":0,"last":538,"speed":"normal","same":null} |
| keys-boxkeys | replay | Tab walks the bar, the cross and the save buttons, focus visible | PASS | Close [none 3px false] ; close-css:chip pausebtn cross outline:rgb(19, 26, 34) none 3px shadow:none matches-focus-visible:true ; Save the video [solid 3px false] ; Save a picture of this moment [solid 3px false] ; Pause [solid 3px false] ; Replay [solid 3px false] ; Slow [solid 3px false] ; Normal [solid 3px false] ; Fast [solid 3px false] ; Full screen [solid 3px false] ; Mute [solid 3px false] ; |
| keys-boxkeys | save | Save picture saves a picture of the moment and says so | PASS | file record-and-replay 2026-12-15 22-55 0-01.png; said "Picture saved to this device" |
| keys-boxkeys | save | Save video makes an MP4 of the round and puts the replay back | PASS | file record-and-replay 2026-12-15 22-55.mp4; said "Video saved to this device"; replay after {"tick":57,"first":0,"last":538,"speed":"normal","same":null} |
| keys-boxkeys | replay | Escape closes the replay back to the win card | PASS | screen win |
| keys-boxkeys | drop-downs | first visit: all four closed | PASS | quick-help:closed seeing:closed hearing:closed playing:closed |
| keys-boxkeys | drop-downs | Down walks headings and open rows; Enter opens one and closes the other | PASS | quick-help:open seeing:closed hearing:closed playing:closed / quick-help:closed seeing:open hearing:closed playing:closed / quick-help:closed seeing:closed hearing:open playing:closed / quick-help:closed seeing:closed hearing:closed playing:open |
| keys-boxkeys | game speed | Left three times on Game speed: 100% -> 70% | PASS | kept 100 -> 70; focus "Game speed"; row "Game speed 70%" |
| keys-boxkeys | drop-downs | Escape leaves; on return the last-opened (Playing) is open | PASS | left to settings; quick-help:closed seeing:closed hearing:closed playing:open |
| keys-boxkeys | game speed | at 70% the game runs about 126 ticks in 3 s | PASS | 127 ticks in 3 s (100% = 180); speed() 0.7 |
| keys-boxkeys | errors | no page errors | PASS | none |
| touch-phone | start | upright phone asks to turn the screen | PASS | "Turn your screen sideways" |
| touch-phone | start | tap Click to try, tap Go on, menu | PASS | screen menu |
| touch-phone | round | tap New game starts play | PASS | screen play |
| touch-phone | round | a thumb on the on-screen stick (ring 96,175,104) walks through the three gates; HUD counts up | PASS | 0 / 3 / 1 / 3 / 1 / 3 / 2 / 3 / 2 / 3 / 3 / 3 / 3 / 3 / 3 / 3 |
| touch-phone | round | the flag then the win card | PASS | screen win |
| touch-phone | replay | tap Watch the replay opens it, playing | PASS | {"tick":15,"first":0,"last":661,"speed":"normal","same":null} |
| touch-phone | replay | it plays by itself, looked at 3 s apart | PASS | 49 -> 229; HUD 0 / 3 |
| touch-phone | replay | the on-screen stick is gone in the replay | PASS | 0 stick parts shown |
| touch-phone | replay | tap pause stops it | PASS | 242 = 242 |
| touch-phone | replay | a tap on the line jumps there (10%) | PASS | tick 66, want about 66 |
| touch-phone | replay | dragging the handle to 75% lands there | PASS | tick 496, want about 496 |
| touch-phone | replay | a drag let go outside the bar ends where the finger last was | PASS | tick 198 |
| touch-phone | replay | three dots, the passed ones marked | PASS | 3 dots, 0 passed at tick 198 |
| touch-phone | replay | tap Slow, Fast, Normal | PASS | slow,fast,normal |
| touch-phone | replay | Slow plays slower than Normal (ticks in 2 s) | PASS | slow 60, normal 120 |
| touch-phone | replay | it ends on Watch again | PASS | Watch again |
| touch-phone | replay | tap Watch again plays from the start | PASS | {"tick":15,"first":0,"last":661,"speed":"normal","same":null} |
| touch-phone | save | tap the camera saves a picture and says so | PASS | file record-and-replay 2026-12-15 23-01 0-00.png; said "Picture saved to this device" |
| touch-phone | save | tap the film camera saves the round as a video | PASS | file record-and-replay 2026-12-15 23-01.mp4; said "Video saved to this device" |
| touch-phone | replay | tap the cross: back on the win card | PASS | screen win |
| touch-phone | drop-downs | first visit: all closed | PASS | quick-help:closed seeing:closed hearing:closed playing:closed |
| touch-phone | drop-downs | a tap opens one and closes the other | PASS | quick-help:open seeing:closed hearing:closed playing:closed / quick-help:closed seeing:open hearing:closed playing:closed / quick-help:closed seeing:closed hearing:open playing:closed / quick-help:closed seeing:closed hearing:closed playing:open |
| touch-phone | drop-downs | a tap on the open heading closes it | PASS | quick-help:closed seeing:closed hearing:closed playing:closed |
| touch-phone | game speed | a finger drags Game speed down (50-100 in tens) | PASS | kept 60; shows null |
| touch-phone | drop-downs | Back leaves; return shows Playing open again | PASS | quick-help:closed seeing:closed hearing:closed playing:open |
| touch-phone | errors | no page errors | PASS | none |
| touch-tablet | start | tap Click to try, tap Go on, menu | PASS | screen menu |
| touch-tablet | round | tap New game starts play | PASS | screen play |
| touch-tablet | round | a thumb on the on-screen stick (ring 194,862,104) walks through the three gates; HUD counts up | PASS | 0 / 3 / 1 / 3 / 1 / 3 / 2 / 3 / 2 / 3 / 3 / 3 / 3 / 3 / 3 / 3 |
| touch-tablet | round | the flag then the win card | PASS | screen win |
| touch-tablet | replay | tap Watch the replay opens it, playing | PASS | {"tick":16,"first":0,"last":648,"speed":"normal","same":null} |
| touch-tablet | replay | it plays by itself, looked at 3 s apart | PASS | 48 -> 228; HUD 0 / 3 |
| touch-tablet | replay | the on-screen stick is gone in the replay | PASS | 0 stick parts shown |
| touch-tablet | replay | tap pause stops it | PASS | 239 = 239 |
| touch-tablet | replay | a tap on the line jumps there (10%) | PASS | tick 65, want about 65 |
| touch-tablet | replay | dragging the handle to 75% lands there | PASS | tick 486, want about 486 |
| touch-tablet | replay | a drag let go outside the bar ends where the finger last was | PASS | tick 194 |
| touch-tablet | replay | three dots, the passed ones marked | PASS | 3 dots, 0 passed at tick 194 |
| touch-tablet | replay | tap Slow, Fast, Normal | PASS | slow,fast,normal |
| touch-tablet | replay | Slow plays slower than Normal (ticks in 2 s) | PASS | slow 60, normal 120 |
| touch-tablet | replay | it ends on Watch again | PASS | Watch again |
| touch-tablet | replay | tap Watch again plays from the start | PASS | {"tick":15,"first":0,"last":648,"speed":"normal","same":null} |
| touch-tablet | save | tap the camera saves a picture and says so | PASS | file record-and-replay 2026-12-15 23-04 0-00.png; said "Picture saved to this device" |
| touch-tablet | save | tap the film camera saves the round as a video | PASS | file record-and-replay 2026-12-15 23-04.mp4; said "Video saved to this device" |
| touch-tablet | replay | tap the cross: back on the win card | PASS | screen win |
| touch-tablet | drop-downs | first visit: all closed | PASS | quick-help:closed seeing:closed hearing:closed playing:closed |
| touch-tablet | drop-downs | a tap opens one and closes the other | PASS | quick-help:open seeing:closed hearing:closed playing:closed / quick-help:closed seeing:open hearing:closed playing:closed / quick-help:closed seeing:closed hearing:open playing:closed / quick-help:closed seeing:closed hearing:closed playing:open |
| touch-tablet | drop-downs | a tap on the open heading closes it | PASS | quick-help:closed seeing:closed hearing:closed playing:closed |
| touch-tablet | game speed | a finger drags Game speed down (50-100 in tens) | PASS | kept 60; shows null |
| touch-tablet | drop-downs | Back leaves; return shows Playing open again | PASS | quick-help:closed seeing:closed hearing:closed playing:open |
| touch-tablet | errors | no page errors | PASS | none |
| pad-computer | start | A on the cover starts the game | PASS | screen pick-language; strip "Touch Tap a button Gamepad Move Choose A Keyboard and mouse Move ↑ ↓ Choose Enter" |
| pad-computer | start | Go on by pad, then the menu | PASS | screen menu |
| pad-computer | round | A on New game starts play | PASS | screen play |
| pad-computer | round | the d-pad steers through the three gates | PASS | 0 / 3 / 1 / 3 / 1 / 3 / 2 / 3 / 2 / 3 / 3 / 3 / 3 / 3 / 3 / 3 |
| pad-computer | round | the flag, then the win card | PASS | screen win |
| pad-computer | win card | Watch the replay has the focus | PASS | focus "Watch the replay"; strip "Touch Tap a button Gamepad Move Choose A Keyboard and mouse Move ↑ ↓ Choose Enter" |
| pad-computer | replay | A opens the replay, playing | PASS | {"tick":7,"first":0,"last":360,"speed":"normal","same":null} |
| pad-computer | replay | every replay hint in the strip is whole (measured) | PASS | strip automata-controls-banner svelte-1s91jyz 1280x64; cut: none |
| pad-computer | replay | the strip shows the pad buttons for the replay | PASS | "Touch Tap a button Gamepad Play or pause A Jump Speed LB RB Close B Keyboard and mouse Play or pause Space Jump ← → Speed ↑ ↓ Close Esc" |
| pad-computer | replay | A pauses | PASS | 58 = 58 |
| pad-computer | replay | d-pad right jumps 5 s forward | PASS | 58 -> 358 |
| pad-computer | replay | d-pad left jumps 5 s back | PASS | 358 -> 58 |
| pad-computer | replay | LB slow, RB RB fast, d-pad down normal, up fast | PASS | slow,fast,normal,fast |
| pad-computer | save | Y saves a picture | PASS | file record-and-replay 2026-12-15 23-24 0-01.png; said "Picture saved to this device" |
| pad-computer | save | X saves the round as a video | PASS | file record-and-replay 2026-12-15 23-24.mp4 |
| pad-computer | replay | it ends on Watch again | PASS | Watch again |
| pad-computer | replay | A watches again from the start | PASS | {"tick":7,"first":0,"last":360,"speed":"normal","same":null} |
| pad-computer | replay | B closes to the win card | PASS | screen win; focus "Watch the replay" |
| pad-computer | drop-downs | first visit: all closed | PASS | quick-help:closed seeing:closed hearing:closed playing:closed |
| pad-computer | drop-downs | d-pad walks headings and rows; A opens one, closes the other | PASS | quick-help:open seeing:closed hearing:closed playing:closed / quick-help:closed seeing:open hearing:closed playing:closed / quick-help:closed seeing:closed hearing:open playing:closed / quick-help:closed seeing:closed hearing:closed playing:open |
| pad-computer | drop-downs | the focus ring shows on the heading with a pad | PASS | Playing focus-visible true (ring drawn by the shell's shape, see picture) pad-computer-04-access-playing.png |
| pad-computer | game speed | d-pad left twice: 80% | PASS | kept 80 |
| pad-computer | drop-downs | B leaves; return shows Playing open | PASS | quick-help:closed seeing:closed hearing:closed playing:open |
| pad-computer | errors | no page errors | PASS | none |
| pad-boxkeys | start | A on the cover starts the game | PASS | screen pick-language; strip "Touch Tap a button Gamepad Move Choose A Keyboard and mouse Move ↑ ↓ Choose Enter" |
| pad-boxkeys | start | Go on by pad, then the menu | PASS | screen menu |
| pad-boxkeys | round | A on New game starts play | PASS | screen play |
| pad-boxkeys | round | the d-pad steers through the three gates | PASS | 0 / 3 / 1 / 3 / 1 / 3 / 2 / 3 / 2 / 3 / 3 / 3 / 3 / 3 / 3 / 3 |
| pad-boxkeys | round | the flag, then the win card | PASS | screen win |
| pad-boxkeys | win card | Watch the replay has the focus | PASS | focus "Watch the replay"; strip "Touch Tap a button Gamepad Move Choose A Keyboard and mouse Move ↑ ↓ Choose Enter" |
| pad-boxkeys | replay | A opens the replay, playing | PASS | {"tick":7,"first":0,"last":358,"speed":"normal","same":null} |
| pad-boxkeys | replay | every replay hint in the strip is whole (measured) | PASS | strip automata-controls-banner svelte-1s91jyz 640x96; cut: none |
| pad-boxkeys | replay | the strip shows the pad buttons for the replay | PASS | "Touch Tap a button Gamepad Play or pause A Jump Speed LB RB Close B Keyboard and mouse Play or pause Space Jump ← → Speed ↑ ↓ Close Esc" |
| pad-boxkeys | replay | A pauses | PASS | 58 = 58 |
| pad-boxkeys | replay | d-pad right jumps 5 s forward | PASS | 58 -> 358 |
| pad-boxkeys | replay | d-pad left jumps 5 s back | PASS | 358 -> 58 |
| pad-boxkeys | replay | LB slow, RB RB fast, d-pad down normal, up fast | PASS | slow,fast,normal,fast |
| pad-boxkeys | save | Y saves a picture | PASS | file record-and-replay 2026-12-15 23-23 0-01.png; said "Picture saved to this device" |
| pad-boxkeys | save | X saves the round as a video | PASS | file record-and-replay 2026-12-15 23-23.mp4 |
| pad-boxkeys | replay | it ends on Watch again | PASS | Watch again |
| pad-boxkeys | replay | A watches again from the start | PASS | {"tick":7,"first":0,"last":358,"speed":"normal","same":null} |
| pad-boxkeys | replay | B closes to the win card | PASS | screen win; focus "Watch the replay" |
| pad-boxkeys | drop-downs | first visit: all closed | PASS | quick-help:closed seeing:closed hearing:closed playing:closed |
| pad-boxkeys | drop-downs | d-pad walks headings and rows; A opens one, closes the other | PASS | quick-help:open seeing:closed hearing:closed playing:closed / quick-help:closed seeing:open hearing:closed playing:closed / quick-help:closed seeing:closed hearing:open playing:closed / quick-help:closed seeing:closed hearing:closed playing:open |
| pad-boxkeys | drop-downs | the focus ring shows on the heading with a pad | PASS | Playing focus-visible true (ring drawn by the shell's shape, see picture) pad-boxkeys-04-access-playing.png |
| pad-boxkeys | game speed | d-pad left twice: 80% | PASS | kept 80 |
| pad-boxkeys | drop-downs | B leaves; return shows Playing open | PASS | quick-help:closed seeing:closed hearing:closed playing:open |
| pad-boxkeys | errors | no page errors | PASS | none |
| hold-keys | win card | right still held as the win card comes up (keys): focus stays on Watch the replay | PASS | focus at 0.5 s, 1.5 s, 3 s: Watch the replay / Watch the replay / Watch the replay |
| tg-keys-computer | start | test game ?debug: past the first-run questions to the menu | PASS | pick-language: English ✓/Español/Go on > pick-language: OK, let's play > splash: Close |
| tg-keys-computer | debug | folded on start: a slim "▶ Debug" bar, no window | PASS | bar "▶ Debug", window shown false, bar {"x":15.390625,"y":72.59375,"width":140,"height":26} |
| tg-keys-computer | debug | in play the folded bar is clear of the HUD chips, the pause button and the touch controls | PASS | meets: none |
| tg-keys-computer | debug | a tap/click opens it with its lines | PASS | bar "▼ Debug"; first lines ["fps 60 (lowest 59, worst frame 66 ms)","tick 85","hash 9c3a004fb6a3"] |
| tg-keys-computer | debug | a drag past the far corner leaves it whole in that corner, still open | PASS | {"x":860,"y":300,"width":420,"height":420} in 1280x720 |
| tg-keys-computer | debug | a press on the Speed line near 25% slows the round and says so first | PASS | first line "speed 24%"; 30 ticks in 2 s (100% = 120); speed() 0.24 |
| tg-keys-computer | debug | Normal puts it back | PASS | 120 ticks in 2 s; first line "fps 60 (lowest 58, worst frame 66 ms)" |
| tg-keys-computer | debug | a tap/click folds it again, whole on the page | PASS | {"x":860,"y":300,"width":140,"height":26} |
| tg-keys-computer | drop-downs | Controls, first visit: all closed | PASS | keys:closed:Your keys |
| tg-keys-computer | drop-downs | "Your keys"/"Your buttons" there only with keys or a pad (keys) | PASS | keys:closed:Your keys |
| tg-keys-computer | drop-downs | Tap instead of hold and Move the on-screen buttons stay plain rows | PASS | Tap instead of hold Off / Move the on-screen buttons › |
| tg-keys-computer | drop-downs | opening each heading opens it and closes the other | PASS | keys:open:Your keys |
| tg-keys-computer | drop-downs | leave and come back: the last-opened is open | PASS | keys:open:Your keys |
| tg-keys-computer | errors | no page errors | PASS | none |
| tg-pad-computer | start | test game ?debug: past the first-run questions to the menu | PASS | pick-language: English ✓/Español/Go on > pick-language: OK, let's play > splash: Close |
| tg-pad-computer | debug | folded on start: a slim "▶ Debug" bar, no window | PASS | bar "▶ Debug", window shown false, bar {"x":15.390625,"y":72.59375,"width":140,"height":26} |
| tg-pad-computer | drop-downs | Controls, first visit: all closed | PASS | keys:closed:Your buttons |
| tg-pad-computer | drop-downs | "Your keys"/"Your buttons" there only with keys or a pad (pad) | PASS | keys:closed:Your buttons |
| tg-pad-computer | drop-downs | after a pad it reads "Your buttons" | PASS | keys:closed:Your buttons |
| tg-pad-computer | drop-downs | Tap instead of hold and Move the on-screen buttons stay plain rows | PASS | Tap instead of hold Off / Move the on-screen buttons › |
| tg-pad-computer | drop-downs | opening each heading opens it and closes the other | PASS | keys:open:Your buttons |
| tg-pad-computer | drop-downs | leave and come back: the last-opened is open | PASS | keys:open:Your buttons |
| tg-pad-computer | errors | no page errors | PASS | none |
| tg-touch-tablet | start | test game ?debug: past the first-run questions to the menu | PASS | loading: Play upright anyway > pick-language: English ✓/Español/Go on > pick-language: OK, let's play > splash: Close |
| tg-touch-tablet | debug | folded on start: a slim "▶ Debug" bar, no window | PASS | bar "▶ Debug", window shown false, bar {"x":11.890625,"y":56.09375,"width":140,"height":44} |
| tg-touch-tablet | debug | in play the folded bar is clear of the HUD chips, the pause button and the touch controls | PASS | meets: none |
| tg-touch-tablet | debug | a tap/click opens it with its lines | PASS | bar "▼ Debug"; first lines ["fps 60 (lowest 60, worst frame 62 ms)","tick 89","hash 410345e6a4ad"] |
| tg-touch-tablet | debug | a drag past the far corner leaves it whole in that corner, still open | PASS | {"x":390,"y":660,"width":420,"height":420} in 810x1080 |
| tg-touch-tablet | debug | a tap/click folds it again, whole on the page | PASS | {"x":390,"y":660,"width":140,"height":44} |
| tg-touch-tablet | drop-downs | Controls, first visit: all closed | PASS |  |
| tg-touch-tablet | drop-downs | "Your keys"/"Your buttons" there only with keys or a pad (touch) | PASS |  |
| tg-touch-tablet | drop-downs | Tap instead of hold and Move the on-screen buttons stay plain rows | PASS | Tap instead of hold Off / Move the on-screen buttons › |
| tg-touch-tablet | drop-downs | opening each heading opens it and closes the other | PASS |  |
| tg-touch-tablet | errors | no page errors | PASS | none |
| site-computer | site | the examples list has a Record and replay row, linked, with its share picture | PASS | judged again: {"text":"Record and replay","href":"https://automata-site-preview.ruken-beta.workers.dev/examples/record-and-replay/","img":null}; the page's og:image examples/record-and-replay.png is served (200, PNG, 35539 bytes), site-share-picture.png |
| site-computer | site | its link opens the Record and replay example | PASS | url https://automata-site-preview.ruken-beta.workers.dev/examples/record-and-replay/; frames https://automata-site-preview.ruken-beta.workers.dev/examples/record-and-replay/, https://automata-examples-preview.ruken-beta.workers.dev/record-and-replay/; share pictures on home  |
| site-computer | errors | no page errors | PASS | none |
| site-phone | site | the examples list has a Record and replay row, linked, with its share picture | PASS | judged again: {"text":"Record and replay","href":"https://automata-site-preview.ruken-beta.workers.dev/examples/record-and-replay/","img":null}; the page's og:image examples/record-and-replay.png is served (200, PNG, 35539 bytes), site-share-picture.png |
| site-phone | site | its link opens the Record and replay example | PASS | url https://automata-site-preview.ruken-beta.workers.dev/examples/record-and-replay/; frames https://automata-site-preview.ruken-beta.workers.dev/examples/record-and-replay/, https://automata-examples-preview.ruken-beta.workers.dev/record-and-replay/; share pictures on home  |
| site-phone | errors | no page errors | PASS | none |
| edges-computer | edge: failed network | offline from the start of play: the round, the win, the replay and two jumps work | PASS | win true; ticks 2 -> 332 -> 33 |
| edges-computer | edge: failed network | offline before the video maker loaded: the film camera is hidden, the picture camera shown | PASS | film camera 0, buttons 1 |
| edges-computer | edge: failed network | offline, a picture still saves | PASS | record-and-replay 2026-12-15 23-22 0-01.png |
| edges-computer | edge: failed network | back online, the film camera comes back on the next replay | PASS | film camera 1 |
| edges-computer | edge: leaving mid-request | Escape while the video is being made: back on the win card, no half file | PASS | screen win; download none |
| edges-computer | edge: leaving mid-request | Escape while saving is Stop: the replay stays, put back where it was | PASS | judged again: {"tick":350,"first":0,"last":350,"speed":"normal","same":true} -> {"tick":350,"first":0,"last":350,"speed":"normal","same":true}; button "Watch again"; time "0:06 / 0:06" (it had ended before Save video was pressed) |
| edges-computer | edge: leaving mid-request | (follow-up) Space then plays it | PASS | 350 -> 61; button "Pause" |
| edges-computer | edge: leaving mid-request | (control) close and reopen with no video: starts from the start, playing | PASS | {"tick":1,"first":0,"last":350,"speed":"normal","same":null} -> 62 |
| edges-computer | errors | no page errors | PASS | none |
| strip-boxkeys | replay | keys, 640x212 box: every replay hint in the strip is whole (measured) | FAIL | strip.cjs boxkeys: cut: "Esc" 567-605, clip 588, Next arrow at 592; shot keys-boxkeys-06-replay-3.5s.png |
| debug-touch | debug | tablet 810x1080, finger taps (60 ms and 250 ms): a tap on the Speed line sets it, Normal puts it back | FAIL | debug-touch.cjs tablet 60/250: tap 25% #1 speed 1 (nothing); tap 25% #2 speed 0.24; tap Normal speed 10 (1000%); tap Normal again speed 1 |
| debug-touch | debug | 640x360 touch (the 212 px box size), finger taps 80 ms: same | FAIL | debug-touch.cjs box 80: tap 25% #1 speed 1; #2 0.24; Normal 10; Normal again 1 |
