# Implementation audit 2 of #92, the FI-1a review leftovers (FI-1a-n): 5c0c02a PASS

- Current task: recheck of the fix for I1 on draft #92 (lane 2) at 5c0c02a, the diff a7a53bf..5c0c02a only.
- Last commit: 5c0c02a (the pull request's head; this file is the only thing this session commits).
- Next step: the builder merges this audit commit in and queues the merge once CI is green.
- Open decisions: none.

Reviewer: Fable 5.2, medium, the same session as audit 1. Written 2026-12-02 08:55 UTC. Only the fix commit was read
(5c0c02a, one commit, authored McThayDT, 2 files: `tools/src/features/check/systems.ts` and its test).

## What ran

| Check | Commit | Result |
|---|---|---|
| `pnpm test` | 5c0c02a | 525 pass, 0 fail |
| Probe script (tools, bun), the two probes that failed in audit 1 | 5c0c02a | `update` not a list: line 8 (was 5). `draw` not a list: line 8 (was 6). `automata check` says `src/game.ts, line 8` |
| CI | 5c0c02a | still running when read at 08:55 UTC: build, lint, budgets, plan, preview, commit-authors and private-names green; test, typecheck, rules and browser 1 to 6 in progress. One early run each of commit-authors and private-names shows as cancelled; the later runs of both passed. The merge waits for green |
| `pnpm lint`, `pnpm typecheck`, browser tests | 5c0c02a | not run here; CI's run is the evidence |

## The fix

| Finding | Verdict | Evidence |
|---|---|---|
| I1 wrong line for a non-list `update` or `draw` group | fixed | `lineOfGroup` looks for the group only from the `systems` line on, and falls back to that line. The group's name is escaped before the pattern is built. The new test has the game's own `update` and `draw` on lines 5 and 6 and the groups on 8 and 9, and expects 8 and 9. The audit 1 probes now give line 8 for both. |
| N10 `## Reaches` missing `page.ts` and `readRuns` | fixed | the body, read at 08:55 UTC, lists both with their callers and the fix. Its last line is "Requested by **McThayDT**". |

The fix touches only the two files the finding allowed. Nothing a player sees changed, so the preview was not walked
again; audit 1's walk at 936bf7b stands.

## Still open, none blocking

- N9 (`(_, n)` in the test game) waits for FI-3. N11 stands: the Node branch of `importFresh` was read, not run.
- P5 and P6 from audit 1 should be queued: the fix sentence for two sets with one name, and `play` and `check` over
  MCP keeping the files that `src/game.ts` imports.
