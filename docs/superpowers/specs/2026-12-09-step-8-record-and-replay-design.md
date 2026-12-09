# Roadmap step 8: record and replay, with its example, game speed, smooth drawing, drop-downs and the debug window

> **For agentic workers:** REQUIRED SUB-SKILL: use superpowers:executing-plans to carry out the plan task by task.
> Steps use checkbox (`- [ ]`) syntax for tracking. Where superpowers and the repo's rules differ, the rules win.

This spec is a doc (lane 1) and merges on green once its plan audit passes. The slice is built the kit's way: the
Gauntlet loop first, the slice end last. The build is three units, one pull request each, in three repos, then five
slice-end units (table under "Units"). Staged because the units wait on each other. Spec and plan: this plan session
(Fable 5.2, medium). Plan audit: Opus 5.5, medium, a fresh thread. Slice lead: Fable 5.2, medium. Builders, fixes
and critics: Opus 5.5, medium. The one review of each lane 2 unit: Fable 5.2, medium. The owner's 2026-12-01 17:21
UTC rule covers the merges. **No unit starts building before step 7's retrospective (row 7-r) has its pull request
open, or learned nothing**; planning beside steps 6 and 7 is the owner's word (2026-12-09 02:08 UTC:
"one-thing-at-a-time refers to the slice").

