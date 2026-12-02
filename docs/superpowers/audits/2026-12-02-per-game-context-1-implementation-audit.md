Current task: lane 2 review of Framework #78 (queue item Pre-2, core patterns audit finding R1), one cycle.
Last commit: examined ab4e565 (PR head); this file is committed on claude/project-thread-wz7t79.
Next step: none; the verdict is posted on #78. The same reviewer rechecks any fix.
Open decisions: none.

# Implementation audit 1: give each game its own context (#78)

**Commit examined:** `ab4e565` (PR head, `claude/project-thread-ns7b2j`). **Reviewer:** Fable 5.2, medium.
**Read from `main` (7fdd8e9):** `REVIEW.md`, `docs/superpowers/features.md`. **Verdict: PASS, 0 Important, 1 Nit.**

## What ran (at ab4e565)

| Check | Result |
| --- | --- |
| `pnpm lint` | pass (352 files formatted) |
| `pnpm typecheck` | pass, svelte-check 0 errors |
| `pnpm test` (`bun test --isolate`) | 449 pass, 0 fail |
| New test fails by itself: `apart.test.ts` against `main`'s `packages/core/src` | 0 pass, 3 fail (each for the right reason), then source restored |
| Playwright, small phone and computer: `cues`, `page`, `presets`, `episodes`, `shell`, `inputs` journeys, `packages/2d`, `packages/core` | 95 pass, 12 skipped by their own profile rules, 1 not run here: `2d/.../webgpu.spec.ts` launches its own browser and this container lacks the pinned headless shell (environment, not the change) |
| CI at ab4e565 (check runs read from GitHub) | every run green: lint, typecheck, test, browser 1 to 6 of 6, browser-all, build, budgets, rules, preview |

## Live preview, played like a person

`https://pr-78-automata-framework-preview.ruken-beta.workers.dev` (built from ab4e565), at computer (1280 by 800) and
small phone (375 by 667, touch). Real clicks: Go on, through the splash and menu to play; then the mouse held on each
star in turn. Sound starts counted by wrapping `AudioBufferSourceNode.start`; buzzes by stubbing `navigator.vibrate`.

| Look | Computer | Small phone |
| --- | --- | --- |
| Play starts | Stars 0, Time 6, 1 sound started (the looping music the game asks for on tick 0) | same |
| After the first star, about 1.7 s later | Stars 1, Time 4, 2 sounds (music + point) | same |
| After the last star | "You did it!", 4 sounds (music + 3 points), one buzz of 80 ms | same |

The Time chip read 6 then 4, a few seconds apart, and the picture changed between looks (square moved, star gone). Every
sound, the buzz and the win came through the shell's drains taking from the game's own context. Cues shown as words,
played and said are covered by `cues.spec.ts`, which passed on both profiles; the shell's own pop-ups (the
no-graphics-card note) still show.

## Order of review

1. **Criteria.** 1 to 3: `apart.test.ts` proves each, and fails on `main`. 4: `playSound`, `cue`, `buzz`, `popup`,
   `content` signatures unchanged; drains gain an optional context; `loadGame(read, into = context())` reads `into`
   before its first `await`, so the default is taken at call time as promised. 5: journeys above pass. 6: pass. Met.
2. **Reaches.** Graphify (index 44dce83) callers of `loadGame`: `2d run.ts start`, `shell page.ts loadFiles`, `tools
   check` and `play`, and three tests: all listed. Text search at ab4e565 for `takeSounds|takeCues|takeBuzzes|
   takePopups|playQueued|connectSound|createAccess|loadFiles|partOf|content(`: every caller is `sound.ts`, `access.ts`,
   `page.ts`, `start.ts`, `run.ts`, the 2D parts or the tests named. `tools play` loads into the default context and runs
   `newState`/`step` in that same context (`reset()` does not clear `parts`), so `content()` still works there. Every
   game hook that calls these runs inside `provide(own)`: `newState` and `step` (`session.ts:86,185`), `draw`
   (`stage.ts:55`), and the 2D runner (`run.ts:95,110,115`). Complete.
3. **Feature map.** Journeys touched (cues, music and effects, buzz, episodes, content files, two games on one page)
   keep their tests, and those tests passed.
4. **Standing rules.** No screen changes; no private name; MIT packages only touched; line budgets checked by CI
   `budgets` (green).
5. **Patterns.** Service Locator (the context) with `provide` as scoped injection, the shell's composition root
   (`start.ts`) handing the context to its drains (dependency injection), and one bounded Event Queue type per game
   (gameprogrammingpatterns.com, Event Queue and Service Locator). They fit: the queue is the decoupling the chapter
   describes, the cap is its "bounded" variant, and the per-game scope is what the Service Locator chapter's "scope"
   section asks for. `partOf` removes four hand-written get-or-create casts. No layering broken:
   `architecture.test.ts` moves `context` to the bottom, and `context.ts` imports no feature.

## Findings

**N1. Nit.** UNIT: `packages/shell/src/features/play/session.ts:150` (and games' handlers on shell `events`).
REQUIREMENT: criterion 4's spirit, public game API behaves as before. REASON: game code that runs outside
`provide(own)` now reaches the page's default context: `Game.carry` is called bare, and a handler on `events.on(...)`
runs bare. Before #78, `content()` there read the loaded files and `playSound`/`cue`/`buzz`/`popup` were played; now
`content()` throws "No content file … is loaded" and the others go to a list nobody drains. No game in the repos does
this today (the test game's `carry` reads only `state`). EVIDENCE: `carried = game.carry ? structuredClone(game.carry(
current)) : undefined` with no `provide` around it. EXPECTED: a game's own hooks see their own context wherever the
shell calls them. FIX: wrap the `carry` call in `provide(own, …)` in `session.ts`, and say in the `playSound`/`cue`
docs that they belong in `update` (event handlers should set state, not call them). Touches `session.ts` and the two
doc comments only.

No Important findings. No Pre-existing findings.
