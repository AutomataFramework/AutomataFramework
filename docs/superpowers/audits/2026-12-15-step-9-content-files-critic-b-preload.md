- Task: critic B on Framework draft #217 (step 9 S9-1): preloading and episode reads; recheck of the fixes done.
- Last commit judged: 1a44235 (fixes ccb6210, 16776ab). The critic commits only this file.
- Next step: none for critic B; 1a44235 PASS for preloading and episode reads.
- Open decisions: none.

# Step 9 critic B: preloading and episode reads (21b32bf)

Critic B, Opus 5.5, medium. Spec: `docs/superpowers/specs/2026-12-09-step-9-content-files-design.md`, criteria 7, 11-14
and the edge cases "slow or failed network" and "the person leaves mid-request". Mockup board 3 (preload has no UI).

**Verdict: 21b32bf FAIL: 3 Important, 8 Nit.**

## What ran (at 21b32bf, this container)

- `bun test` on `session.test.ts` and `preload.test.ts`: 33 pass, 0 fail.
- `playwright test` `preload.spec.ts` and `episode-files.spec.ts`, small-phone and computer (Chromium): 6 of 6 pass.
- `preload.spec.ts` `--repeat-each=6` on small-phone and computer, to read the spread of the four counts: 12 of 12 pass.
  The gate (a guessed pick within 2 frames) held every time: newGuessed 1-2, continueGuessed 1-2.
  Small phone: newNotGuessed 4-7, continueNotGuessed 3-5. Computer: newNotGuessed 5-6, continueNotGuessed 1, 1, 1, 1, 6, 4
  (see N4).
- A throwaway journey (deleted, not committed) read `__automata.state()` on the menu and after two language changes.
- Not run: the `tablet` (WebKit) profile; no WebKit here. Graphify's index is at e97413a, before `loadEpisode`, so its
  callers came from a search: `start.ts` 190 (first episode) and 285/293 (`readEpisode`), nothing else.

## Ruling on the known edge: a pick is made only before any play

