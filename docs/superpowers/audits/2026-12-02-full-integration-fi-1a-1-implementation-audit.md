# Implementation audit 1 of #90, full stack integration part 1 (FI-1a): 93898e3 FAIL, 4 important

- Current task: review of draft #90 (lane 2) at 93898e3, against the spec's C1 to C6 and C14 to C16 and the owner rules.
- Last commit: 93898e3 (the pull request's head; this file is the only thing this session commits).
- Next step: the builder fixes I1 to I4 and messages this reviewer, who reads only the fix diff.
- Open decisions: none.

Reviewer: Fable 5.2, medium, a fresh session. Written 2026-12-02 05:37 UTC. `REVIEW.md`, the feature map and the spec
were read from `main` a6a2d9d. The first read was at 0ce3c6e; the head moved to 93898e3 during the review, a change to
`things.spec.ts` only (4 lines), which was read as well. The preview was walked at 0ce3c6e; nothing a player sees
differs at 93898e3.

## What ran

| Check | Commit | Result |
|---|---|---|
| `pnpm lint` | 0ce3c6e | pass (370 files formatted) |
| `pnpm typecheck` | 0ce3c6e | pass (268 files, svelte-check 0 errors) |
| `pnpm test` | 0ce3c6e | 491 pass, 0 fail |
| CI | 0ce3c6e | failed: `browser 6 of 6`, the C2 journey on computer, square at y 173 not 170 |
| CI | 93898e3 | every check green, read from GitHub at 05:37 UTC (gate, browser 1 to 6, lint, typecheck, test, build) |
| Browser tests here | none | not run in this container; CI's run at 93898e3 is the evidence |
| Probe script (core and tools, bun) | 0ce3c6e | results under I1 and the nits |
| Preview walk, 7 runs, real clicks, taps and keys | 0ce3c6e | results under "The preview" |

Screens page (for viewing, not keeping): https://claude.ai/artifact/E5kMhFKswMsChK7PwaDP3w

## Criteria

| Criterion | Verdict | Evidence |
|---|---|---|
| C1 old game, same save and hash as `main` | pass | `main-fixture.test.ts`; fixture recorded in 19e7279 before any code moved |
| C2 entity state round-trips in a browser | pass | `things.spec.ts` C2, green on small-phone and computer at 93898e3 (see P1, N1) |
| C3 store state round-trips, `setKey` after `const me` | pass | `store.test.ts`, both C3 tests |
| C4 HUD the frame a value changes, not set for nothing | pass | `things.spec.ts` C4; on the preview Time read 6 then 3, Stars 0 then 1 |
| C5 draw system matches the hand-drawn twin | pass | `draw.spec.ts`, 0 pixels differ, computer |
| C6 `?debug` shows the entity count | pass | journey reads `entities 4`, then 3; seen on the preview |
| C14 fixed order, loop refused naming both sets | pass in tests | core and tools tests; but see I1 |
| C15 `start` once, never on a load; `when` | pass | `systems.test.ts`, four C15 tests |
| C16 `?debug` shows each group's and set's time | gap | the lines exist; the picture cuts one off (I2) |

Owner rules. Entities in Koota, the rest in Nano Stores: holds (`things-game.ts`, `store.ts`; no entity state in
the store, none of the game's state on the world). Systems grouped the Bevy way: holds (`start`, `input`, `update`,
`late`, `draw`; `set` with `before`, `after`, `when`). Patterns named: holds, in the body and in the code comments
(State, Observer, Facade, Memento, Component, Update Method, Command, Strategy, Type Object). Full words: type
parameters hold and the lint rule refuses new ones; other names in the new code do not (I4).

## Reaches

Graphify (index 44dce83) was asked for the callers of `newState`, `step` and `serialize`. Every caller is in the
body's `## Reaches`: `recordPlay`, `replayPlay`, 2d `start`, shell `createSession`, tools `play`, and the tests named.
`game.draw` is called in one place only, the new `drawFrame`. No caller is left out.

## Important

### I1. `check_game` over MCP keeps refusing a game after its loop is fixed

- UNIT: `packages/tools/src/features/check/systems.ts`
- TAG: Important
- REQUIREMENT: C14 and I8, "`automata check` refuses a `before`/`after` loop"; it must stop refusing once there is none.
- REASON: the game's code is read with `import()`, which the process keeps, so a long-lived `automata mcp` never sees
  the changed file. An agent that fixes the loop is told the same loop is still there until the server restarts.
- EVIDENCE: probe at 0ce3c6e. `mcp(dir, 'check_game')` with a loop: error, as it should. `src/game.ts` rewritten with
  a good order, `mcp(dir, 'check_game')` again in the same process: still `error: true` with the same sentence,
  `The sets "move" and "catch" ... each wait for the other`.
- EXPECTED: the second call says `All good.`
- FIX: read the file fresh each time (for example add the file's changed time to the import address), and add a test
  that checks, fixes the file, and checks again in one process. Files: `check/systems.ts` and its test. `play` reads
  the game the same way and has the same fault from before this change (P2).

### I2. The debug window cuts off the time of the third set

- UNIT: `packages/shell/src/features/debug/debug.ts` (`debugLines`)
- TAG: Important
- REQUIREMENT: C16, "`?debug` shows each group's time and each set's time".
- REASON: a group and all its sets share one line, which is wider than the window. A person cannot read the last
  set's time. The journey reads the lines from `__automata.debug.lines()`, so it never sees the cut.
- EVIDENCE: `computer-things-debug-2-play-0.5s.png` on the screens page: the line ends `catch stars 0.00, cloc` at the
  window's edge, with three short set names. The same on tablet. The groups also show in the order they first ran
  (`start`, `draw`, `update`, `late`), not the order they run in.
- EXPECTED: every set's time can be read in the window as it opens, at the computer size, with the groups in running
  order (`start`, `input`, `update`, `late`, `draw`).
- FIX: one line for each group and one short line under it for each set, sorted by group order. Files: `debug.ts`,
  `debug.test.ts`, and the three line patterns in `things.spec.ts`.

### I3. The new journeys have no row in the feature map

- UNIT: `docs/superpowers/features.md`
- TAG: Important
- REQUIREMENT: the feature map, "A new journey gets a row in the pull request that adds it"; `REVIEW.md` order 3.
- REASON: the pull request adds four browser journeys and no row.
- EVIDENCE: `git diff origin/main...93898e3 -- docs/superpowers/features.md` is empty. New tests: `things.spec.ts`
  C2, C4, and C6 with C16; `2d/tests/features/draw/draw.spec.ts`.
- EXPECTED: one row each: an ECS game plays, saves and loads through the shell; the HUD follows the store; `?debug`
  shows things and system times; things drawn by the draw system match a hand-drawn twin.
- FIX: add the four rows. Files: `docs/superpowers/features.md`.

### I4. New code uses one-letter names

- UNIT: files this pull request adds
- TAG: Important
- REQUIREMENT: owner rule 2026-12-02 04:55 UTC (`owner-rules.md` line 53): "type parameters (and names generally) are
  full words, not one letter".
- REASON: the type parameters were renamed, but the new code written after the rule names values with one letter.
- EVIDENCE: `core/src/features/game/systems.ts:123` `(s) => s.name`. `systems.test.ts`: `s`, `k`, `v`, `n`, `p`.
  `store.test.ts` and `main-fixture.test.ts`: `k`, `v`, `n`. `plain-game.ts`: `n`. `things.spec.ts`: `e`, `n`, `f`,
  `m`. `draw.spec.ts`: `g`, `c`. `tools/tests/features/check/systems.test.ts`: `{ n: number }`.
- EXPECTED: full words (`state`, `key`, `value`, `count`, `tick`), as `things-game.ts` already does.
- FIX: rename in those files only. Older files keep theirs until they are next touched (P3).

## Nits

- N6. The debug canvas grew from 340 by 330 to 420 by 420. On the small phone (360 by 640) it is now wider than the
  screen: measured at 0, 0, 420 by 420. In run `small-phone-things-debug` a finger held on the game left the square
  at 40, 170 at both looks, the pause button could not be tapped, and the level ran out to `lose`; without `?debug`
  the same taps moved the square and paused. On the tablet it now reaches the left of the Time chip. The old size
  already covered most of a small phone, so this is follow-up N13 made a little worse, not new; N13 fixes it.

- N1. `things.spec.ts` at 93898e3: the comment says a slow machine played a tick. That is not the cause (P1): nothing
  should move the square with no input. The check now lets the square be 3 pixels a tick from its start, which hides
  P1. Put the exact check back when P1 is fixed.
- N2. `orderProblems`: a set that waits on itself reads `The sets "a" and "a" ... each wait for the other`, and a ring
  of three names only the first two as waiting on each other (probe at 0ce3c6e).
- N3. `Serialized<GameState>` omits `world` but not `store`, so the type says a save has a `store`.
- N4. `systemProblems` throws `sets.map is not a function` when a group is not a list, and always says line 1.
- N5. The debug window starts open, covers the Stars chip, and drags only inside its own square
  (`computer-things-debug-4-debug-after-drag.png`). That is follow-up N13 in the queue, waiting; not this step's brief.

## Pre-existing

- P1. An arrow key tapped on the menu moves the player on the first tick of play. Probe on the preview, keys only:
  one ArrowDown to reach New game, then Enter, with or without a one second wait: the square is at 40, 173 at tick 5,
  in the plain game and the ECS twin alike. It is what failed CI at 0ce3c6e. Queue it with a regression test.
- P2. `automata play` over MCP reads `src/game.ts` with the same kept `import()` as I1.
- P3. One-letter value names in files from before the rule (`look.spec.ts`, `check.ts`, `page.ts`, `tools.ts`).
- P4. Holding right walks the square off the right edge in both test games (x 685 of 640 at 3.5 seconds).

## The preview

Seven runs at 0ce3c6e, each looked at 0.5 and 3.5 seconds into play, every number read at both.

| Run | 0.5 s | 3.5 s | Seen |
|---|---|---|---|
| computer, plain | tick 39, Time 6, x 145 | tick 220, Time 3, x 688 | plays; pause works |
| computer, `?things` | tick 35, Time 6, x 142 | tick 216, Time 3, x 685 | plays; 4 entities; pause works |
| computer, `?things&debug` | tick 50, Time 6, x 139 | tick 230, Time 3, x 679 | counts and times shown; I2, N5 |
| tablet, `?things` | Stars 0, Time 6 | Stars 1, Time 3, 3 entities | a star caught by touch |
| tablet, `?things&debug` | Stars 0, entities 4 | Stars 1, entities 3 | count follows the catch; N6 |
| small phone, `?things` | Stars 0, Time 6 | Stars 1, Time 3 | a star caught by touch |
| small phone, `?things&debug` | square at 40, 170 | square at 40, 170 | touch blocked; N6 |

No page error or console error was heard in any run. The tablet here is Chromium at 810 by 1080 with touch; WebKit
on a tablet is assumed to pass, not tested.
