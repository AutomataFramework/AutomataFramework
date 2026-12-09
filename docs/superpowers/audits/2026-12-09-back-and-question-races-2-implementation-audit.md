# Implementation audit 2 (recheck): the Back race in WebKit and the question's late focus

- Task: recheck only the fix for audit 1's I1 on Framework #172, which is in the pull request's body; no file changed.
- Commit examined: 77609dc (branch `claude/project-thread-6bcwks`), the same commit as audit 1; body read
  2026-12-09T00:16Z.
- Next step: the builder cherry-picks both audits and pushes its notes-only commit (N2, N3), then asks for the
  verdict line on the new head.
- Open decisions: none of the reviewer's.

Reviewer: Fable 5.2, medium, the same session as audit 1.

## Verdict

**77609dc PASS**

## The fix

- **I1, fixed.** `## Reaches` now reads: "`Dialog.svelte` has one caller,
  `packages/shell/src/features/screens/Shell.svelte` (`{#key modal}<Dialog …>`), which draws every shell question",
  and names the journeys that open one: `saves.spec.ts`, `back.spec.ts`, `page.spec.ts` and `access.spec.ts`. That is
  the caller Graphify and the search gave in audit 1. All four journeys ran in CI run 48192964661 (532 tests once,
  0 failed).
- **N1, done.** The tablet 13b criterion is ticked and names run 48192964661, piece 8.
- N2 and N3 are in a notes-only commit the builder has not pushed yet; they never blocked, and the new head is
  rechecked in words when it is pushed.

## CI at 77609dc

Unchanged since audit 1: every job that ran to its end is green (run 48192964661 and the two small runs beside it).
The body's last own line is still "Requested by **McThayDT**".
