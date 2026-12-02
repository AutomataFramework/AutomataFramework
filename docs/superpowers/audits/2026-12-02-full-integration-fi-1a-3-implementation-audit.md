# Implementation audit 3 of #90, full stack integration part 1 (FI-1a): 11a25ab PASS

- Current task: recheck of the fix for I5 on draft #90 (lane 2) at 11a25ab, the diff 2ed4030..11a25ab only.
- Last commit: 11a25ab (the pull request's head; this file is the only thing this session commits).
- Next step: the builder merges this audit commit in and queues the merge.
- Open decisions: none.

Reviewer: Fable 5.2, medium, the same session as audits 1 and 2. Written 2026-12-02 06:17 UTC. Only the fix commit
was read (11a25ab, 3 files: `navigate.ts`, `session.ts`, `things.spec.ts`).

## What ran

| Check | Commit | Result |
|---|---|---|
| CI | 11a25ab | every check green, read from GitHub at 06:17 UTC: gate, browser-all, browser 1 to 6, lint, typecheck, test, build, budgets, preview, plan, rules, commit-authors, private-names. Two early runs of commit-authors and private-names show as cancelled; the later runs of both passed. |
| Preview, keys only, plain and `?things` | 11a25ab | square at 40, 170 at tick 5 in all four runs |
| Unit and browser tests here | none | not run in this container; CI's run at 11a25ab is the evidence |

## The fix

| Finding | Verdict | Evidence |
|---|---|---|
| I5 a key pressed just as play starts is dropped | fixed | `forget()` moved from the session's first tick to `show()` in `navigate.ts`, called as the screen becomes play and only when play was not already showing. `session.ts` is the same as on `main` again. `browser 2 of 6` is green, with `access.spec.ts` untouched. The new journey holds the game still, taps right on the menu, starts play, presses down before any tick and steps once: 40, 173, so the menu's key is dropped and the game's is kept. |
| P1 a menu key moves the player | still fixed | Preview at 11a25ab, keys only: 40, 170 in the plain game and the twin. |

The fix asked for a unit test; the builder wrote a journey that holds the game still with the debug window, so no tick
can fall between the steps. It decides the same thing without a race, so it is accepted. The builder also made the
C6 with C16 journey wait for the `late` group before it reads the lines; that tightens a read at tick 0 and loosens
nothing.

The body names the move to `navigate.ts`, both journeys and "Checked at 11a25ab". Its last written line is
"Requested by **McThayDT**".

## Still open, none blocking

- N8 (new). The journey "a key pressed once play has begun, before its first tick, is the game's; one tapped on the
  menu is not" has no row of its own in the feature map; it guards the row above it. Name it there when
  `features.md` is next touched.
- N2 to N7 stand as written in audits 1 and 2. N5 and N6 are queued follow-up N13.
- P2, P3, P4 stay queued. P1 can leave the queue.
