efc7d5d FAIL: 3 important

- Current task: plan audit 1 of step 6 Sound (`specs/2026-12-09-step-6-sound-design.md`, queue rows 6, 6-t, 6-q, 6-w to 6-r, two owner-rules lines) at efc7d5d.
- Last commit: the plan commit read is efc7d5d (branch `claude/project-thread-hfhym6`), audited 2026-12-09T02:21Z.
- Next step: the planner fixes I1 to I3; this auditor rechecks only the change.
- Open decisions: D2 (room in the shell) and D3 (the Gauntlet bar) are the owner's and still open; noted, not failed.

# Plan audit 1: step 6, Sound

Auditor: Opus 5.5, medium, fresh thread, `review` skill. Read: the spec, the queue and owner-rules diffs, the live-state
file, `CLAUDE.md`, the skills `review`, `staged-path`, `gauntlet`, `build` (quality bar), `REVIEW.md` (Lessons), the
approved mockup https://claude.ai/artifact/5ZS5h1xqmK4P8SCCQkXMb8 (version 1796782309-cc9f), and the code at efc7d5d
(the same tree as `main` 86f838c outside `docs/`). Graphify (indexed at 86f838c) for the save load path.

## What holds (checked, not assumed)

- Line budgets as the spec states them, run with `bun scripts/check-line-budgets.ts` at efc7d5d: page 545/550,
  controls 693/700, play 646/650, look 546/550, start 680/700, core 2652/3500, 2d 796/1200. Budgets sum to 8300 today;
  D2 as recommended (+`sound` 200, `controls` 700 -> `touch` 450 + `controls` 400) gives 8650, as written.
- `sound/sound.ts` imports only core and the `Settings` type; its one caller is `start/start.ts`, so moving it in the
  layer list after `press-to-start` breaks no layer rule. `touch-controls` and `controls-screen` are neighbours.
- 4-h2 is real: `play/session.ts` ends the picture finger on any window `pointerup`. 4-h1 is real:
  `packages/2d/src/features/run/controls.ts` listens for `pointerup` only. P1 is real: `Hud.svelte` line 63
  `aria-label={$t('paused')}`.
- `createAudio` has two buses, one copy of a loop, wake on first press, `played()` and `gain()`; `state()` and the
  director/voices are new, as the Files table says. Test API `gain`/`played` exist in `start/api.ts`.
