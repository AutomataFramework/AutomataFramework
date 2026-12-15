- Task: critic B, one round, on Framework draft #217 (step 9 S9-1): preloading and episode reads, criteria 7, 11-14.
- Last commit judged: 21b32bf (branch claude/project-thread-wxkxlr). This file is the critic's only commit.
- Next step: the lead fixes I1-I3 (or takes I1 to the owner); the same critic rechecks only those fixes.
- Open decisions: I1 may be the owner's (what the menu shows behind it once a pick is ready).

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
