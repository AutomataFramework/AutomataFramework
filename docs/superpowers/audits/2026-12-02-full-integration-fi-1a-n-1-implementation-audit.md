# Implementation audit 1 of #92, the FI-1a review leftovers (FI-1a-n): 936bf7b FAIL, 1 important

- Current task: review of draft #92 (lane 2) at 936bf7b, against its seven acceptance criteria and the owner rules.
- Last commit: 936bf7b (the pull request's head; this file is the only thing this session commits).
- Next step: the builder fixes I1 and messages this reviewer, who reads only the fix diff.
- Open decisions: none.

Reviewer: Fable 5.2, medium, a fresh session. Written 2026-12-02 08:52 UTC. `REVIEW.md`, the feature map and the three
FI-1a audits were read from `main` fff4688. The head is 936bf7b: c54604a (the work) plus one commit that only removes
the builder's live-state file. Both commits are authored McThayDT. Scope: N2, N3, N4, N7, N8, P2, P3, P4.

## What ran

| Check | Commit | Result |
|---|---|---|
| `pnpm lint` | 936bf7b | pass (379 files formatted) |
| `pnpm typecheck` | 936bf7b | pass (278 files, svelte-check 0 errors) |
| `pnpm test` | 936bf7b | 524 pass, 0 fail |
| CI | 936bf7b | every check green, read from GitHub: gate, browser-all, browser 1 to 6, test, typecheck, lint, build, budgets, rules, plan, preview, commit-authors, private-names |
| Browser tests here | none | not run in this container; CI's run at 936bf7b is the evidence |
| Probe script (core and tools, bun) | 936bf7b | results under I1, the nits and the pre-existing |
| Preview walk, 5 runs, real clicks, taps and keys | 936bf7b | results under "The preview" |

## Criteria

| Criterion | Verdict | Evidence |
|---|---|---|
| 1 (N2) a set waiting on itself, a ring of three | pass | both tests pass. Probe: `before: 'spin'` on itself reads the same; a ring of four with a tail names the four, not the tail; two sets read as before |
| 2 (N3) a save has no `store`, in type or keys | pass | `store.test.ts`; `pnpm typecheck` passes with the `@ts-expect-error` |
| 3 (N4) `check` names the line of a set, and of a group that is not a list | gap | sets: pass (probe: a set made with a type argument, one made as a constant above the game, each at its own line). A group: wrong line for `update` and `draw` (I1) |
| 4 (P2) `play_game` plays a changed `src/game.ts` | pass | `plays.test.ts`; see P6 for the files it imports |
| 5 (N7) a touch held across a resume | pass | `mouse.test.ts`; `forget()` clears only what came and went (`read.ts:162`), so the test fails if it ever drops what is held |
| 6 (P4) the square stops at 624, 344 | pass | both journeys green in CI; seen on the preview |
| 7 (P3) no one-letter names in the named files | pass | a search of `look.spec.ts`, `check.ts`, `page.ts`, `tools.ts`, `play.ts` and the new files finds none; the `look.spec.ts` diff was read word by word and is renames only |

Owner rules. Entities in Koota, the rest in Nano Stores: holds (the twin keeps its edge inside the `move` system over
`position`; nothing new on the store). Full words: holds in the files named (see N9). Patterns named: holds, in the
body (Facade, Update Method, Component, a topological sort).

## Reaches

Graphify (index 44dce83) and a search of the tree at 936bf7b. `loadCode`: `content.run`, `play.run`, `record.run`,
`replay.run`, all in the body. `serialize` (the `Serialized` type): 2d `run`, `hashState`, shell `createApi`, tools
`play.run`; type only, and the typecheck passes. `orderProblems`: `ordered` and tools `systemProblems`.
`systemProblems`: `check.run`. `describe` and `gate`: `link.ts`. No caller with changed behaviour is left out. See N10.

The feature map: three rows added, each naming a test that exists by that title; the map's own test passes.

## Important

### I1. A group that is not a list gets the wrong line when it is `update` or `draw`

- UNIT: `packages/tools/src/features/check/systems.ts` (`systemProblems`, the `lineWhere` call for a group)
- TAG: Important
- REQUIREMENT: criterion 3 and N4, "names a group that is not a list with its line".
- REASON: the line is the first one in the file with `<group>:` on it. Every game also has its own `update:` and most
  have `draw:`, above `systems`, so for those two groups the line named is the game's own function, not the group.
  The new test uses `late`, which no game has a key for, so it never meets this.
- EVIDENCE: probe at 936bf7b. A game with `update: (state) => state,` on line 5 and
  `systems: { update: set('move', []) }` with the group on line 8: `automata check` says
  `src/game.ts, line 5: The "update" group is not a list of sets.` The same for `draw`: line 6, not line 8.
- EXPECTED: line 8 in both: the line of the group inside `systems`.
- FIX: look for the group's line only from the line where `systems` is written. Add a test with a game that has its
  own `update:` above a group `update` that is not a list. While there, do not build the pattern from the group's
  name unescaped. Files: `check/systems.ts` and `tools/tests/features/check/systems.test.ts` only.

## Nits

- N9. `shell/tests/fixtures/test-game/src/game.ts:30` still has `(_, n)`, and this pull request touches the file.
  FI-3 rebuilds this game; rename it then.
- N10. The body's `## Reaches` does not list `page.ts` (`readText`, `readBlob`, `say`, `loadFiles`; caller: shell
  `begin` in `start.ts`) or `readRuns` (callers `play.run`, `record.run`). Both are renames inside the function with
  nothing changed for a caller, so this does not block; add the two lines to the body with the fix.