Sources: `docs/superpowers/queue.md` rows 8, 8-t, 8-q, 8-i and the rows folded into step 8 (DBG-b, PG-f N13, with
the nits DBG-n1 and DBG-n2, whose files this step touches); the owner's card answers of 2026-12-02 15:37 UTC (old
template part 66), 2026-12-08 20:52 UTC (the fold) and 22:58 UTC (forgiving play); the owner's words of 2026-12-09
03:25 UTC (smooth drawing) and 05:20 to 05:49 UTC (the mockup); `2026-12-02-back-on-track-design.md` (what a step
is, and step 8's patterns); `owner-rules.md`; `REVIEW.md`; the Lessons in `history.md`; the skills `staged-path`,
`gauntlet`, `build`, `review`, `visual-check`, `release`; step 7's spec as the model. Read at `main` ff44f30,
2026-12-09T06:40Z. Graphify's index is at 69c248d; between the two only two journey files changed
(`back.spec.ts`, `saves.spec.ts`), so its answers are used as they are, and where it holds no edge across packages
(a call through `@automataframework/core`) a search of the files is named. Steps 6 and 7 are not on `main` yet:
every line count below is `main`'s plus what their specs plan, and S8-1a counts again before anything else (task
S8-1.1). After they merge, the planner's successor reads `main`'s new rules and lessons against this spec before
the build starts (`history.md`-style lesson from step 6's audit 3).

**Owner change, 2026-12-09 14:23 UTC: "Wait until 2D because 3D needs that too".** Smooth drawing (row 8-i) leaves
step 8 for the 2D batch, built once for 2D and 3D. Out of step 8: criteria 2 (`stepShare`, the share handed to
`draw`), 3 (`beforeStep`, whose only user was the 2D stage) and 4 (everything in `packages/2d`, `draw.spec.ts`, the
2D README); in criterion 7, the sentence on the share handed to the stage; in criterion 24, the 2d spy case; in
board 7 of the mockup. Criteria 1, 5 and 6 (game speed, the round, slow motion) stay. "Moving things glide" in the
goal and outcome below waits with 8-i.

**Goal:** a player can watch the round they just played, exactly as it went, and move about in it. A game runs at
any speed from 1% to 10 times without changing what happens in it, so a player who wants a slower game gets one, a
game can slow a moment down, and a replay can be slow or fast. Moving things glide on every screen and at every
speed. Long settings screens fold into a few headings. The debug window folds away and can be dragged. One example
shows it all.

**What is already there (not rebuilt):** the fixed 60-a-second step, the time owed and the 100 ms cap (core
`input/loop.ts` `startLoop`); a play as its seed and its inputs in runs, played again exactly, with the end's hash
(core `plays/plays.ts` `recordPlay`, `replayPlay`, used by the tools' `automata record` and `automata replay`); a
feed that drives a running game from recorded runs (`input/feed.ts`); the state as plain JSON and back (`serialize`,
`snapshot`, `restore`, and `rebuild` inside `saves/saves.ts`); `checkpoint()`, a mark in the running game's context
that the shell's session reads after each step; the session that steps the game (`play/session.ts` `advance`); the
`?debug` window with Hold still and Step one tick already above its lines (`debug/debug.ts`); a slider row and its
settings (`screens/Slider.svelte`); the Controls screen's layout picker, key rows, tap switch and "Put the controls
back"; the HUD as the game's own lines (`hud.json`: a label and a path into the state), so nothing a game counts is
built into the shell; the controls strip; Less motion; and, from step 7, six languages and screens that remember
where you were.

**Architecture:** a round is kept as events (event sourcing): the inputs of each tick, in runs, from a first Memento
of the state. Each input set is a Command the game can be handed again. A Memento is kept every 5 seconds of game
time, so moving to any moment is "put back the nearest Memento, then play the inputs forward", never "play it all
again". This lives in core as one pure piece that runs in plain Node. The shell's session notes each tick into it
and, for a replay, steps the same game from it; a small viewer (State: playing, paused, ended) owns the replay's
clock and is drawn by a bar. The viewer knows the game only through a port the session fills (ports and adapters),
so the bar sits below the screens. Game speed is one number the loop multiplies the frame's time by (Game Loop):
the step stays 1/60 s of game time, so the state, its hash, saves and replays are the same at every speed. Smooth
drawing is a Double Buffer of where each thing was a tick ago, kept by the 2D stage, and the share of a step owed,
handed to `draw`. A drop-down is one new kind of row in a screen file, drawn by its own small feature. The debug
window's wiring moves out of `start` into `debug`.

**Tech stack:** Koota, Nano Stores, Svelte 5, anime.js for every move, Zod 4, Dear ImGui (jsimgui) for the debug
window. No package gains a dependency.

## Product decisions

Each open choice was asked as a card with a recommendation, back to back while the draft was written (`history.md`,
Lessons: one spec pull request, one audit round). The owner answered D1 before going to sleep. D2 to D5 were asked
at 06:40 UTC while the owner slept; under the owner's word of 2026-12-09 04:55 UTC each was taken as recommended,
and is listed under "Approvals taken while the owner sleeps" for the owner to keep or reverse. Nothing blocks the
build.

- **D1, the look of what is new on screen: answered by the owner, 2026-12-09 05:49 UTC, in the project chat:
  "Approved, but be willing to cut the moments dot if we can't figure out a smart way of populating it".** The
  mockup, https://claude.ai/artifact/PgJPmYXJ5LUUBFUuRpTeES (its fourth version, live at 05:45 UTC; source
  `/mnt/project-files/step-8-mockup/index.html`), has eight boards at four sizes (small phone 360 by 640, the same
  phone sideways at 640 by 360 with the example's 212 px game box, tablet 810 by 1080, computer 1280 by 720): 1 the
  example's page before play; 2 playing; 3 the win card with "Watch the replay"; 4 watching, and the bar's states;
  5 the game chooses what is tracked; 6 drop-downs on Accessibility and Controls, with Game speed under Playing; 7
  smooth drawing; 8 the debug window. It was drawn after the owner's words of 05:20 UTC ("let's add menu sections
  ... open and close sections for easy navigation"), 05:32 UTC ("Too much empty space, and let's go with drop downs
  just because I think tabs aren't very responsive friendly; we should also use the drop downs everywhere where we
  have a lot of options") and 05:32 to 05:33 UTC ("the stars need to be cut, not every game will be a star
  collector", "Or let that be modifiable, like the game can choose what is being tracked"). The mockup shows the
  shell's fonts as they are on `main`; step 7 makes every screen Noto Sans, and step 8 is built in it.
- **D2, the dots on the replay line: taken as recommended while the owner slept, card "Keep, one dot per
  checkpoint".** A dot shows at each tick where the game called `checkpoint()` during the round. A game already
  calls it at the moments worth keeping (the test game at each star, the example at each gate), so the dots fill
  themselves and a game writes nothing new; a game with no checkpoint gets a plain line. This is the "smart way of
  populating it" the owner asked for. The other answers were "Cut the dots" and "Keep, with a new call".
- **D3, room in the shell: taken as recommended while the owner slept, card "Split and add the parts"** (the
  owner's rule of 2026-12-02 15:39 UTC: a part near its budget is split, not raised). After step 7, `screens` is
  about 836 of 850 and `start` about 694 of 700, and step 8 adds to both. Two new parts, `replay` (250) and `fold`
  (150); `screens` (850) splits into `screens` (600) and `root` (350, the one file `Shell.svelte`); the debug
  window's wiring (about 45 lines) moves from `start` to `debug`, where it belongs and where there is room. The
  budgets in all go from 9100 to 9600. The other answers were "Raise screens and start instead" and "Cut the
  drop-downs from step 8".
- **D4, the Gauntlet bar: taken as recommended while the owner slept, card "The plan's checks and the mockup"**:
  every criterion's check passes and the screens match the mockup's boards, in at most 3 rounds; no comparison with
  another game. It is the owner's own answer for steps 5, 6 and 7.
- **D5, what is heard in a replay: taken as recommended while the owner slept, card "Sounds at Normal speed
  only".** The music plays on untouched. The round's sound effects, and their words when "Show sounds as words" is
  on, play while the replay runs at Normal; at Slow, at Fast and during a jump they are not played. A replay never
  buzzes, never shows a pop-up and never saves. The other answers were "No game sounds in a replay" and "Sounds at
  every speed".
- Settled by the owner, not reopened: game speed from 1% to 10 times with menus unaffected (part 66); a "Game
  speed" slider under Accessibility, 50% to 100%, that a game offers by listing it (8-q); smooth drawing with the
  simulation, the hash and replays unchanged (8-i); the debug window starts folded as a slim bar, opens on a tap
  and drags anywhere, with its buttons above its lines (N13, DBG-b); drop-downs, not tabs, on every long screen,
  and no blank space in a card; nothing a game counts is built into the shell; a reset icon, not words, and no
  caption unless truly needed (so Game speed has neither); one example per feature area.

## Approvals taken while the owner sleeps

The owner's word of 2026-12-09 04:55 UTC (project chat, message
`cmsg_01UBCuETUjmCL43V6ULyY9sNM9kBSoF8vkZqnaySbHnvNh`: "anything that needs to be approved is approved until I wake
up, but have it ready to show me in case I think it shouldn't be approved"). Each card is still open in the thread
"Plan step 8 Record and replay": a tap on another answer reverses it. Any approval a later session takes under
that word for this step (the build's picture approvals are the likely one, criterion 27) is added here as a dated
line.

**Kept by the owner 2026-12-09 18:17 UTC ("Approved for all", recorded in #199): D2 to D5 below stand.**

| When taken (UTC) | What | Taken as | To reverse |
|---|---|---|---|
| 2026-12-09 06:40 | D2, the dots on the replay line | one dot per `checkpoint()`. The trade to see: dots and the Autosave share that one call, so a game cannot have one without the other (a game that autosaves often gets many dots) | before the build: delete criterion 14 and the marks in criterion 5 (the line stays plain). After: about 30 lines out of core and the bar |
| 2026-12-09 06:40 | D3, room in the shell | new parts `replay` and `fold`; `screens` split into `screens` and `root`; the debug wiring moved to `debug` | before the build: change the parts table only. After: a file move back and two budget lines |
| 2026-12-09 06:40 | D4, the Gauntlet bar | the plan's checks and the mockup, 3 rounds | add a comparison round with named games before the slice end |
| 2026-12-09 06:40 | D5, sound in a replay | effects at Normal speed only; music untouched | one rule in the viewer (criterion 15): a few lines either way |

## Outcome

A player steers a square through three gates to a flag. The game slows for a moment as they reach it, then the win
card comes up with one new main button, "Watch the replay". They press it and the round plays back by itself: the
counter counts as it did, the stick is gone, and a bar under the picture has play or pause, a line with a dot for
each gate, the time, and Slow, Normal and Fast. They drag the line back to the second gate, watch it slow, press
the cross and are on the win card again. Under Accessibility, which now opens as four headings, "Playing" holds
Game speed; at 70% the whole game is slower and nothing else changed. On the owner's iPad the square glides instead
of hopping. A person building a game opens `?debug` and sees a slim bar under the counter; a tap opens it, a drag
moves it, and its Speed line runs the game at a tenth or at ten times.

## Layout sketch (`visual-check`; the mockup above is the picture)

```
Small phone, upright (360 by 640)         Computer (1280 by 720)
+--------------------------------+        +--------------------------------------------+
| Record and replay   [] [] []   |        | Record and replay      Full screen Mute Code|
|                                |        | +----------------------------------------+ |
|  (dark band)                   |        | | Gates 2 / 3                        [X] | |
| +----------------------------+ |        | |                                        | |
| | Gates 2 / 3            [X] | |        | |        the game's picture, whole       | |
| |    the game's picture      | |        | |        (it steps up to make room)      | |
| +----------------------------+ |        | +----------------------------------------+ |
| [ ====o=====.=====.=== 0:09  ] |        | [>] ====o======.======.====  0:09 / 0:24   |
| [ [>]    Slow  Normal  Fast  ] |        |                        Slow  Normal  Fast  |
| Touch: Tap a button            |        | Play or pause Space  Jump <- ->  Speed ...  |
+--------------------------------+        +--------------------------------------------+
Main action: play or pause (the dark button). Way back: the cross where the pause button was, Escape, B, the
browser's Back. In the 212 px box the bar is one row, 48 px tall.

Accessibility, all closed (a card only as tall as its rows)      One open (the card grows; one at a time)
+------------------------------+                                 +------------------------------+
|        Accessibility         |                                 |        Accessibility         |
| [ Quick help              v ]|                                 | [ Quick help              v ]|
| [ Seeing                  v ]|                                 | [ Seeing                  v ]|
| [ Hearing and speech      v ]|                                 | [ Hearing and speech      v ]|
| [ Playing                 v ]|                                 | [ Playing                 ^ ]|
|           < Back             |                                 |   Less motion   - Normal +   |
+------------------------------+                                 |   Game speed            70%  |
Main action: none (a list of settings). Way back: Back,          |   ===========o-----          |
Escape, B, the browser's Back, open drop-down or not.            |           < Back             |
                                                                 +------------------------------+
```

## Acceptance criteria (the stop condition; each is a test, a measured number, or a picture the reviewer reads)

Unit S8-1, Framework. Core and 2D (rows 8-t, 8-i):

1. **Game speed in the loop.** `startLoop`'s `run` takes an optional `speed(): number`, asked once a frame; the
   time a frame adds to the time owed is the frame's time (at most 100 ms, as today) times that speed, held between
   0.01 and 10. The step stays 1/60 s of game time. Unit cases in `loop.test.ts` with the test's own frames: 600
   frames of 1/60 s give 600 steps at 1, 300 at 0.5, 6 at 0.01 and 6000 at 10, each give or take 1; a frame 2 s
   late gives at most 6 steps at 1 and at most 60 at 10; 0 and 50 are held to 0.01 and 10; a speed that changes
   between frames counts from the next frame; with no `speed` every case of today passes as it is. A core test
   plays one fixture of inputs through the loop at 0.5, 1 and 2 and reads the same hash at tick 600 each time.
2. **`draw` is told how far along the step is.** `startLoop` hands `draw` the share of a step owed, `owed /
   stepMs`, from 0 up to but not 1. `drawFrame(game, state, share = 1)` keeps it in the running game's context and
   `stepShare()` reads it there (exported from core; a game that draws by hand may use it). It is not in the state
   or the hash. Unit cases: frames of 1/120 s hand shares that go 0.5, 0, 0.5, 0 (give or take 0.01); `stepShare()`
   inside a `draw` system reads what was handed; outside a draw it reads 1.
3. **A hook before each step.** `beforeStep(listener, own)` (core) adds a listener the running game's `step` calls
   with the state before its systems run, and gives back a way to take it off (Observer). With no listener `step`
   does what it does today. Unit cases: called once per step, before the `input` group; not called once the game
   has an outcome; two games in two contexts each hear only their own (`apart.test.ts`).
4. **Smooth drawing in 2D (8-i).** The 2D stage adds one such listener when it opens: it notes each thing's
   `position2D`, and its `sprite2D` rotation where it has one, and the tick (Double Buffer; new file
   `draw/places.ts`, the one place that holds them). `drawEntities2D` draws each thing between its noted place and
   its place now by `stepShare()`, only when the state's tick is the noted tick plus 1 and the thing has a noted
   place; otherwise where it is. So a thing made this tick, a new game, a retry, a load and a jump in a replay are
   drawn where they are, never slid. A turn takes the short way round. The stage's `draw(game, state, share = 1)`
   hands the share on; `run` (a game with no shell) passes the loop's. Unit cases with a draw recorder: a thing
   moving 60 px a tick is drawn 15 px on at share 0.25 and at its place at share 1; a thing made this tick is at
   its place; after `newState` and after a `restore` everything is at its place whatever the share; 350 degrees to
   10 passes 0, not 180; two steps in one frame blend between the last two ticks; a thing with no `position2D` is
   untouched; the state's hash is the same with the stage open or not. `draw.spec.ts` (Chromium and WebKit) reads
   the picture: at share 0.5 a square's left edge is half way, to the pixel. The tick check alone is not enough
   (a save loaded on exactly the noted tick plus 1 would blend from the old world's things), so `places.ts` also
   forgets every noted place when the state is made new or put back; how it hears of that (the world it noted is
   no longer the state's, or a count core raises in `newState` and `restoreState`) is the builder's, inside
   S8-1b's files. Unit case: a state restored at the noted tick plus 1 draws everything at its place.
5. **A round kept, and any moment of it found (event sourcing).** New core file `plays/round.ts`, pure and run in
   Node: `recordRound(state, options)` begins from a Memento of the state it is handed (so a round begun by a load
   works as one begun new), then `note(inputs)` before each step and `stepped(state, marked)` after it. It keeps
   the inputs in runs (the same run-length form as a `Play`, through one shared helper), a Memento every 300 ticks,
   the ticks where `marked` was true (D2), and on `finish(state)` the end's tick and hash. It keeps at most the
   last 36,000 ticks (10 minutes): past that the oldest 300 ticks, their Memento and their marks are dropped, so
   memory is bounded however long a round runs. `seekRound(game, round, tick)` gives the state at exactly that
   tick: the nearest Memento at or before it put back, then the noted inputs played forward. Unit cases on a
   2,000-tick fixture round whose hash was noted at every tick: a seek to every 37th tick gives that tick's hash;
   a seek to the end gives the end's hash and tick; seeks back and forth in any order agree; a round begun from a
   loaded state agrees; a round of 40,000 ticks holds 36,000 or fewer and every seek inside it agrees; the marks
   are the ticks `checkpoint()` was called on, in order; a tick outside the round is held to its nearest end. The
   state is put back by one new export of `game/serialize.ts`, `restoreState(saved)`, which `saves.ts`'s `rebuild`
   now also uses (DRY: one way back from JSON). `recordPlay` and `replayPlay` keep their form and every test.
6. **A slow moment a game asks for.** `slowMotion(speed)` (core), called from a game's `update` or a system, asks
   that the step after this one run at that share of the speed, from 0.01 to 1; a game calls it on every tick the
   moment lasts. Like `checkpoint()` it is a mark in the context, not the state: `takeSlowMotion(own)` gives the
   slowest speed asked since it was last taken, or 1, and clears it. Unit cases: the hash of a play is the same
   with and without the calls; 0 is held to 0.01 and 3 to 1; two calls in one step give the slower; a load and a
   new game clear it.

Unit S8-1, Framework. Game speed for the player (row 8-q) and replays in the shell (row 8):

7. **One place works out the speed.** A pure `speedOf` (`play/speed.ts`): in play it is the player's Game speed,
   times the game's slow moment (taken as 1 while Less motion is at any level but Normal), times the debug window's
   speed; in a replay it is the replay's own speed, times the slow moment (the same Less motion rule), times the
   debug window's; held between 0.01 and 10. The session hands it to the loop as `speed`. Unit cases for each
   factor alone and together, and for both ends. The session draws with the loop's share while the game steps and
   with share 1 whenever it stands still (a screen, pause, Hold still, an ended round, a paused replay), so a still
   picture never shimmers: `session.test.ts` reads the share handed to the stage in each.
8. **"Game speed" for the player.** A new setting `gameSpeed`, 50 to 100 in tens, 100 at first, kept between
   visits; a kept value that is not one of the six is 100. A game offers it by listing a slider row with
   `"setting": "gameSpeed"` in a screen file; a game that lists none shows none and always runs at 100. The row
   reads its value as "70%". One table says each slider's lowest value, step and whether it shows "%"
   (`sliderRanges`, beside `settingNames`), and `Slider.svelte` reads it in place of its own special case for
   `touchOpacity`. No reset icon and no caption. Nothing new shows in play. It is in no preset. The journey
   `game-speed.spec.ts` sets 50% by touch, by keys alone and by pad; in play it reads the tick twice, 3 s apart,
   and the ticks between are 90 give or take 9 (180 give or take 18 at 100%); the pause card arrives as fast as at
   100% (its move's length, read from the page, is the same); after a reload the row reads 50%; with the same
   inputs fed through the test API the hash at tick 300 is the same at 50% as at 100%; a save made at 50% loads at
   100% to the same hash.
9. **A round is recorded only for a game that can show it.** The session keeps the round (`recordRound`) only when
   one of the game's screens has a button that does `watch-replay`; otherwise nothing is kept and no tick costs
   more than today. The round begins at a new game, a retry, the next episode and a load, and a new one replaces
   the old; a pause does not break it; it ends when the game has an outcome. `session.test.ts`: no round without
   the button; a round after a win; a second round replaces the first; a round begun by a load.
10. **Watching the replay.** A button with `"does": "watch-replay"` shows only while a finished round is kept
    (`"when": "has-replay"`): `Screen.svelte`'s `shows` reads `host.hasReplay` for it, as it reads the saves for
    `has-save` (S8-1d writes that line; unit cases: hidden with no round kept though a save exists, shown with a
    round kept and no save). Pressing it shows the round from its start: the shell's view is `replay`, the game's
    picture and its HUD show what they showed (the HUD reads the replayed state), the on-screen controls are not
    drawn, the HUD's pause button is a cross named "Close" in the same place, and the bar of criterion 11 is at the
    bottom. It starts playing at Normal. At the round's last tick it stops and stays, and the play button becomes
    "Watch again". The cross, Escape, B and the browser's Back close it: the game is put back at the round's end
    (the same hash), the screen that opened it shows again, and for keys and a pad the focus is on "Watch the
    replay". The flow does not move while a replay shows, no flow event fires from it, and `win` and `lose` are not
    sent again. A game whose flow handles `watch-replay` itself keeps the event (as `continue` works today). The
    journey `replay.spec.ts` plays the test game's round to its win with fed inputs, opens the replay by touch, by
    keys and by pad, sees the HUD's count lower than the round's end 0.5 s in and equal to it at the end, reads
    the picture twice 3 s apart and sees the square moved, closes each way, and reads the win screen and the focus.
11. **The bar.** Play or pause (the main, dark button), the line with its handle, the time as "0:09 / 0:24" where
    there is room and "0:09" where there is not, and three speeds as words, Slow (half), Normal and Fast (double),
    Normal each time a replay opens. A tap anywhere on the line, or a drag of the handle, moves the replay to that
    moment and it stays paused or playing as it was. Keys: Space plays and pauses, Left and Right jump 5 s, Up and
    Down change the speed, Escape closes. Pad: A plays and pauses, left and right jump 5 s, the two shoulder
    buttons (and up and down) change the speed, B closes. One table of commands (`replay/commands.ts`: play or
    pause, jump, faster, slower, close, go to) is what the bar's buttons, the keys and the pad all call (Command).
    The line is a slider to a screen reader (its value read as "9 seconds of 24"), the speeds a group of three with
    one picked, and with "Read menus out loud" on each is said as it takes the focus. The controls strip shows the
    replay's keys or buttons for the device in use, and "Tap a button" on touch. Unit cases for the viewer (a pure
    State machine with the time handed in: playing, paused, ended; a jump past the end is the end; Left at 0:03
    is 0:00; Watch again starts over; a speed change keeps the moment) and for the command table; the journey
    drives each command by touch, by keys and by pad and reads the tick, the speed picked and the play button's
    name.
11a. **Save the replay as a video, or one moment as a picture (owner, 2026-12-09 16:14 to 16:16 UTC, in place of
    a hide button: "a save button that saves to device or Ruken if it's on Ruken"; "Video, it should be an mp4 in the
    resolution and fps it was taken at with compression, but not so much it affects quality, we should have a save
    video and save screenshot option for the specific frame"; "sandbox vs no sandbox ... sandbox is like Xbox live
    where it only sends it to Xbox, non sandbox is where it goes to device"). Drawn as board 4b of the mockup,
    version 1796833397-2695.** Two icon buttons sit at the top right beside the cross, where nothing sat before
    (owner 16:22 UTC: the bar placement was "unelegant", "especially on mobile"; owner card 17:07 UTC: "A: two buttons
    beside the cross", board 4b): a camera, "Save a picture of this moment", and a film camera, "Save the video". The bar
    keeps only play, the line, the time and the speeds. The picture is a PNG of the game's canvas at its own pixel size at the moment shown,
    saved at once, the replay playing or paused as it was. The video is an MP4 (H.264, made frame by frame with WebCodecs and Mediabunny, the one new dependency, owner
    16:22 UTC "Add mediabunny") of the whole round at the
    canvas's pixel size and 60 frames a second, one frame per tick, with the round's sounds, at a bit rate high
    enough that it looks like play; while it is made the bar shows "Saving the video", a line of how far, the time
    and Stop (Escape, B), and Stop saves nothing; the capture buttons and the cross are put away meanwhile. Neither file shows the bar, the HUD, the cross or any shell part.
    Where it goes is one seam, `saveFile(file, name)`, with two cases: not sandboxed (the default, the open web)
    saves to the device as a download; sandboxed (a host such as Ruken, like a console that keeps its own clips)
    hands the file to the host and never to the device. Ruken's case ships as the hook only. A sign says "Picture
    saved to this device", "Video saved to this device" or, sandboxed, "... saved to Ruken". Names:
    "<game> <date> <time>.mp4" and "<game> <date> <time> <moment>.png". A browser that cannot make an MP4 does not
    show the film camera. Keys, pad and the read-aloud names follow criterion 11's table (two more commands).
    Cases: the seam's two cases with stand-ins; the PNG's size equals the canvas's; the video's frame count equals
    the round's ticks, its size the canvas's, and its last frame's picture the round's end (journey, Chromium and
    WebKit); Stop leaves no file; the HUD and bar are in neither file.
12. **Exact.** At the end of a replay the state's hash is the hash the round ended with, and the test API's
    `replay()` says so (`same`); when it is not (a game that reads a clock or `Math.random`), the replay still
    plays and one warning says the round did not play back the same and names those two causes. After a jump to
    0:05 the tick is the round's first tick plus 300 and the HUD shows what it showed then (the journey noted it
    during the round). A round played at 70% Game speed replays to the same hash. On the `computer` profile in CI
    a jump lands in under 100 ms at the median of 20 jumps in the test game's round (emulation evidence, not a
    phone's budget).
13. **The bar never covers the play.** While a replay shows, the game's picture is fitted to the game's box less
    the bar's height, at the top, and the bar sits under it; when it closes, the picture is the size it was.
    Measured at the three sizes and at 640 by 360 inside the Examples' 212 px game box (`REVIEW.md`), in English,
    Spanish and Japanese at Normal text and in Spanish at the biggest: the bar's box and the picture's box do not
    meet; the picture keeps its shape and is at least 120 px tall; the bar is whole inside the game's box; every
    control on it is at least 44 by 44 px; the line is at least 120 px long; no word is cut or broken mid-word; in
    the 212 px box the bar is one row; on the upright small phone it is two (the line and time, then the buttons),
    as board 4 draws.
14. **Dots for the game's checkpoints (D2).** The line has a dot at each tick the round marked, dark once the
    replay has passed it; a round with none has a plain line. A dot is not a button: a tap on it moves the replay
    there as a tap anywhere on the line does. A dot that would sit within 12 px of the one drawn before it is not
    drawn. A pure `dotsFor(marks, first, last, width)` with unit cases (none; three; two too close; a mark dropped
    with the round's head). The journey's fed round catches its stars far enough apart that none is within 12 px
    on the narrowest line, and it counts the dots drawn against `dotsFor` of the round's marks, which there equals
    the stars caught.
15. **What a replay does not do (D5).** While a replay steps the game: at Normal, playing forward, the sounds and
    cues the game asks for go on as in play; at Slow, at Fast and in a jump they are taken and dropped; buzzes,
    pop-ups and checkpoints are always dropped; the saves are never written and the saving sign never shows; the
    music is not touched. Unit cases on the viewer with stand-in drains for each line. The journey reads that the
    saves list and its newest time are the same before and after a replay with two jumps, that the count of
    sounds played rises at Normal and not at Fast, and that the music track is the same.
16. **The strip follows the focus.** The controls strip's hint for a screen says what the focused part does:
    "Open" or "Close" on a drop-down's heading, "Change" with left and right on a slider, "Choose" otherwise;
    today "Change" shows on any screen that has a slider, whatever has the focus. Unit cases in `hints.test.ts`;
    `controls-banner.spec.ts` gains a case on Accessibility by keys and by pad (the whole file is S8-1c's, see
    "Building S8-1 in parallel").

Unit S8-1, Framework. Drop-downs (the owner, 2026-12-09 05:20 and 05:32 UTC):

17. **A drop-down is a row in a screen file.** `{ "type": "section", "id", "label", "items": [...] }`, with an
    optional `"padLabel"` (the heading's word once a pad is in use) and an optional `"when"` (a device, as other
    rows have). Its `items` are any rows but another section. `automata check` names, with file and line: a
    section inside a section, a section with no items, and a heading word (`label` or `padLabel`) the game never
    wrote. A section none of
    whose rows show is not shown. A new device `when`, `has-buttons` (keys or a pad), serves "Your keys".
18. **How it behaves.** On a first visit every drop-down is closed. A tap, Enter or A on a heading opens it and
    closes any other; again closes it. The heading has a down arrow that points up while open. A closed
    drop-down's rows are not on the page: they take no focus and are not read. Up and down (keys, d-pad, stick)
    move through the headings and the open one's rows in order; left and right change a value; Escape, B and the
    browser's Back always leave the screen, open or not. If the open one closes while a row in it has the focus,
    the focus goes to its heading. Coming back to the screen in the same visit, the one last opened is open again
    (kept per screen in memory, not in the settings), and with step 7's "a screen remembers where you were" the
    focus is on the part it was left on. A heading is read aloud as its name and "open" or "closed". It opens with
    the shell's own move (anime.js), at once with Less motion. A pure `fold/open.ts` (which is open on each
    screen; what a press on a heading does) has unit cases for each sentence. The journey `drop-downs.spec.ts`
    walks it by touch, by keys alone and by pad.
19. **A card is as tall as its rows.** With every drop-down closed the card ends under its last row and Back: its
    list does not scroll and no blank space is left in it (in the 212 px box, where four 44 px headings do not fit
    the room left, about 106 px, the closed list scrolls as board 6 draws, and every heading and Back are reached
    by scrolling and by keys: lead, 2026-12-09 15:29 UTC, from S8-1d's measure). Open, the card grows to fit; where the game's box is
    too short, the list scrolls so the open heading is its first whole row and as many of its rows as fit show.
    Measured at the three sizes and in the 212 px box, in English, Spanish, Portuguese and Japanese at Normal text
    and in English and Spanish at the biggest, with the dyslexia-friendly letters on and off: each heading is at
    least 44 px tall and on one line, or, only where one line cannot hold it, broken at a space and never
    mid-word (lead, 2026-12-09 16:34 UTC, below); no word is cut or broken mid-word; no two parts overlap; closed, the
    list's own height equals what it holds (but in the 212 px box, see above); open in the 212 px box, the heading and at least one whole row of it
    show and Back can be reached, except where the dyslexia-friendly letters make that first row two lines tall
    (en and es at Bigger 2, es and pt at Normal): there the heading shows whole and the first row is one arrow
    press or one scroll away. (Lead, 2026-12-09 16:34 UTC, from S8-1d's measures: "Hearing and speech" in English
    at Bigger 2 with those letters needs 319 px in a 311 px row, and in the 212 px box a heading, a gap and a
    two-line row need more than the 103 to 123 px the list has. No layout meets the old words there.)
20. **Accessibility and Controls fold, in the test game and wherever a screen is long.** The test game's
    Accessibility is four drop-downs: Quick help (the three Help switches), Seeing (Bigger text, More contrast,
    Colours, Dyslexia-friendly letters), Hearing and speech (Show sounds as words, Read menus out loud, Helper
    sounds), Playing (Less motion, Game speed). Its Controls is "Ready-made layouts" (the layout picker as it is),
    "Your keys" ("Your buttons" once a pad is in use; one row for each action and "Put the controls back"; only
    with keys or a pad), then two plain rows, "Tap instead of hold" and "Move the on-screen buttons". For that,
    the tap switch leaves the key rows' list and becomes a list of its own (`"from": "tap"`), and nothing else
    about the rows changes. The line the planner drew, written in the shell's README: fold a screen that has more
    than about eight rows or that grows with the game; Settings, Sound, Language, Colours, the saves and the
    menus do not fold. Every existing journey that presses a row now inside a drop-down opens it first through
    one helper, `openSection`, and each such step is named in the pull request; no measure is loosened.

Unit S8-1, Framework. The debug window (rows DBG-b and PG-f N13, with DBG-n1 and DBG-n2):

21. **Folded, opened, dragged.** With `?debug` the window starts as a slim bar that reads "Debug", under the HUD's
    top-left chip and clear of it, of the pause button and of the on-screen controls; the canvas it is drawn in is
    only as big as the bar, so every touch around it is the game's. The bar is at least 44 px tall on a touch
    screen. A tap or click on the bar opens the window and another folds it. Dragging the bar, with a mouse or a
    finger, moves the whole window anywhere on the page, and it cannot leave the page. A pure `debug/place.ts`
    (where the window sits after a drag, held inside the page) has unit cases. The journey `debug-window.spec.ts`
    measures: folded, its box and the chip's do not meet on the three sizes; the HUD chip can be read and the
    pause button pressed; opened, its lines are the ones `debugLines` gives; dragged to the far corner it is whole
    inside the page; folded again it is the bar.
22. **Its buttons stay put, and it sets the speed.** The game's event buttons sit beside Hold still and Step one
    tick, above the lines, so nothing a person aims at moves when the lines grow: the journey reads where each
    button is on the menu and again 1 s into play, and they are the same to the pixel (DBG-b). A Speed line, from
    1% to 10 times, with a "Normal" button, sets the debug window's speed (criterion 7): at 25% the ticks in 2 s
    are 30 give or take 6, at 10 times 180 give or take 36 in 0.3 s from the round's start (the test game's round is 360 ticks, so 2 s at 10 times would end it; lead, 2026-12-09 15:00 UTC, critic D's finding), and Normal puts it back. The window's first line
    says the speed when it is not 1. With it, DBG-n1 (`things.spec.ts` waits for the window to show the menu's
    lines before it reads a place) and DBG-n2 (`page.spec.ts` waits for `tick === held + 1`).
23. **The wiring moves, nothing else.** What `start.ts` does today to feed and steer the debug window (the Hold
    still decorator over the session's loop and the `openDebug` call with its reads) is one function in a new
    `debug/wire.ts`, called from `start.ts`; `things.spec.ts`, `page.spec.ts` and `loop.spec.ts` pass before and
    after the move with no step changed (the move is its own commit, S8-1a's).

Unit S8-1, Framework. The whole:

24. **The quality bar.** Every new word is in all six languages and follows a language change at once; each of 7
    to 22 that a person can see has a journey on the device matrix with a row in `docs/superpowers/features.md`.
    Lint, typecheck, the unit tests and the line budgets pass. The four edge cases under "Edge cases" each have
    their test. No existing journey step changes but those named, with why, in the pull request. A game that asks
    for none of this does none of its work, shown by cases that fail by themselves, not by a clock:
    `session.test.ts` spies that with no `watch-replay` button no round is begun, nothing is noted and no Memento
    is serialized; `loop.test.ts` that with no `speed` the loop calls `step` exactly as today (criterion 1); a 2d
    unit case that the stage's listener writes one entry for each thing with `position2D` and nothing else (the
    one cost every 2D game now has, criterion 4). The test game's update time at the median of 600 ticks on the
    `computer` profile, before and after, is a number in the pull request body, not a gate.

Unit S8-2, Examples:

25. `examples/core/record-and-replay` is a small game on the framework's own stack: the square and the three gates
    are Koota entities with `position2D`; the gates passed are in the store and on the HUD as "Gates n / 3" in
    the game's own words. It calls `checkpoint()` at each gate, and for the 20 ticks before it wins it calls
    `slowMotion(0.5)`. Its win screen has "Watch the replay" as the main button, then "Play again" and "Main
    menu". Its pause has Settings; its Accessibility has the four drop-downs with Game speed under Playing. It has
    the top bar, "Click to try" and the controls strip; six languages, with only its own words written. Its README
    says what it shows, that a game needs only the button to get replays, how `checkpoint()` puts dots on the
    line, how to offer Game speed, and its patterns, in the form of step 7's. Harness cases, each a row in the
    Examples feature map, on the three sizes: play is seen 0.5 s and 3.5 s apart and the square moved; a round
    fed to its win shows the win card with the button; the replay shows three dots; its count goes 0, 1, 2, 3 at
    the dots; a jump back lowers the count; Fast ends sooner than Normal (ticks per second read twice); the end's
    hash is the round's; closing lands on the win card; at Game speed 50% the ticks in 3 s are half; with Less
    motion on the 20 slow ticks run at full speed; the bar and the picture never meet, in the 212 px box too. S8-2
    also folds, with the same row, any example's screen that is over the line of criterion 20
    (`settings-for-everyone`'s Controls and its Accessibility rows are the known ones), moves every example to
    the new packages, runs every example's harness cases, and puts each changed picture on the screens page. The
    pull request has its playable preview link.

Unit S8-3, Site:

26. The examples list has a row for it after step 7's, shown as that row is (in preview builds only until the core
    batch goes live), with a test that the row is there and its frame loads.

The slice end (units SE-1 to SE-5):

27. As step 7's criterion 17: the walk's audit has one line per step of every journey the slice added or changed,
    each PASS with its evidence at a named commit, with a touch-only, a keyboard-only and a pad-only walk of a
    replay and of the folded Accessibility screen; the design round's reviewer looked at every screenshot of the
    changed screens at the three sizes and its Important findings are fixed and looked at again; the owner got one
    screens page link and the steps for their own walk (on the iPad and the Mac), and their approval of each
    changed picture is a line under "Approved screens" in `history.md`; the retrospective's audit names every loop
    and each lesson's home, or says nothing was learned.

## Edge cases (`build`'s quality bar; each is settled by a test or a run, never by reading the code)

- **The person leaves mid-request.** Hiding the page during a replay: the loop stops, as today; nothing is saved
  (the game is not in play); coming back, the replay is paused where it was (`replay.spec.ts` hides the page 2 s
  in, shows it 3 s later and reads the same tick, paused, and the saves unchanged). Reloading during a replay: the
  round is gone with the page, the menu shows as on any visit, and Continue loads the last save, which the replay
  never touched. Letting go of the line's handle outside the bar, or the browser taking the finger (a cancel),
  ends the drag at the last moment it reached (the journey lifts outside and sends a cancel). Leaving Accessibility
  with a drop-down open: Back leaves at once (criterion 18's journey). Dragging the debug window and letting go
  outside the page: it stays inside (criterion 21).
- **A slow or failed network.** Nothing in this step fetches: a replay, a jump, a drop-down and the Game speed row
  use no network. `replay.spec.ts` goes offline after the game has started, plays a round, watches it with two
  jumps and closes it, with 0 failed requests and 0 new ones. The debug window's library is fetched only with
  `?debug`, as today; `debug-window.spec.ts` aborts that request and reads that the game still starts and plays.
- **The smallest phone.** Criteria 13, 19 and 21 are measured on the small phone, upright and sideways, and at 640
  by 360 inside the Examples' 212 px game box (`REVIEW.md`), where a word broken mid-word is a cut word: the bar
  in one row there, an open drop-down with its heading and one whole row, and the folded debug bar clear of the
  chip.
- **Safari's engine.** Pointer capture on the line's handle, the range of a slider and timers differ there:
  `replay.spec.ts`, `game-speed.spec.ts` and `drop-downs.spec.ts` run on the `tablet` profile (an iPad on WebKit)
  in CI's browser job, named in the pull request; `draw.spec.ts` joins `tablet`'s list for criterion 4's picture.
  The debug window draws with WebGL 2 in its own canvas and runs today on `computer` only (`things.spec.ts`);
  `debug-window.spec.ts` runs on `small-phone` and `computer`, and on WebKit it is in the owner's walk (SE-4) and
  until then "assumed to pass, not tested".

## Boundaries

- Not built: a replay kept after the page is left, shared, saved to a file or brought in (the tools' `automata
  record` and `automata replay` do that for tests, unchanged); watching while a round is still being played (from
  pause); more than the last round, or more than its last 10 minutes; rewinding play (going back and taking over);
  a replay of another player's round; a picture or video made from a replay; speeds other than the three; sound
  slowed or pitched with the speed; the music following a jump; a game's own marks on the line apart from
  checkpoints (D2); a name or a picture on a dot; Game speed above 100% or below 50% for the player; Game speed
  per player; a reset icon or a caption on Game speed; a drop-down inside a drop-down; several open at once;
  drop-downs kept open between visits; folding Settings, Sound, Language, Colours, the saves or a menu; smooth
  drawing of what a game draws by hand (it may use `stepShare()` itself) or of anything in 3D (step 15 does the
  same there); a call that says "this thing jumped" (a thing a game moves far inside one tick is drawn part-way
  for that one tick; a call for it waits for a game that needs one); the debug window's place kept between
  visits.
- Not changed: the fixed step; a state's JSON, its hash, saves, `Play` files and the tools' commands; how a game
  writes its HUD; the pause screen; the flow file's form (`watch-replay` is an event name like any other); the
  manifest's and the page file's `format`; the 100 ms cap on a late frame; how menus move (they are not on the
  game's loop); the sound buses; play time on a save card, which counts ticks and so counts game time, not clock
  time, at a slower speed.
- The starter gains nothing: it lists no replay button and no Game speed row. Its readers are still run
  (`REVIEW.md`), because the packages under it change.
- Budget: S8-1 about 14 hours of builder time across its five parts (the drop-downs change many journeys' steps),
  S8-2 about 5, S8-3 about 1, the slice end about 5 across its threads. Overrun is twice that. Gauntlet rounds: 3
  (Settings), then stop and report.

## Units

| Unit | Repo, lane | Waits on | Owns | Output | Check |
|---|---|---|---|---|---|
| S8-1 | Framework, lane 2 (`packages/core/`, `packages/shell/`, `packages/2d/`, and a test in `packages/tools/`); its `tests/golden/` moves, if any, are the ones the folded screens explain | this spec merged; step 7's retrospective pull request open, or nothing learned | the files under "Files, S8-1", shared out among five builder threads under "Building S8-1 in parallel" | criteria 1 to 24 | 1 to 24 |
| S8-2 | Examples, lane 2 (root `package.json`) | S8-1 merged and its `preview` packages on npm | `examples/core/record-and-replay/`, its harness cases and feature-map rows, the folded screens of the other examples, the `@automataframework/*` versions | the example | 25 |
| S8-3 | Site, lane 2 (`src/`) | S8-2 merged and on the Examples preview Worker | the row in `src/examples/list.ts` and its test | the row | 26 |
| SE-1 | walk, a fresh thread (Opus 5.5, medium), never a builder | S8-1 to S8-3 merged and green | `audits/<date>-step-8-record-and-replay-e2e-walk.md` | every step PASS | 27 |
| SE-2 | design round, a fresh reviewer (Fable 5.2, medium); fixes by the unit's builder | S8-1 to S8-3 merged; runs beside SE-1 | its findings; the fixes in one pull request per repo touched | every screenshot checked, fixes looked at again | 27 |
| SE-3 | screens page (the coordinator) | SE-1 and SE-2 done | one link, grouped by flow, each screen at each size with its name and commit, old beside new | the owner has the link | 27 |
| SE-4 | the owner's walk | SE-3, and every step of SE-1 passing | steps written for the owner (iPad and Mac, on the preview links): play a round, watch it, drag the line, try Slow and Fast, close it; open Accessibility and each drop-down; set Game speed to 50% and play; watch a square glide on the iPad; open `?debug` on the Mac (Safari too), drag it, set its speed | the owner's word, and the "Approved screens" line | 27 |
| SE-5 | retrospective, a fresh thread (Opus 5.5, medium) | SE-1 and SE-2 each have their audit (`staged-path`, Slice end); it does not wait for SE-3 or SE-4 | `audits/<date>-step-8-record-and-replay-retrospective.md`; at most one rule-change pull request (lane 3, the owner's yes) | lessons homed, memory tidied, rules pruned | 27 |

S8-1 is one pull request, S8-2 one, S8-3 one. S8-2 and S8-3 are small and their approach is plain: each builder
writes its own short plan in its pull request body from criteria 25 and 26, following step 7's example
(`say-hello`) and its Site row, with its repo's `this-repo` and `verify` skills. A changed picture in S8-1 goes on
the screens page for the owner before that pull request merges (`visual-check`); the mockup's approval is not a
picture's approval. While the owner's word of 2026-12-09 04:55 UTC stands, the coordinator may take that approval
under it and writes the dated line under "Approvals taken while the owner sleeps". SE-3 is the whole slice's page.
Step 9 is planned while step 8 wraps up; step 9's build starts when SE-5's pull request is open, or nothing was
learned.

## Building S8-1 in parallel (owner, 2026-12-08 19:48 UTC and card 19:58 UTC: one shared branch)

S8-1 is cut into five parts that own different files, so no two threads write the same file. Each part is a
builder thread (Opus 5.5, medium). The slice ships as one branch and one pull request with one review. The rules
are step 5's, 6's and 7's (`history.md`, Lessons: keep it): every part pushes to the one slice branch (the branch
of the first thread the coordinator starts, named in every later brief with the owner's answer of 2026-12-08 19:58
UTC, "All push to one shared branch", which is each thread's permission to push there); a part commits only files
it owns and names its part first in each commit's subject ("S8-1b: ..."); before each push it fetches the slice
branch and merges it in with a merge commit, never a rebase or a force-push, and a merge that is not clean means a
part wrote a file it does not own: it stops and tells the coordinator; each part keeps its four live-state lines in
its own file, `docs/superpowers/live/<slice branch>-<part>.md`, and deletes it in the commit where it reports. At
most 2 parts write at once: the slice lead takes one of the 3 code-writing places (`gauntlet`).

| Part | Starts | Owns (and nothing else) | Tasks | Its own check before it reports |
|---|---|---|---|---|
| S8-1a, the ground | at once | `packages/shell/tests/parts.ts`, `tests/architecture.test.ts` (D3); the move of `screens/Shell.svelte` to `root/Shell.svelte` and of the debug wiring from `start/start.ts` to a new `debug/wire.ts`, each its own commit with no behaviour changed; `settings/settings.ts` (`gameSpeed`); `formats/formats.ts` (the setting's name, `sliderRanges`, the `section` row, `has-buttons`, `has-replay`, `tap` in a list's `from`); `host/host.ts` (the members under "Files") with their stand-in lines in `make-host/make-host.ts`, `start/start.ts` and `play/session.ts`; `start/api.ts` (the types of the test API's `replay()` and `speed()`); the first file of each new feature folder (`replay/`, `fold/`); every word of the Words table in all six of `packages/shell/messages/*.json`, the files under `compiled/` their tool makes, and, only if a new word's letter is outside a cut, `packages/shell/fonts/` made again by its script; `playwright.config.ts` | S8-1.1 | the architecture test, the line budgets counted and compared with the table under "The shell's parts", typecheck, every shell unit test and the journeys `things`, `page` and `loop` as before, the packs and fonts tests |
| S8-1b, core and 2D | at once, beside S8-1a | `packages/core/src/features/input/loop.ts`, `game/tick.ts`, `game/game.ts`, `game/serialize.ts`, `context/context.ts`, `saves/saves.ts` (the one call to `restoreState`), `plays/plays.ts` (the shared run helper), new `plays/round.ts`, `packages/core/src/index.ts`, `packages/core/README.md`, and their tests; `packages/2d/src/features/draw/draw.ts`, new `draw/places.ts`, `stage/stage.ts`, `run/run.ts`, `packages/2d/README.md`, and their tests, with `draw.spec.ts` | S8-1.2, S8-1.3 | core's and 2d's unit tests, `draw.spec.ts`, typecheck, the budgets, `node-only.test.ts` |
| S8-1c, replay and speed in the shell (owns the pull request) | when S8-1a and S8-1b have reported their checks green on the slice branch | the folder `replay/` after S8-1a's first file, and its tests; everything under `play/` after S8-1a's line, with new `play/speed.ts`, and its tests; `navigate/navigate.ts` and its tests; `hud/Hud.svelte`; `root/Shell.svelte` after its move; `controls-banner/hints.ts`, `controls-banner.ts` and their tests; `remap/pad.ts` (two commands) and its test; `make-host/make-host.ts` and `start/start.ts` after S8-1a's lines; the test game's `public/screens/win.json` and `lose.json`; the journeys `replay.spec.ts` and `game-speed.spec.ts`, the new cases in `loop.spec.ts`, and the whole of `controls-banner.spec.ts` (criterion 16's case, and the `openSection` steps S8-1d lists for it), with their feature-map rows | S8-1.4, S8-1.5, S8-1.6, S8-1.10 | everything in S8-1.10, on the slice branch with all five parts in |
| S8-1d, drop-downs | when S8-1a has reported and a writing place is free | the folder `fold/` after S8-1a's first file, and its tests; `screens/Screen.svelte` (with the `has-replay` line in `shows`, criterion 10), `Slider.svelte`, `List.svelte`, `when.ts` and their tests; everything under `controls-screen/` and its tests; the heading's words in `access/narrate.ts`; the test game's `public/screens/access.json` and `controls-screen.json`; the tools' check of a section (`packages/tools/src/features/check/`) and its test; `packages/shell/README.md`; `packages/shell/tests/lib/` (the helper `openSection`); the journey `drop-downs.spec.ts`, and every step of an existing journey that must open a drop-down first, but for `controls-banner.spec.ts`, which is S8-1c's: S8-1d lists that file's steps that need the helper in its report and does not edit it; with their feature-map rows | S8-1.7, S8-1.8 | its unit tests; its journey and every changed journey on the three profiles (`controls-banner.spec.ts` is red at its key rows until S8-1c adds the listed steps, and S8-1d's report says so); the measures of criteria 19 and 20 |
| S8-1e, the debug window | when S8-1a has reported and a writing place is free | everything under `debug/` after S8-1a's move, and its tests; the journey `debug-window.spec.ts`, and the debug steps of `things.spec.ts` and `page.spec.ts` (DBG-n1, DBG-n2), with their feature-map rows | S8-1.9 | its unit tests; its journeys on `small-phone` and `computer`; the measures of criteria 21 and 22 |

- After S8-1a has reported, `make-host/make-host.ts`, `start/start.ts`, `play/session.ts` and `root/Shell.svelte`
  are S8-1c's, and `debug/wire.ts` is S8-1e's; `host/host.ts`, `start/api.ts`, the six message files,
  `settings/settings.ts` and `formats/formats.ts` stay S8-1a's, and no later part edits them: a member, a word or a
  setting found missing goes to the coordinator, who has S8-1a's thread add it.
- This spec fixes what the later parts read from the first two, so they can start from its words: core's exports
  are `stepShare`, `beforeStep`, `slowMotion`, `takeSlowMotion`, `recordRound`, `seekRound`, `restoreState` and
  the type `Round`, as criteria 2 to 6 word them, and `startLoop`'s `run` has `speed?()` and `draw(share)`.
  S8-1a's stand-ins are: `session.debugSpeed`, an atom of 1 (S8-1e sets it, S8-1c reads it in `speedOf`);
  `host.replay`, the viewer's stores and commands with a stand-in that does nothing; `host.hasReplay`, an atom of
  false; `host.focusKind`, an atom of `'other'`. S8-1d marks a heading with `data-fold="open"` or
  `data-fold="closed"`; S8-1c reads that mark and a slider's `type="range"` for `focusKind` (criterion 16).
- The viewer is below the screens, so it never imports the session: it is handed a port (`seek(tick)`,
  `step()`, `first`, `last`, `marks`, `taken()`), which `play/session.ts` fills. The bar reads the viewer through
  `host.replay`.
- `packages/tools/` gains only S8-1d's check of a section and its test; no other part writes there.
- `packages/shell/tests/journeys/controls-banner.spec.ts` has one writer, S8-1c: it reads key rows on Controls
  (lines 224 to 229, and the same shape at 274, 353 and 396) that "Your keys" now folds away, so S8-1d's report
  lists those steps, and S8-1c adds the `openSection` calls as soon as S8-1d reports, with criterion 16's case.
- `docs/superpowers/features.md` is the one file four parts add rows to, each at the end of a different section,
  so their lines never meet: S8-1c at the end of "Playing through the shell", S8-1d at the end of "Changing a
  game's files", S8-1e at the end of "The page around the game", S8-1b at the end of "Running and drawing a game".
- A part that finds it must change a file another part owns stops and tells the coordinator; it does not edit it.
- The coordinator starts S8-1a and S8-1b together; S8-1d when S8-1a reports (beside S8-1b if it still writes);
  S8-1c when both have reported; S8-1e when S8-1a has reported and one of the two places is free. S8-1c opens the
  draft pull request from the slice branch when it starts, and is the one thread that marks it ready, answers the
  review and queues the merge; it also checks that no live-state file is left. Fixes after the review go to the
  part that owns the file. The one reviewer (Fable 5.2, medium) reads the whole pull request once, after S8-1c
  reports with all five parts in. When builders report done, the coordinator starts the critics and the review the
  lead's brief names without waiting to be asked (the lead cannot start threads).

## The Gauntlet (`gauntlet`; the coordinator fills the two blanks and starts the lead; the slice's first step)

- `[GOAL]`: "A round that can be watched again exactly, with a bar to play, pause, drag and change its speed and a
  dot for each checkpoint; a game speed from 1% to 10 times that changes nothing in the game, with a Game speed
  slider for players and a slow moment a game can ask for; moving things that glide between steps; long screens
  folded into drop-downs; a debug window that folds, drags and sets the speed; and the example
  `record-and-replay`, as `docs/superpowers/specs/2026-12-09-step-8-record-and-replay-design.md` says."
- `[OPTIONAL REFERENCES]`: D4: the spec's criteria and the mockup,
  https://claude.ai/artifact/PgJPmYXJ5LUUBFUuRpTeES; no other game.
- The line that travels with the lead: "Stop after 3 rounds and report the bar reached, the evidence and what is
  left."
- The lead (Fable 5.2, medium) only reads. It splits each unit into the smallest pieces that can be judged alone
  and writes each builder's and critic's brief; the coordinator starts them (Opus 5.5, medium) as threads, at
  most 5 at once and 3 writing, the lead among the 3. This spec fixes what each unit and part owns and the
  criteria; how a part is cut finer is the lead's call, inside that part's files only.
- A critic is not the review. Each lane 2 pull request still gets its one fresh reviewer (Fable 5.2, medium)
  after the Gauntlet's last round, and a fix nobody judged never passes.

## The shell's parts (D3; `packages/shell/tests/parts.ts`)

Counted at ff44f30 with `bun scripts/check-line-budgets.ts`; "after step 7" adds what the specs of steps 6 and 7
plan (their parts `sound`, `touch`, `controls`, `banner`, `languages`, `navigate`). S8-1a counts again on the slice
branch first. A style sheet and the message files are not counted.

| Part | Features, in layer order | Lines after step 7, about | After step 8, about | Budget |
|---|---|---|---|---|
| `base` | formats, words, bus, settings | 773 | 790 (the setting 3, `sliderRanges` 4, the `section` row 8, the two `when`s 2) | 800 |
| `input` | remap, device | 540 | 544 (two pad commands) | 600 |
| `pieces` | parts, loading, error, host, hud, frame-counter, startup | 699 | 709 (the host's members 6, the HUD's cross 4) | 750 |
| `banner` | controls-banner | 513 | 529 (the replay's hints 10, the focus's hint 6) | 550 |
| `controls` | controls-screen | 380 | 392 (the tap switch as its own list) | 400 |
| `access` | access | 366 at ff44f30, plus what step 6 adds | 3 more (a heading's "open" or "closed" in `narrate.ts`) | 450 |
| `fold` (new, D3) | fold | 0 | 110 (`open.ts` 30, `Section.svelte` 80) | 150 |
| `replay` (new, D3) | replay | 0 | 205 (`viewer.ts` 75, `commands.ts` 25, `dots.ts` 15, `ReplayBar.svelte` 90) | 250 |
| `screens` | screens, less `Shell.svelte` | 541 | 559 (a section drawn through a snippet 12, the slider's range 2, the `tap` list 4) | 600 |
| `root` (new, D3) | root (`Shell.svelte`) | 295 | 305 (the replay view 5, its keys and pad handed to the commands 5) | 350 |
| `play` | play | 300 | 330 (`speed.ts` 14, the round noted and stepped 16) | 350 |
| `navigate` | navigate | 401 | 425 (the replay opened and closed, the depth, the hidden page) | 450 |
| `debug` | debug | 188 | 290 (`wire.ts` moved in 45, folded and dragged 30, `place.ts` 15, the Speed line and the buttons 12) | 350 |
| `facade` | make-host | 215 | 223 (S8-1a's stand-ins 4, S8-1c's wiring 4) | 250 |
| `start` | start | 694 | 664 (the debug wiring out 45, its call 8, the viewer's port and the box's fit 7) | 700 |

In the layer list of `tests/architecture.test.ts`, `fold` and `replay` go after `saves-screen` and before
`screens` (each imports only `formats`, `theme`, `host` and core's types, all below it), and `root` goes after
`screens` and before `flow`: it imports `screens`, `hud`, `touch-controls`, `parts`, `access`, `saves-screen` and
`replay`, all below it, and its one importer is `start`. `debug/wire.ts` imports `play` and `navigate` types,
which are below `debug` already. The first test's name, which spells the list out, changes with it. The parts not
in the table gain no line. Outside the shell, `packages/tools` gains about 12 lines (1612 of 3000 at 6321f84). A part that would pass its budget is a new card naming the part, never a quiet move of
lines. The budgets in all go from 9100 to 9600 (250 for `replay`, 150 for `fold`, 100 from the `screens` split).
Core (2652 of 3500 at ff44f30, about 2,810 after step 6) gains about 150 lines and 2d (796 of 1200) about 60.

## Reaches (Graphify at 69c248d, and where it holds no edge, a search of the files, named)

- Core `input/loop.ts` `startLoop`: called by 2d `run/run.ts` `start()` (line 112) and `loop.test.ts` (Graphify),
  and by shell `play/session.ts` `start` (line 251; search: Graphify holds no edge through the package's name).
- Core `game/tick.ts` `step`: called by `replayPlay`, 2d `run.ts`, tools `commands/play.ts` and thirteen core and
  2d test files (Graphify), and by shell `play/session.ts` `advance` (line 160) and core `plays/plays.ts`
  `recordPlay` (search). `drawFrame`: called by `game/systems.test.ts` (Graphify) and 2d `stage/stage.ts` line 57
  (search). The new hook runs inside `step`, so every caller is reached: with no listener nothing changes, which
  `node-only.test.ts`, `plays.test.ts` and the tools' `plays.test.ts` hold.
- Core `game/game.ts` `takeCheckpoint`: called by `checkpoint.test.ts` (Graphify) and shell `play/session.ts` line
  163 (search); `slowMotion` sits beside it. `context/context.ts` `Context` gains fields: its readers are
  `createContext`, `reset`, `saves.ts` `rebuild` (which clears the marks on a load) and `apart.test.ts`.
- Core `saves/saves.ts` `rebuild`: its one caller is `createSaves`'s `read`; its tests are `saves.test.ts`,
  `store.test.ts`, `main-fixture.test.ts` and the shell's `saves`, `old-save` and `save-cards` journeys.
- Core `plays/plays.ts`: `recordPlay` and `replayPlay` are called by `plays.test.ts`, core's
  `tests/features/world/replays.ts` and tools `commands/record.ts`, `replay.ts` and `smooth.ts` (search).
- 2d `draw/draw.ts` `drawEntities2D`: called through `drawSet2D` (Graphify), which games list; `draw.spec.ts`,
  `move-a-shape.test.ts`. 2d `stage/stage.ts` `openStage2D`: called by `run.ts` and shell `start.ts` line 216; its
  `draw` is called by `run.ts` line 121 and shell `session.ts` lines 137 and 260 (search).
- Shell `play/session.ts` `createSession`: its one caller is `begin()`; tests `session.test.ts`. Its `start` is
  wrapped by the Hold still decorator in `start.ts` lines 414 to 430, which moves to `debug/wire.ts`.
- Shell `debug/debug.ts` `openDebug`: called by `begin()` line 492 (Graphify); journeys `things`, `page` (criterion
  11), `loop`.
- Shell `navigate/navigate.ts` `createNavigator`: its one caller is `begin()`; `View` (`host/host.ts`) gains the
  kind `replay`: its readers are `Shell.svelte`, `controls-banner/hints.ts` `placeOf`, `start.ts` (lines 228, 438
  and 443, which read `view.kind`) and `api.ts`.
- Shell `controls-banner/hints.ts` `placeOf`, `hintsFor`: called by `controls-banner.ts` line 53 and
  `hints.test.ts` (Graphify).
- Shell `formats/formats.ts` `screenSchema`, `settingNames`: read by `settings.ts`, `presets.ts`, `Screen.svelte`,
  `Slider.svelte`, `hints.ts` (which looks for a slider among a screen's items, now inside sections too), tools
  `check/words.ts` and `check/layout.ts`, and `access.spec.ts`'s list of screens.
- Shell `screens/Shell.svelte`: imported by `start.ts` line 56 only (search); it moves to `root/`.
- Shell `controls-screen/ControlRows.svelte`: drawn by `List.svelte` for `"from": "controls"`; journeys
  `remap-extras`, `layouts`, `device-sections`, `settings`, `controls-banner`.
- `tests/parts.ts` is read by `tests/architecture.test.ts` and `scripts/check-line-budgets.ts`.
  `playwright.config.ts`: `replay`, `game-speed` and `drop-downs` join the `tablet` and `computer` lists,
  `debug-window` joins `computer`'s, and `**/2d/tests/features/draw/draw.spec.ts` joins `tablet`'s (`small-phone`
  runs every spec already). Its readers: `scripts/select-browser-tests.ts` and
  `tests/scripts/select-browser-tests.test.ts`, which must pass as they are.
- The starter template is not changed; its readers are run all the same (`scripts/check-line-budgets.ts`,
  `packages/tools/tests/lib/tools.ts` `templateGame`, the tools' `newcomer` journey, `automata check`).
- Journeys reached: every journey that opens Accessibility or Controls (`access`, `settings`, `presets`,
  `letters`, `palettes`, `motion`, `cues`, `remap-extras`, `layouts`, `device-sections`, `touch-editor`,
  `controls-banner` (written only by S8-1c), `back`, and step 7's `menus-help` and `languages` where they pass
  through them); every
  journey that reads the debug window (`things`, `page`, `loop`); every journey that plays, since the session and
  the loop change (they must pass as they are). Screens reached: Accessibility, Controls, win and lose (one
  button), the replay (new), the debug window.
- Outside this repo: the examples' Accessibility and Controls screens and every example's packages (S8-2).

## Global constraints

- Owner rules: full words in names; a `2D` or `3D` ending for a thing with both forms (`drawEntities2D`,
  `position2D`; the new file `draw/places.ts` is inside the 2d package and exports nothing a game names;
  `stepShare`, `slowMotion` and `recordRound` have no dimension); config in `config/`, content in `content/`,
  `screens/` only for screens; examples use Koota and the store, with the top bar and "Click to try"; a mockup
  before any new screen or control is built (D1); a reset icon, never words, and here none at all; no caption
  unless truly needed; nothing a game counts is in the shell (the bar, the win card and the dots know of no gate
  or star); drop-downs, not tabs; no blank space in a card; every pull request carries its playable preview link;
  touch first: the bar and the drop-downs are built and shot on the small phone first; plain words a drunk grandma
  could use; a browser test taps a key (down and up) and never holds one across frames on a screen (`REVIEW.md`);
  a new or changed check names the change that turned it red (`REVIEW.md`); a shell screen is measured in the 212
  px box too (`REVIEW.md`).
- KISS, DRY, YAGNI, SOLID and separation of concerns (owner, 2026-12-09 05:17 and 05:50 to 05:52 UTC; planners and
  reviewers name the one a change follows or breaks). Here: **DRY**: one way back from JSON (`restoreState`), one
  run helper for a `Play` and a round, one place that works out the speed (`speedOf`), one table of replay
  commands for the bar, the keys and the pad, one table of slider ranges, one helper that opens a drop-down in
  tests; **KISS**: speed is one multiplication in the loop; a jump is a Memento and a short play forward; a dot is
  a checkpoint; a drop-down's closed rows are simply not drawn; **YAGNI**: no keeping, sharing or rewinding, no
  jump call, no nesting, no round recorded for a game with no button; **separation of concerns and SOLID**: what
  happened (core, pure, in Node) is apart from how it is watched (the viewer) and how it is drawn (the bar); the
  viewer depends on a port, not on the session; drawing between ticks is the stage's and never touches the state.
  A builder who finds a second copy of something this step touches folds it into the first or says why not in the
  pull request.
- Patterns, named in each pull request and in the example's README; one that does not fit is dropped with a line
  saying why, never forced in:
  - **Architecture:** **event sourcing** (the round is its inputs, with Mementos as snapshots and the oldest
    compacted away); **ports and adapters** (the viewer's port, filled by the session); **layered** (the shell's
    parts; `replay` and `fold` below the screens); **validation at the boundary** (the `section` row's schema and
    `automata check`).
  - **Design:** **Memento** (the state every 300 ticks, and the round's first); **Command** (a tick's inputs, and
    the replay's own commands); **State** (the viewer: playing, paused, ended); **Observer** (`beforeStep`; the
    bar hears the viewer's stores); **Decorator** (Hold still over the loop's hooks, moved, not changed);
    **dependency injection** (the viewer's time, the loop's frames).
  - **Game** (gameprogrammingpatterns.com): **Game Loop** (the fixed step, the time owed, now with a speed and the
    share left over for drawing); **Command** (inputs as things that can be kept and handed back); **Double
    Buffer** (each thing's place a tick ago beside its place now); **Update Method** is as it was.
- Pure logic lives in `.ts` files with unit tests; Svelte files draw. One job per file.
- A change does not edit its own check: a changed or deleted journey step is named, with why, in the pull request.

## Files, S8-1 (line counts are estimates of what is added)

| File | Part | Change | Lines |
|---|---|---|---|
| `packages/shell/tests/parts.ts`, `tests/architecture.test.ts` | a | the parts and the layer order above (D3), and the first test's name | 14 |
| `packages/shell/src/features/root/Shell.svelte` (moved from `screens/`), `start/start.ts` line 56 | a | a move, and its one import | 0 |
| `packages/shell/src/features/debug/wire.ts` (new), `start/start.ts` | a | the Hold still decorator and the `openDebug` call with its reads, moved as one function; its call | 45 in, 45 out, 8 |
| `packages/shell/src/features/settings/settings.ts` | a | `gameSpeed` (50 to 100 in tens, 100) | 3 |
| `packages/shell/src/features/formats/formats.ts` | a | `gameSpeed` in `settingNames`; `sliderRanges`; the `section` row; `has-buttons`; `has-replay`; `tap` in a list's `from` | 14 |
| `packages/shell/src/features/host/host.ts`, `make-host/make-host.ts`, `play/session.ts`, `start/api.ts` | a | `replay`, `hasReplay` and `focusKind` on `Host`, and `kind: 'replay'` on `View`, with stand-ins; `session.debugSpeed`; the test API's types | 12 |
| `packages/shell/messages/*.json` (six), `compiled/` | a | the words below | data |
| `playwright.config.ts` | a | the lists under "Reaches" | 3 |
| `packages/core/src/features/input/loop.ts` | b | `speed`; the share handed to `draw` | 6 |
| `packages/core/src/features/game/tick.ts`, `context/context.ts` | b | `beforeStep` and its call; the share kept by `drawFrame` and read by `stepShare` | 18 |
| `packages/core/src/features/game/game.ts` | b | `slowMotion`, `takeSlowMotion` | 12 |
| `packages/core/src/features/game/serialize.ts`, `saves/saves.ts` | b | `restoreState`, and `rebuild` calling it | 12, less 8 |
| `packages/core/src/features/plays/round.ts` (new), `plays/plays.ts` | b | `recordRound`, `seekRound`, `Round`; the shared run helper | 95 |
| `packages/core/src/index.ts`, `README.md` | b | the new exports; a section on game speed, slow moments, smooth drawing and rounds | 5, words |
| `packages/2d/src/features/draw/places.ts` (new), `draw/draw.ts` | b | the places a tick ago; the blend | 45 |
| `packages/2d/src/features/stage/stage.ts`, `run/run.ts`, `README.md` | b | the listener added when the stage opens; the share handed on | 8, words |
| `packages/shell/src/features/play/speed.ts` (new), `play/session.ts` | c | `speedOf`; the round noted and stepped; the port for the viewer; the share and the speed handed to the loop | 30 |
| `packages/shell/src/features/replay/viewer.ts`, `commands.ts`, `dots.ts`, `ReplayBar.svelte` (new) | c | criteria 10 to 15 | 205 |
| `packages/shell/src/features/navigate/navigate.ts` | c | `watch-replay`; the view `replay`; closing; the depth; the hidden page | 24 |
| `packages/shell/src/features/hud/Hud.svelte` | c | the cross in a replay | 4 |
| `packages/shell/src/features/root/Shell.svelte` | c | the bar drawn in a replay; keys and pad handed to the commands; `focusKind` | 10 |
| `packages/shell/src/features/controls-banner/hints.ts`, `controls-banner.ts` | c | the replay's hints; the focus's hint | 16 |
| `packages/shell/src/features/remap/pad.ts` | c | the two shoulder buttons as commands | 4 |
| `packages/shell/src/features/make-host/make-host.ts`, `start/start.ts` | c | the viewer made and handed on; the picture fitted above the bar | 11 |
| the test game's `public/screens/win.json`, `lose.json` | c | "Watch the replay" (the main button on neither: the test game's own stay first) | data |
| `packages/shell/src/features/fold/open.ts`, `Section.svelte` (new) | d | criteria 17 to 19 | 110 |
| `packages/shell/src/features/screens/Screen.svelte`, `Slider.svelte`, `List.svelte`, `when.ts` | d | a row drawn through one snippet, so a section draws its rows the same way; the slider's range from the table; the `tap` list; `has-buttons`; `has-replay` read from `host.hasReplay` in `shows` | 18 |
| `packages/shell/src/features/controls-screen/ControlRows.svelte`, new `TapSwitch.svelte` | d | the tap switch on its own | 12 |
| `packages/shell/src/features/access/narrate.ts` | d | a heading's "open" or "closed" | 3 |
| the test game's `public/screens/access.json`, `controls-screen.json` | d | folded as criterion 20 says | data |
| `packages/tools/src/features/check/` (the file that checks a screen's words) and its test | d | a section's heading (`label` and `padLabel`, which `words.ts` does not read today) and its rows are checked; the three faults named | 12 |
| `packages/shell/src/features/debug/debug.ts`, new `place.ts`, `wire.ts` | e | folded, dragged, the buttons up, the Speed line | 57 |

## Words (the builder keeps the message files' own spelling and adds any small word in the same plain style)

The mockup's table gives a first draft of each in all six languages; S8-1a writes them into the six files. The
four languages beyond English and Spanish are a machine's words, as step 7's are.

| Use | Name | English | Spanish |
|---|---|---|---|
| The win card's button | `watchReplay` | Watch the replay | Ver la repetición |
| The play button at the end | `watchAgain` | Watch again | Ver otra vez |
| The play button, read aloud | `playReplay`, `pauseReplay` | Play, Pause | Reproducir, Pausa |
| The line, read aloud | `replayAt` | {now} seconds of {all} | {now} segundos de {all} |
| The speeds | `speedSlow`, `speedNormal`, `speedFast` | Slow, Normal, Fast | Lento, Normal, Rápido |
| The slider | `gameSpeed` | Game speed | Velocidad del juego |
| Accessibility's headings | `quickHelp`, `seeing`, `hearingAndSpeech`, `playing` | Quick help, Seeing, Hearing and speech, Playing | Ayuda rápida, Vista, Oído y voz, Juego |
| Controls' headings | `readyMadeLayouts`, `yourKeys`, `yourButtons` | Ready-made layouts, Your keys, Your buttons | Diseños listos, Tus teclas, Tus botones |
| A heading, read aloud | `sectionOpen`, `sectionClosed` | {name}, open; {name}, closed | {name}, abierto; {name}, cerrado |
| The strip in a replay | `hintPlayPause`, `hintJump`, `hintSpeed` | Play or pause, Jump, Speed | Reproducir o pausar, Saltar, Velocidad |
| The strip on a heading | `hintOpen` | Open | Abrir |

The cross, the strip's "Close" and the closed heading's hint use the shell's `close`, which is there. The example's
own words, in its six languages: its name "Record and replay", "Gates", and its goal line.

## Review focus

- The state, its hash, a save and a `Play` are byte for byte what they were: speed, the share, the places a tick
  ago, the slow moment and the round are all outside the state. A replay ends on the round's hash.
- With no button, no round is kept and no Memento made; the 2D stage's listener writes only the places
  (criterion 24's spy cases; the measured update time in the body is a number to read, not a gate).
- A still picture is drawn at share 1; a new game, a load and a jump never slide a thing.
- A replay saves nothing, sends no flow event, buzzes nothing, and closes back to the very screen and state it
  left; the session's own round is not harmed by being watched twice.
- The bar never meets the picture, at any size, in any of the languages measured; nothing on it is under 44 px.
- No word about gates, stars or scores is in the shell.
- A closed drop-down's rows are not focusable and not read; Back never means "close this"; the card has no blank.
- Every changed journey step is named; `openSection` is the only new way a test reaches a folded row.
- The two moves (`Shell.svelte`, the debug wiring) are moves: their commits change no behaviour and no test.
- The parts table and the layer list agree; `replay` and `fold` import nothing above them.
- The `tablet` (WebKit) runs of `replay.spec.ts`, `game-speed.spec.ts`, `drop-downs.spec.ts` and `draw.spec.ts`
  are named in the pull request.

## Plan, S8-1 (test first; each task ends with its checks run through `check.mjs` and a commit with `Checked:`)

- [ ] **S8-1.1 The ground (a).** Count the parts on the slice branch with `bun scripts/check-line-budgets.ts` and
  compare with the table; a part with less room than the table needs is told to the coordinator as a card before
  the later parts start. First commit: `Shell.svelte` moves to `root/`, with `parts.ts`, the layer list and its
  test's name (the three journeys `things`, `page`, `loop` and the unit tests pass as they are). Second commit: the
  debug wiring moves to `debug/wire.ts` (the same three journeys). Then: the first file of `replay/` and `fold/`;
  `gameSpeed` with its unit cases (100 at first; 70 kept; 55 and "fast" read as 100); `sliderRanges` and the
  `section` row with their cases (a section in a section and an empty one refused; `padLabel` and `when` kept);
  the two `when`s; `tap` in a list's `from` (a schema case: a list from `tap` is read); the host's stand-ins; the words in six files and the packs and fonts tests; the journeys in the
  profile lists.
- [ ] **S8-1.2 Core: speed, the share, the hook, the slow moment (b).** Unit tests first, failing, for criteria 1,
  2, 3 and 6. Then `loop.ts`, `tick.ts`, `context.ts`, `game.ts` and the exports. `node-only.test.ts` and every
  core test of today pass as they are.
- [ ] **S8-1.3 Core: the round; 2D: smooth drawing (b).** Unit tests first for `round.ts` (criterion 5) with the
  2,000-tick fixture made in the test from a seed. Then `restoreState`, the run helper, `round.ts`. Then the unit
  tests of criterion 4 with a draw recorder, `places.ts`, the blend in `draw.ts`, the stage's listener and
  `run.ts`; then `draw.spec.ts`'s picture case. The READMEs.
- [ ] **S8-1.4 The outer journeys, failing (c).** New `replay.spec.ts` and `game-speed.spec.ts` with their
  feature-map rows: criteria 8 and 10 to 15 and the edge cases (hidden, offline, a cancelled drag). Confirm each
  case fails because the part is not there.
- [ ] **S8-1.5 Speed and the round in the session (c).** Unit tests first for `speed.ts` (criterion 7) and the
  session's new cases (7 and 9). Then `speed.ts`, the session's loop taking `speed` and handing the share, the
  round kept only with the button, and the port. `game-speed.spec.ts` passes.
- [ ] **S8-1.6 The viewer, the bar and the way in and out (c).** Unit tests first for `viewer.ts`, `commands.ts`
  and `dots.ts`. Then the viewer; the bar, small phone first, then the 212 px box; `watch-replay` and the view in
  `navigate.ts`; the cross on the HUD; the keys and the pad in `Shell.svelte` and `pad.ts`; the strip's hints and
  the focus's hint (criterion 16); the picture fitted above the bar; the test game's two buttons. Once S8-1d
  reports: the `openSection` steps it lists for `controls-banner.spec.ts`, and criterion 16's case there.
- [ ] **S8-1.7 The drop-down (d).** The journey `drop-downs.spec.ts` first, failing. Unit tests for `open.ts`.
  Then `Section.svelte`, the row snippet in `Screen.svelte`, the `has-replay` line in its `shows` with its two
  unit cases (criterion 10), the heading's words for the narrator, the tools' check with its three faults
  (`padLabel` read as `label` is).
- [ ] **S8-1.8 The two screens folded, and the slider (d).** The helper `openSection`; the test game's
  Accessibility and Controls files; the tap switch on its own; the slider's range from the table and the Game
  speed row under Playing. Then every journey under "Reaches" is run: a step that must open a drop-down first
  gains the helper's call and is listed (the steps of `controls-banner.spec.ts` are listed for S8-1c, not
  edited); the measures of criterion 19.
- [ ] **S8-1.9 The debug window (e).** Unit tests first for `place.ts`. The journey `debug-window.spec.ts`,
  failing. Then folded and dragged, the buttons above the lines, the Speed line through `session.debugSpeed`,
  DBG-n1 and DBG-n2.
- [ ] **S8-1.10 Finish (c).** Every new journey passes on the device matrix; every journey of the shell and the
  tools' `newcomer` journey pass; `verify` drives new game, a round to its win, the replay with a drag, Slow, Fast
  and the cross, then Settings, Accessibility, each drop-down, Game speed at 50% and play, then `?debug` opened,
  dragged and its speed set; shots of every changed screen at the three sizes and in the 212 px box for the
  screens page, old beside new, and play and a replay each 0.5 s and 3.5 s apart; criterion 24's measure; lint,
  typecheck, unit tests, budgets; the pull request body (Lane, Acceptance criteria, Reaches, patterns and
  principles, changed journey steps, the `tablet` WebKit runs named); the review.

## Calls made in writing (each is the planner's, and the owner may overrule any)

- A round is from the last time play began from a whole state (a new game, a retry, the next episode, a load) to
  its outcome. A round begun by a load replays from the load, not from the game's first tick.
- Only a finished round can be watched. Watching from pause would need the game put back mid-round afterwards; it
  can be added later with no change to what is kept.
- The button is offered by the game on whichever screen it likes (win, lose, both); the shell shows it only while
  a round is kept. The test game lists it on both; the example on its win.
- A replay keeps at most the last 10 minutes of a round, with a Memento every 5 seconds. A longer round still
  ends on its true end; the line starts 10 minutes before it. Both numbers are constants in one place.
- A replay always opens at Normal and playing, and its speed is its own: the Game speed slider does not change it
  (the mockup's table).
- The slow moment a game asks for shows in a replay too, at the replay's speed times it, so the round looks as it
  did. With Less motion on it is skipped in play and in a replay.
- A still game is drawn at the newest tick (share 1). On the frame a game pauses, moving things step forward by
  less than one tick's travel; in exchange a still picture is always exactly a tick, which tests and saves' small
  pictures rely on.
- Smooth drawing covers what the framework draws for a thing (`position2D`, and a picture's turn). A game that
  draws by hand reads `stepShare()` if it wants the same. A thing moved far inside one tick (a wrap, a teleport)
  is drawn part-way for that one tick; at full speed that is under 17 ms.
- Drawing between ticks shows the game up to one tick late (about 17 ms at full speed). This is the article's own
  trade, and the owner asked for the article.
- Pad up and down change a replay's speed as well as the shoulder buttons, because the keys and the pad share one
  command table and the keys use up and down.
- `has-buttons` is a new `when` for "keys or a pad", so "Your keys" hides on a phone with neither, as the key
  rows do today.
- The debug window's speed multiplies whatever else sets the speed, so a person building a game can watch a slow
  moment at a tenth.
- The test game's rules do not change: it already marks a checkpoint at each star, so it has dots; it asks for no
  slow moment (the example does), so no journey of today waits longer for its win.
- The strip's hint following the focus (criterion 16) is needed for "Open" and "Close" and also makes "Change"
  true: today it shows on a whole screen if any row is a slider.

## Self-review

- Every queue row is covered: 8 (criteria 9 to 15, 25, 26), 8-t (1, 6, 7, 22's Speed line, 11's three speeds),
  8-q (8), 8-i (2, 3, 4), DBG-b (22), PG-f N13 (21), DBG-n1 and DBG-n2 (22), the owner's drop-downs (17 to 20),
  and the slice end (27).
- Every decision has its home: D1 the mockup and the boards named in criteria 10 to 14 and 17 to 22; D2 criterion
  14 and the marks in 5; D3 the parts table; D4 the Gauntlet; D5 criterion 15. D2 to D5 are in the table of
  approvals taken while the owner slept, each with what reversing it costs.
- Every criterion names a check a program can run; 10 to 13, 19 and 21 also give the reviewer pictures; 27 names
  files.
- No part owns a file another owns; where a file changes hands (S8-1a's stand-in lines, first files and two
  moves) the order is fixed; `features.md` is added to in four different sections; the three repos do not share a
  file.
- The four edge cases each have a test, named under "Edge cases".
- The lessons whose trigger this work matches are carried: every open choice asked back to back with one spec
  pull request and one audit round; parts by the files they own on one branch; the 640 by 360 page with a 212 px
  box; keys tapped, not held; a new check names what turned it red; a changed template's readers listed (it is
  not changed, and its readers run); the coordinator starts the critics when builders report; `main`'s new rules
  read again once steps 6 and 7 are merged.
- The principles are named where they bite (Global constraints), with the patterns of all three kinds.
- Open: no product decision blocks the build; D2 to D5 await the owner's look. Three risks are named where they
  bite: the line counts are `main`'s plus two specs' estimates, so S8-1a counts first and a short part is a card;
  folding two screens touches many journeys' steps (the 14 hour budget, the one helper, task S8-1.8); and the
  debug window's canvas as small as its bar depends on how the library takes a canvas that changes size, which
  S8-1e tries first and reports before it builds the rest.
