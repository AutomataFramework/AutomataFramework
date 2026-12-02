# Implementation audit 2 of #90, full stack integration part 1 (FI-1a): ca2b45b FAIL, 1 important

- Current task: recheck of the fixes on draft #90 (lane 2) at ca2b45b, the fix diff b6374b0..ca2b45b only.
- Last commit: ca2b45b (the pull request's head; this file is the only thing this session commits).
- Next step: the builder fixes I5 and messages this reviewer, who reads only that fix.
- Open decisions: none.

Reviewer: Fable 5.2, medium, the same session as audit 1. Written 2026-12-02 05:56 UTC. Only the fix commit was read
(ca2b45b, one commit, 15 files, authored McThayDT). The preview was walked again at ca2b45b.

## What ran

| Check | Commit | Result |
|---|---|---|
| `pnpm test` | ca2b45b | 493 pass, 0 fail |
| Probe script (core and tools, bun) | ca2b45b | `check_game` twice in one process: error, then `All good.` |
| Preview, keys only, plain and `?things` | ca2b45b | square at 40, 170 at tick 5 or 6 in all four runs |
| Preview, `?things&debug`, computer and tablet | ca2b45b | looked at 0.5 and 3.5 seconds; every time line read |
| CI | ca2b45b | failed: `browser 2 of 6`, `access.spec.ts:170` on small-phone (I5). Every other check green. Read 05:57 UTC |
| `pnpm lint`, `pnpm typecheck`, browser tests | ca2b45b | not run here; CI's run is the evidence |

## The fixes

| Finding | Verdict | Evidence |
|---|---|---|
| I1 `check_game` over MCP after a fix | fixed | `check/systems.ts` reads the file at a fresh address each call. Probe: loop refused, file fixed, second call in the same process says `All good. The game is ready to play.` New test "in one long-lived process ... a fixed loop is no longer refused" passes. Probed under Bun only; the Node branch (`pathToFileURL` with a query) was read, not run. |
| I2 debug window cut off a set's time | fixed | `timeLines` in `debug.ts`: one line per group in running order, one short line per set. On the preview at computer size all ten time lines sit inside the window with room to spare: `time update`, `move`, `catch stars`, `clock` each on its own line. Same on tablet. |
| I3 no rows in the feature map | fixed | Five rows added: C2, the arrow-key journey, C4, C6 with C16, and `draw.spec.ts`. Each names a test that exists by that title. |
| I4 one-letter names | fixed | `systems.ts:123` is `(entry) => entry.name`. A search of the files this pull request adds finds no one-letter value name left; `x` and `y` remain as the fields of a position, which is their name. |
| P1 a menu key moves the player | fixed, but it broke a journey (I5) | The reader gains `forget()`; the session calls it on the first tick of play and on each resume. Preview, keys only: 40, 170 where audit 1 saw 40, 173, in the plain game and the twin. Unit test in `mouse.test.ts` and a journey in `things.spec.ts`. A key still held when play starts stays held, as the comment says. |
| N1 wrong cause and loose check | fixed | The C2 start check is exact again (`{ x: 40, y: 170 }`) and the comment is gone. |
| N4 `systemProblems` when a group is not a list | partly | It no longer throws (probe: `All good.`). It does not yet tell the maker the group is wrong, and still says line 1. Stays a nit. |

## Reaches of the fix

The fix grew by P1: `readInputs` (core) and `createSession` (shell) changed. Graphify (index 44dce83): `readInputs` is
called by 2d `readControls` and shell `createSession`; `createSession` by shell `begin`. The new method is additive, so
`readControls` is untouched. On the first read of the body these were missing from `## Reaches`, and the changed tests
were not named; the builder was asked and added them without a commit. Read again at 05:56 UTC: the body names the
`forget()` change with both callers, the changed tests with why, and "Checked at ca2b45b"; its last written line is
"Requested by **McThayDT**".

## Still open, none blocking

- N2, N3, N5, N6 from audit 1 stand as written. N5 and N6 (the debug window starts open, drags only inside its own
  square, and is wider than a small phone) are queued follow-up N13.
- N4 as above.
- N7 (new). `forget()` also drops a touch or click that began and ended before play resumes; that is the intent, and
  what is still held is kept. No test holds a touch across a resume. Add one when the reader is next touched.
- P2, P3, P4 from audit 1 are unchanged and should stay queued. P1 can leave the queue once I5 is fixed.

## Important

### I5. A key pressed just as play starts is thrown away

- UNIT: `packages/shell/src/features/play/session.ts` (`start`, the `forget()` call)
- TAG: Important
- REQUIREMENT: CI green (`release`); the feature map journey "criterion 5: Jump remapped to J still works after a
  reload, and set to tap a single press holds it"; Settings, "Retries: none".
- REASON: the session forgets on the first tick of play, not at the moment play starts. A key pressed after the play
  screen is up but before that first tick is a game's press, and it is dropped with the menu's.
- EVIDENCE: CI at ca2b45b, `browser 2 of 6`, small-phone, `access.spec.ts:220`: `Expected: >= 15, Received: 0`. The
  test starts play and presses J at once (line 217); with tap-to-hold on, the one press never reaches the game. The
  builder's own run passed, so it turns on which comes first, the press or the tick. It did not fail before the fix.
- EXPECTED: what was pressed before play starts is the menu's; what is pressed once the play screen is up reaches the
  game, however soon. The journey passes every time.
- FIX: call `forget()` at the moment the screen becomes play (new game, continue, resume), not on the first tick, and
  add a unit test that presses between the start of play and the first tick. Files: `session.ts`, the place the shell
  enters play, and their tests. Do not change `access.spec.ts`.
