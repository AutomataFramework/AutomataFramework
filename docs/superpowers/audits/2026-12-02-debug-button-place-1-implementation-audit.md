# Implementation audit 1: debug window journey, Hold still race (Framework #108)

- Current task: independent review of #108 at bd35329 (lane 1, review asked for anyway).
- Last commit: bd35329 (the commit examined; this file is the only thing added on top).
- Next step: the builder merges on PASS and green; the same reviewer rechecks any fix.
- Open decisions: none.

**bd35329 PASS** (0 important, 2 nits). Reviewer: Fable 5.2, medium. Written 2026-12-02T15:31:28Z.

Read from `main` (51442cc): `REVIEW.md`. Read at bd35329: the diff of 2 files (27 added, 1 removed), criterion 11 in
`page.spec.ts` whole, `tests/lib/fixture.ts`, `src/features/debug/debug.ts`, the debug and loop parts of
`src/features/start/start.ts`, and the two debug journeys in `things.spec.ts`.

## What was checked

| Check | Result | Evidence |
| --- | --- | --- |
| The cause is real | PASS | Own probe (a throwaway spec, not committed), `[computer]`, 3 runs, watching every frame from `send('new-game')` inside the page. Menu: 13 lines, "Hold still" at y 265.5. Play: 20 lines, y 384.5. The 7 new lines are `time update` with its 4 sets and `time late` with its 1 set; 7 lines of 17 px are the 119 px. In every run the screen read `play` for 1 or 2 frames while the button's noted place was still 265.5 (tick 0). A read in that gap is the old test's miss. |
| The symptom fits the cause | PASS | A click on a text line presses nothing, so the game runs on: 5 frames to tick 6, 10 more to 16, the "Expected: 6, Received: 16" of both red runs. |
| The new first wait closes the gap | PASS | `debug.ts` sets `lines` and then notes each button's place inside one `frame()` call, so once a page read sees a `time late` line, the place it reads next is from a frame that drew that line. The update and late lines arrive in the same frame (count went 13 to 20 in one step, 3 of 3), and `start`, `things` and `draw` are already on the menu. In the probe the place never moved again in the 88 or more frames after `time late` first showed. |
| The new second wait is honest | PASS | `buttons` gets a "Go on" entry only in a frame drawn after `frozen` turned true, and `freeze(true)` is called in the frame that turns it. So "Go on" present means the press was taken, not that time passed. A missed click now fails as a timeout on that line instead of a wrong tick count. |
| It does not hide a product bug | PASS | With Hold still broken on purpose (`freeze` made a no-op in `start.ts`, restored after), the fixed journey fails at line 569: "Expected: 9, Received: 19". The button still reads "Go on" in that case, so the tick check, unchanged, is what catches it. The click is still a real mouse click at the place the window reports; nothing is forced and no product file is touched. |
| Nothing was loosened | PASS | Same assertions on the ticks (`toBe(held)`, `toBe(held + 1)`). One frame count became a wait on a condition; no skip, no sleep, no retry, no longer timeout. |
| The fixed journey passes | PASS | `page.spec.ts:517 --project computer --repeat-each 30`: 30 passed (Node 22.23.5 here; CI uses 24). |
| Lint | PASS | `pnpm lint`: clean, 391 files formatted. |
| Reaches | PASS | Graphify (index 44dce83): `not indexed: packages/shell/tests/journeys/page.spec.ts`, as the body says. By hand: the diff changes one test body and adds one doc; no exported symbol changes. |
| Flaky record | PASS | Names the test, both red runs and their commits, the passing run, both results, the local rate, the proof and a `Cause:` line. No `Closed:` line yet, which is right until `main` is green. |
| The changed test is named in the body | PASS | The body names criterion 11, the two waits and that what it checks is unchanged. |
| Identity | PASS | bd35329 is authored by McThayDT, has a `Checked:` line and no co-author or session trailer. The body's last line of its own text is "Requested by **McThayDT**"; the proxy's added footer is accepted and not counted. |
| CI at bd35329 | PASS | `gate`, `browser-all`, browser 1 to 6, lint, typecheck, test, build, budgets, rules, private-names, commit-authors, plan and preview all succeeded when this was written (two duplicate runs show cancelled). |

Not run here: `pnpm typecheck` and `pnpm test` (both green in CI at bd35329), the 60-run repeat the builder reports
(30 here), and the "menu-time place fails 3 of 3" proof (the probe above shows the same gap a different way).

## Findings

UNIT: `packages/shell/tests/journeys/things.spec.ts`, line 133. TAG: Nit. REQUIREMENT: none broken. REASON: it reads
"Hold still" right after the screen turns to menu, the same shape as the old read. EVIDENCE: lines 132 to 135.
EXPECTED: safe today: no line is added between splash and menu (13 lines on both), and it waits for "Go on", so a miss
would time out and never pass wrongly. The record already says so. FIX: when next touched, wait for the `screen menu`
line before the read, as `page.spec.ts` line 552 does. Files: `things.spec.ts`.

UNIT: `packages/shell/tests/journeys/page.spec.ts`, line 572. TAG: Nit. REQUIREMENT: none broken. REASON: "Step one
tick" is still followed by a count of 5 frames. EVIDENCE: line 572. EXPECTED: safe: the game is held, so no line is
added and the place cannot move; a count that is too short could only fail, never pass wrongly. FIX: when next
touched, wait for `tick === held + 1`, then count frames and check it stays there. Files: `page.spec.ts`.

A note, not a finding: the debug window's buttons sit under a list of lines that grows, so they jump 119 px when play
begins. A person clicks what they see, so nothing is broken; putting the buttons above the lines would stop the jump
and this kind of test race for good. It is an idea for the debug window, for the owner or the queue.

## Verdict

bd35329 PASS. The cause is proven, the fix waits on the right condition, and the journey still fails when Hold still
is broken.