**Keep it.** `prepare` writes `current` and resets the world through `newState` / `saves.read`; after play that state is
the one the kept round, `episode`, `carried` and `played` belong to, and a pick made then would replace it under them.
What is left to gain after play is small: every episode played is already read (criterion 14's part), and the measured
rest is 3-6 frames for the state alone. KISS and YAGNI favour the narrow rule. It narrows the spec's wording ("once
the menu has drawn its first frame" and the owner's "the main menu quietly preloads", both of which read as every visit),
so it must be written as a choice in the pull request body (N8). The unit case "play already begun" already covers it.

## Important

**I1. The ready pick is drawn behind the menu, so preloading shows.** `session.prepare` puts the made state into
`current` (`session.ts` 278) and the loop draws `current` every frame on every screen (`draw()`, 338-340); the menu is
see-through over the game (step 5 picture `computer-14-menu-with-continue.png`). Evidence: with a save in Save 1 at
x 187, the menu's first frames show the fresh state (x 40, `begin(1)`), then the save's scene once the pick is made; for
a save in another episode the jump waits on that episode's fetch, so on a slow phone the level behind the menu changes
seconds after it shows. With no save, each setting change makes a new game state with a new seed (throwaway journey:
three different seeds, at the menu, after Spanish, after English), so a game whose start uses its seed reshuffles what is
behind the settings screens. Expected (criterion 14, board 3): "no sign, no bar, no wait"; preloading has no picture.
Fix, bounded: while no play has begun, keep drawing the state from before the pick (keep the pre-pick state object for
`draw` until the press), or keep the canvas's last picture until play or a resize; if neither can work with one world,
put "what the menu shows behind it once a pick is ready" to the owner as a card. A journey reads the player's position
behind the menu before and after the pick is made and finds it unchanged.

**I2. The edge-case journeys of criteria 11 and 14 are missing.** S9-1.6 asks for them by name ("a slow read, a failed
read, a failed menu read"); the spec's edge cases name each run: `level-2.json` delayed 2 s shows the loading screen with
its tip; aborted, the page says so with the file's name; a menu read aborted once is forgotten and the press reads it
again behind the loading screen. Evidence: `episode-files.spec.ts` has two tests, neither routes, delays nor aborts a
request; no other journey does. Expected: each of the three is a journey step. Fix: three steps in
`episode-files.spec.ts` with `page.route` (delay, abort, abort once then continue), on small-phone, tablet and computer.

**I3. A press during a menu read that then fails gets the failure, not a second read.** The spec says a failed menu read
is forgotten and the press reads it again. `readEpisode`'s loud path (`start.ts` 293) calls `loadEpisode`, which hands
back the read already in flight (`load.ts` 218-219); if that read fails, the press says the mistake on the page and the
game stops there. Only a press after the failed read has ended reads again. On a slow phone network, the case the spec
is about, the press often lands while the read is still going. Fix, bounded: in the loud path, when the read it shared
was begun quietly and fails, call `loadEpisode` once more (the failure already took it out of the cache) before saying
anything; I2's "abort once" step, with the press made while the first read is held, checks it.

## Nit

- **N1.** `reading` is one boolean shared by every read: `reading = !quietly` clears a loud read's flag, and a quiet
  read's `finally` clears it while a loud read is still going (`session.ts` 105-106). Harmless today (loads await before
  play; no quiet read runs after play), but a count of loud reads would say what it means.
- **N2.** A drop does not stop a `prepare` already awaiting its read; two in flight can end out of order, so an older
  guess can overwrite a newer one. Never a wrong state (`take` compares the slot), only a lost pick. A number bumped by
  `drop` and checked after the await would end it.
- **N3.** `settings.subscribe` drops and remakes the pick on every setting (volume, `gpuNoted`, a binding), one
  `newState` per quiet moment while a slider is dragged. Listening only to what the made state reads, or waiting until
  the settings screen is left, would cost less; the spec's "a setting" allows either.
- **N4.** `preload.spec.ts`'s "Continue not guessed" is not reliably not guessed: on computer it read 1 frame in 4 of 6
  runs, fewer than the guessed count, because whether `slot-1` is the newest save depends on an Autosave when the page
  went away. Its comment says "pressed before the page was ever quiet", which the code does not make sure of. Make it
  deterministic (load a slot that is not the newest, named as such) so the four numbers in the body mean what they say.
- **N5.** A file changed live on the menu drops the ready pick (`takeChanges`, 210) but `preparePick` is not told, so
  no fresh pick is made until some other change. Dev only.
- **N6.** An episode file that cannot be read is blamed on line 1 of `automata.json` (`loadEpisode`, `load.ts` 226,
  `readEntry(..., 1)`), where `loadGame` names the entry's own line (189). Criterion 11 says "as any file's mistake is
  today". Keep the line of each entry with the loaded manifest.
- **N7.** A save loaded after a change made on the menu never runs `reload` (`take` sets `reloadDue` false), so the
  saved world keeps the old file's things; criterion 7 says "the next play uses it". Either run `reload` once after a
  load when a change was taken since the page opened, or write in the spec that a save keeps the world it was saved with.
- **N8.** The pull request body is from before the start wiring: criteria 11-14 unticked, "Browser journeys not run
  yet", no four frame counts, and no line for the "only before any play" choice. Rewrite it with the counts and the
  choice when the build ends.
- **N9.** No unit case presses a button while `prepare` is still awaiting its read (the spec's "leaving the menu while
  the guess is being made"). The code handles it (`started`, 276); a case with a held read would keep it so.

## What holds

- `guessNext` is the menu's own rule; `preparePick` makes one pick at a time in quiet time, with the timer for Safari.
- One `startPlay`-like path: `take()` behind `newGame` and `load`; a ready new game and a ready Continue hash the same at
  tick 300 as fresh ones (unit cases); the other button and a dropped pick start as before.
- `loadEpisode` reads each episode once; New game with no save fetches nothing on the menu and shows no loading screen;
  a save in episode two fetches `level-2.json` on the menu once and Continue shows no loading screen (journeys pass).
- `load` and `nextEpisode` await their read; `navigate.ts` awaits `load` before play; `reading` holds the loop during
  `nextEpisode`'s read.

## Recheck of the fixes at 6f02213 (fix 41d01b0)

**Verdict: 6f02213 FAIL: 2 Important (R1, R2).** I3 and N8 hold; I2 holds except for the step R2 names.

What ran at 6f02213: `bun test` `session.test.ts` + `preload.test.ts` 34 pass; `episode-files.spec.ts` (5 tests) and
`preload.spec.ts` on small-phone and computer, all pass (preload counts 1/3-4/1/3); two throwaway journeys (kept as
`/mnt/project-files/step-9-critic-b/zz-scratch.spec.ts`, not committed). Tablet (WebKit) not run here.

- **I1, drawing a ready pick: fixed for the case found, with a new hole (R1).** `draw()` skips `stage.draw` while a pick
  is ready; the unit case "a ready pick is never drawn" holds.
- **I2, edge-case journeys: in.** The 2 s read shows the loading screen with a tip, and the failed read names
  `content/level-2.json`. Both pass on small-phone and computer. The third step is R2.
- **I3, reading once more: fixed.** Checked by a program: a throwaway journey holds the first `level-2.json` request,
  presses Continue, waits for `.automata-loading`, then lets the request fail. With the fix it plays episode two after 2
  requests (small-phone and computer). With the retry line taken out it fails ("Waited for the screen play but the game
  showed saves").
- **N8: in the body** under "Choices made in the build".

**R1 (Important). The game behind the menu goes blank after a resize while a pick is ready.** A resize clears the
canvas (`fitAboveBar` on the box's `ResizeObserver`), and `draw()` now draws nothing until the press. Evidence: a
throwaway journey on small-phone, no save, menu, a quiet moment, then the viewport set to 640 by 360 (turning the
phone, or Full screen, or a window resize). Before: the level drawn behind the menu (`scratch-menu-before.png`). After:
black behind the menu until New game (`scratch-menu-resized.png`), both in `/mnt/project-files/step-9-critic-b/`.
Expected: the picture behind the menu stays whole. Fix: draw once after each resize even while a pick is ready (a
resize repaints the whole picture anyway), or drop the ready pick on a resize. A unit case: a ready pick and a stage
resize, then one draw. Or a journey: resize while a pick is ready, and the canvas is not blank.

**R2 (Important). The journey for I3 passes without the fix.** "a quiet read on the menu that failed is read again by
the press" aborts the first request at once and waits for `tries` to be 1, so the quiet read has already failed and
left the cache before Continue. That path read again before 41d01b0 too. Evidence: with `if (!done.ok && shared) done =
await readIt()` taken out of `start.ts`, the step still passes on small-phone. Expected (I3's check): the press is made
while the first read is still going. Fix: hold the first `level-2.json` request in the route until
`.automata-loading` is attached after Continue's press, then abort it. The throwaway journey above does exactly that,
and it is red without the fix and green with it.

## Second recheck: R1 and R2 at 1a44235 (fixes ccb6210, 16776ab)

**Verdict: 1a44235 PASS.** Only R1 and R2 were rechecked.

What ran at 1a44235: `bun test` `session.test.ts` + `preload.test.ts` 35 pass; on small-phone and computer:
`episode-files.spec.ts` (5), `preload.spec.ts` (counts 1/3-5/1/4) and the throwaway journeys, 14 of 14 pass. Tablet
(WebKit) not run here.

- **R1: fixed.** A dropped pick puts the menu's own game back (`unready`, `begin(1)`), a resize of the game box is one of
  the changes that drop a pick, and `quietTime` waits a frame before the idle callback, so the menu's game is drawn
  before a pick holds drawing. The throwaway resize journey (small phone, then 640 by 360 on the menu with a pick
  ready) now shows the level behind the menu where it showed black at 6f02213. The new unit case reads that the next
  frame after a drop draws the menu game.
- **R2: fixed.** The step now holds the menu's quiet read until `.automata-loading` is attached after Continue's press,
  then aborts it. With `if (!done.ok && shared) done = await readIt()` taken out of `start.ts`, the step fails on
  small-phone ("Waited for the screen play but the game showed saves"). With it in, the step passes.