- N11. `importFresh` was run under Bun only. The Node branch (a `file:` address with a query) was read, not run:
  this container has Node 22 and the repo wants 24.

## Pre-existing

- P5. For "Two sets in the "update" group are called "move"" and for a set that names one that is not there,
  `automata check` gives the fix `Change the "before" or "after" of those sets`. For two sets with one name that is
  the wrong advice. The same sentence is on `main`.
- P6. `automata play` and `automata check` over MCP read `src/game.ts` fresh, but not the files it imports. Probe:
  `src/game.ts` takes its start from `./start.ts`; `play_game` says x 20; `start.ts` changed to 33; `play_game` in
  the same process still says x 20. On `main` neither file was read fresh by `play`, so this is the rest of P2, not
  new. Queue it with a test that changes an imported file.

## The preview

Five runs at 936bf7b on the live preview, real clicks, taps and keys from the first screen, each looked at 0.5 and
3.5 seconds into holding right, every number read at both.

| Run | 0.5 s | 3.5 s | After | Seen |
|---|---|---|---|---|
| computer, plain, keys | tick 104, x 133, y 170 | tick 286, x 624, y 170 | down held: 624, 344 | stops at the edge and the corner |
| computer, `?things`, keys | tick 104, x 133, y 170 | tick 286, x 624, y 170 | down held: 624, 344 | the same as its twin |
| small phone, plain, finger at the right | tick 105, x 130 | tick 287, x 611 | let go: stays at 611 | stops under the finger, inside the picture |
| small phone, `?things`, finger | tick 105, x 130 | tick 287, x 611 | let go: stays at 611 | the same as its twin |
| tablet, `?things`, finger | tick 105, x 130 | tick 288, x 614 | let go: stays at 614 | inside the picture |

In the pictures the square sits whole against the right edge at 3.5 seconds, where audit 1 of #90 saw it at 685 of
640. No page error or console error was heard in any run. The builder's twelve shots in project files
`audits/fi-1a-n-screens/` agree with these numbers. The tablet here is Chromium at 810 by 1080 with touch; WebKit on
a tablet is assumed to pass, not tested.