- The test game has episode two (`level-2`) for criterion 8's second track; music is asked at `tick === 0` today.
- Mockup boards match the criteria: Background sound slider fourth (1, crit. 9); floating stick on the left half
  (2, crit. 14); near miss within half a button, closest wins (3, crit. 13, with the owner's overlap answer);
  notice bottom middle above controls/Back (4, crit. 18); main button full row, rest two to a row (5, crit. 20);
  two rooms with a HUD chip naming the room whose music plays (6, crit. 23).
- Parallel split: no file owned by two parts in the Files table; writers 2 + lead = 3, sessions lead + 2 builders +
  2 critics = 5, inside Settings. One shared branch, merge commits, no force-push: the owner's 19:58 UTC card.
- Models: plan Fable 5.2, audit Opus 5.5, builders/critics Opus 5.5, reviewer and lead Fable 5.2: as Settings and
  owner rules (2026-12-02 18:02 UTC).
- Every folded row is covered (spec "Self-review" checked row by row against `queue.md`). Owner rules: full words,
  2D/3D suffix only where both exist, config/content folders, mockup first (D1 answered), no needless captions,
  Koota + store in the example, top bar and "Click to try", preview link, tap keys never hold (#170).
- Patterns are named per layer (design, architecture, game) with gameprogrammingpatterns.com chapters.
- The plan commit is authored by McThayDT, carries `Checked:`, and says the planner wrote `queue.md` and
  `owner-rules.md` for the coordinator.

## Findings

### I1. Core's `audio.spec.ts` never runs on WebKit, though the spec promises it

- UNIT: S6-1a's `playwright.config.ts` row; criterion 8, criterion 11, S6-1.4, Edge cases "Safari's engine".
- TAG: Important.
- REQUIREMENT: `build`'s quality bar (Safari's engine as an observable result); criterion 8 and S6-1.4 ("on Chromium
  and WebKit").
- REASON: the `tablet` (WebKit) project's `testMatch` lists only shell journeys and `newcomer.spec.ts`; core's
  `packages/core/tests/features/audio/audio.spec.ts` runs only on `small-phone` (Chromium, no `testMatch`). S6-1a's
  config change adds only `sound`, `touch-forgiving` and `small-screens` to the shell lists.
- EVIDENCE: `playwright.config.ts` at efc7d5d, the `tablet` project's two `testMatch` globs; spec Files table row
  "`playwright.config.ts` | a | `sound`, `touch-forgiving` and `small-screens` join the `tablet` and `computer` lists".
- EXPECTED: the gain-ramp and `playbackRate` reads (criterion 8's core half) and the first-press case (11) run on
  WebKit in CI, or the spec says plainly they do not and why.
- FIX: in the spec only: S6-1a's `playwright.config.ts` row and S6-1.1 add `**/core/tests/features/audio/audio.spec.ts`
  to the `tablet` project's list (and name its run in the PR); or drop "and WebKit" from S6-1.4 and the edge case and
  name `sound.spec.ts` on `tablet` as the only WebKit evidence. Files: the spec.

### I2. Three parallel parts appending to `features.md` will collide, and the spec calls a collision a stop

- UNIT: "Building S6-1 in parallel", the `features.md` bullet; parts S6-1c, S6-1d, S6-1e.
- TAG: Important.
- REQUIREMENT: the spec's own parallel rule ("a merge that is not clean means a part wrote a file it does not own: it
  stops and tells the coordinator"); `staged-path` Splitting (units that touch the same file wait on each other).
- REASON: the three journeys are new, so none has a block yet; "at the end of its own journey's block, in a block of
  its own" in practice means three new blocks added at the same place (the end of the file or of one section), so the
  second part to merge gets a conflict and must stop, though it broke no ownership rule.
- EVIDENCE: `docs/superpowers/features.md` at efc7d5d has eight `##` sections and no block for `sound`,
  `touch-forgiving` or `small-screens`; the last section is "The page around the game".
- EXPECTED: each part's rows go to a place no other part touches, so the merges are clean.
- FIX: in the spec only: name a distinct anchor per part, at least one unchanged line apart (for example S6-1c at the
  end of "Playing through the shell", S6-1d at the end of "Running and drawing a game", S6-1e at the end of "The page
  around the game"), or make `features.md` S6-1c's alone with d and e handing it their rows. Files: the spec.

### I3. Music asked only on a change is lost on a load, so a loaded game plays the wrong track or none

- UNIT: criterion 23 ("one system asks for them when the square changes room"), S6-1.6 (the test game's music by
  episode), Edge cases.
- TAG: Important.
- REQUIREMENT: criterion 23's "crossing back resumes" and the HUD that "names the room whose music plays" must stay
  true after step 5's Load from pause and Continue; `build`'s edge case "the person leaves mid-request" (comes back to
  a saved game).
- REASON: a load restores the whole state, tick and room included (`packages/core/src/features/saves/saves.ts`
  `rebuild` attaches the saved state; Graphify at 86f838c), and nothing of sound is in the state. A system that asks
  only when the room changes, or the test game's `tick === 0` ask, asks nothing after a load: Load in the Garden while
  in the Cave keeps the Cave track under a HUD saying Garden; Continue after a reload plays no music at all.
- EVIDENCE: test game `music()` asks at `state.tick === 0` only; spec criterion 23's wording; no edge case or harness
  case loads a save in another room or episode.
- EXPECTED: after any load or Continue, the track of the loaded room (or episode) plays, faded in, and the HUD agrees.
- FIX: in the spec only: say the music and background asks follow the state each frame (criterion 2 makes a repeated
  ask free, and criterion 12 already budgets 64 asks a frame), for the example's room system and the test game's
  episode music; add a harness case to 23 (save in the Garden, walk to the Cave, load: the Garden track plays) and a
  step to criterion 8's journey (Continue after a reload plays the episode's track). Files: the spec.

### Nits (fixed when the spec is next touched; not blocking)

- N1. "The shell's parts" table leaves out `input`, `access`, `saves`, `flow` and `debug`, so its Budget column does
  not sum to the 8650 the text gives. List them, or say "unchanged parts not shown".
- N2. `gauntlet` asks that the lead's prompt not prescribe the decomposition; the spec fixes five parts. That is the
  owner's parallel choice (19:48 and 19:58 UTC); one line in the Gauntlet section saying so keeps a lead from reading
  it as a conflict.
- N3. Criterion 17's browser test (2d) runs only on `small-phone` (Chromium); name its file and say WebKit is not run,
  or add it to `tablet`.
- N4. The live-state file `docs/superpowers/live/claude-project-thread-hfhym6.md` must be deleted before the plan pull
  request's merge (`CLAUDE.md`, Live state).

## Edge cases (the four in `build`; each settled by a named test or run in the spec)

| Edge case | In the spec | Verdict |
|---|---|---|
| Leaves mid-request | hidden 0.5 s into a fade, shown 3 s later, one track at level 1; a late sound file held back by a route | covered, but a load into another room/episode is missing (I3) |
| Slow or failed network | an aborted second track keeps the old one, one warning; offline after loading, request count 0 | covered |
| Smallest phone | criteria 9, 13, 14, 15, 18, 20 measured upright and sideways; Sound screen at biggest Spanish text | covered |
| Safari's engine | `sound.spec.ts`, `touch-forgiving`, `small-screens` on `tablet`; core `audio.spec.ts` claimed | `audio.spec.ts` not on WebKit (I1) |

## Open owner choices (noted, not failed)

- D2 room in the shell: card posted 02:15 UTC; S6-1a waits on it, as the Units table says.
- D3 Gauntlet bar: to be asked after D2; the Gauntlet waits on it.

## Verdict

efc7d5d FAIL: 3 important (I1, I2, I3). All three are spec-only edits; this auditor rechecks only that change.
