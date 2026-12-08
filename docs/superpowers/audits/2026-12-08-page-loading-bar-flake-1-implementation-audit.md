# Implementation audit 1: the loading bar test's race (fix for red `main` after #167)

- Task: the one review of Framework #169 (lane 2): `packages/shell/tests/journeys/page.spec.ts`, criterion 1's loading
  bar test, and its flaky record.
- Commit examined: d81f5fd (branch `claude/project-thread-ocmyn9`, base 9e59075; `main` is now 393c8d3, a docs-only
  merge later), audited 2026-12-08T23:15Z.
- Next step: the builder quotes the verdict line on #169 and merges on green, then reads the next `main` run.
- Open decisions: none of the reviewer's.

Reviewer: Fable 5.2, medium. `REVIEW.md` was read from `main`.

## Verdict

**d81f5fd PASS**

No Important finding. Three nits, below.

## What was checked, and how

| Check | Result | Evidence (at d81f5fd) |
| --- | --- | --- |
| The failure is the one described | PASS | Log of job 147886835535 ("browser 9 of 10", `main` run 48181892198, 9e59075, attempt 1, never rerun): `[tablet] › page.spec.ts:80` failed with `Expected: > 1, Received: 1` at line 97; 56 others passed. It was that file's first test on the tablet. Four other pieces were cancelled by the failure, so `gate` failed. |
| It is a race in the test, not a product fault | PASS | The old test let the sounds go 1,200 ms after each request, whatever the page was doing, and only then started looking. Shown by itself in a scratch spec (deleted, never committed): the old logic with the first look 1.5 s late fails 3 of 3 on `small-phone` (the bar is already gone); the new logic with the same late look passes 3 of 3 and goes on to the menu. |
| The fix closes it | PASS | The sounds now wait on a promise the test lets go at its third look, so the bar cannot fill before three looks. What the test asserts is unchanged: more than one look, never falling, starting below 100, then ready, then the bar hidden. |
| The real test passes | PASS | In a cloud container (Chromium): `computer` and `small-phone`, three runs each, two workers, 6 pass. In CI run 48183967016: `[small-phone]` 1.0 s (piece 1), `[computer]` 1.1 s (piece 2), `[tablet]` 2.9 s (piece 3). On the tablet it was again the first test on a fresh worker, the same place it failed on `main`. |
| The pull request's criteria | PASS | Four of five are met and checked above; `browser-all` printed "All 63 browser tests ran once across 10 pieces (20 reports)". The fifth (the next `main` run green, saving its times) can only be read after the merge and is left open in the body, honestly. |
| Same as the Saves branch | PASS | `git diff 0f09b76 d81f5fd` over the two files is empty, so `step-5-saves` will not conflict when #162 takes `main` in. |
| Changed existing test | PASS | Named in the body with why, and read first. The loop's 60 looks (was 40) only gives room for the hold; no assertion is weaker. |
| The flaky record | PASS | `docs/superpowers/flaky/2026-12-08-page-journey-loading-bar-tablet.md`: cause, sighting, "never retried", fix try 1 of 3, when to reopen. CI job `test` (which holds the flaky cap) is green. I did not count the open records by hand. |
| Reaches | PASS | A journey test with no callers; Graphify has nothing that calls it. No product code, no exported symbol. |
| Rules | PASS | One commit, authored by McThayDT, with a `Checked:` line and no co-author or session line. The body carries the preview link, its lane and "Requested by **McThayDT**" as its last own line. Draft. No retry anywhere. |
| Feature map | PASS | `docs/superpowers/features.md` is not in the diff; the loading journey keeps its test. |

## CI at d81f5fd

Every job ended green. Run 48183967016 (`ci`, sized to `page.spec.ts` on its three profiles): plan, rules,
private-names, commit-authors, lint, typecheck, test, build, budgets, browser 1 to 10 of 10, browser-all, gate. Runs
48183966907 and 48184436254: commit-authors, private-names. Run 48183967035: preview. None was red.

## Edge cases

- **Leaving mid-request:** no product code changes. The test's held requests are all let go at the third look, or at
  5 s, so none is left hanging when the test ends. Ran: the test, 6 passes. PASS.
- **Slow or failed network:** this is the case the test is about. Ran the new logic with a first look 1.5 s late:
  3 of 3 pass where the old logic fails 3 of 3. The next test in the file (a file that cannot be read) is untouched
  and passed in CI. PASS.
- **The smallest phone:** CI job `browser 1 of 10` of run 48183967016 ran `[small-phone] › page.spec.ts:80`, pass;
  and three passes in the container. PASS.
- **WebKit:** a cloud container has none. CI job `browser 3 of 10` of run 48183967016 ran `[tablet] ›
  page.spec.ts:80` first on a fresh worker, pass (2.9 s). PASS.

## Nits (never block)

- **N1.** UNIT: `page.spec.ts`, the 5 s cap. TAG: Nit. REASON: the cap's clock starts before `page.goto`, so a page
  that takes more than 5 s to show its bar is back in the old race. EVIDENCE: `setTimeout(letGo, 5000)` sits above
  `page.route`; the failing run needed a little over 1.2 s, so the margin is about four times. EXPECTED: no wall
  clock in it at all. FIX: start the cap after `toBeVisible`, or drop it and let the test's own timeout end a stuck
  run; that test only. It is also the record's own next step if this reopens.
- **N2.** UNIT: the flaky record. TAG: Nit. REASON: it names one sighting; the `main` run (48181892198, job
  147886835535, `[tablet]`, first test on a fresh worker) is the second and is only in the pull request body.
  EXPECTED: both in the record. FIX: add the line when #162 has merged `main` in, as the body plans; that file only.
- **N3.** UNIT: `page.spec.ts`. TAG: Nit. REASON: the 5 s timer is never cleared, so it fires after the test has
  ended. Harmless (it resolves a promise nobody waits on). FIX: with N1.

## Note (not a finding)

- #167's filling did not break this test; it moved it to the front of a fresh tablet worker, where the page is
  slowest to start. Other tests that count on a fixed wait could surface the same way in the next `main` runs. Each
  would be its own flaky record, not a reason to change the filling.
