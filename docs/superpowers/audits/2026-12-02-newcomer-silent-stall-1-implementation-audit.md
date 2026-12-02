# Implementation audit 1: newcomer journey silent stall (Framework #98)

- Current task: independent review of #98 at c0c22e2 (lane 1, review asked for anyway).
- Last commit: c0c22e2 (the commit examined; this file is the only thing added on top).
- Next step: the builder merges on PASS and green; the same reviewer rechecks any fix.
- Open decisions: none.

**c0c22e2 PASS** (0 important, 3 nits). Reviewer: Fable 5.2, medium. Written 2026-12-02T12:39:19Z.

Read from `main` (dfa7538): `REVIEW.md`, the flaky rule in `build`, `.github/workflows/ci.yml`. Read at c0c22e2: the
diff of 4 files (164 added, 19 removed), `newcomer.spec.ts` whole, `playwright.config.ts`.

## What was checked

| Check | Result | Evidence |
| --- | --- | --- |
| The limits fit the job | PASS | `browser` has `timeout-minutes: 10`. Journey 180 s, command 90 s. `run-within.test.ts` reads the 10 from `ci.yml` and asserts 2 x 180 s + 240 s <= 600 s. Piece 5 on `main` took 3.0 minutes with both newcomer runs (58 s) inside it. Playwright has no `retries`, so a failed journey runs once. |
| A stalled command fails at its limit | PASS | `bun test --isolate packages/tools/tests/lib/run-within.test.ts`: 6 pass, 0 fail. |
| The limit holds when a grandchild holds the pipes (npm, pnpm and `npm run` all start children) | PASS | Own probe, Node 22.23.5, `sh -c 'echo started; sleep 20; echo never'`, limit 1 s: the blocking way threw after 1004 ms, the background way rejected after 1007 ms. The tests in the pull request only stall a direct child, so this was the gap worth probing. |
| A future stall prints a clear cause | PASS | The probe's error: `sh -c echo started; sleep 20; echo never (in /tmp) did not finish in 1 s.` then what it printed (`started`) and its errors. The error is thrown inside the test, so Playwright's list reporter prints it in the job log; it does not depend on the report upload, which a failed piece skips. |
| npm drops a stalled download | PASS | Through the helper: `fetch-timeout` 30000, `fetch-retries` 2, `fetch-retry-mintimeout` 10000, `fetch-retry-maxtimeout` 10000. A dead registry costs 30 + 10 + 30 + 10 + 30 = 110 s, past the 90 s command limit, so the command is killed and named first. One dropped download and a good second try costs about 40 s and passes. |
| Nothing was loosened | PASS | The journey's limit went down (600 s to 180 s). Same steps, same expectations, no skip, no sleep, no test rerun; `fetch-retries` is npm's default, unchanged, and only the wait before it was shortened. No CI workflow, rules or product file is touched. |
| Reaches | PASS | Graphify (index 44dce83): `newcomer.spec.ts` has 0 neighbour files. `run-within.ts` is new; a text search finds it imported only by `newcomer.spec.ts` and its own test. Playwright matches `*.spec.ts` only, so the new `*.test.ts` runs in `bun test`. |
| Flaky record | PASS | Has the test, the commit (1fe05c5), the run and job, both results, and a `Cause:` line naming network dependency as likely and not proven. No `Closed:` line, which is right while the cause is unproven. |
| The changed test is named in the body | PASS | "Tests changed" names `newcomer.spec.ts` and why. |

Not run here: the newcomer journey itself (the builder ran computer and small-phone; the tablet runs in CI). CI at
c0c22e2 when this was written: lint, typecheck, test, build, budgets, rules, private-names and browser 1 passed;
browser 2 to 6 still running. One of three `commit-authors` runs shows a failure and two pass: the builder reads `gate`
before merging.

## Findings

UNIT: `packages/tools/tests/lib/run-within.ts`, `journeyLimit`. TAG: Nit. REQUIREMENT: criterion 4 (both runs can time
out inside the piece). REASON: the 180 s limit cannot fire while a blocking command runs, and the journey runs 13 of
them in a row before its first `await`, so the hard bound on one journey is 13 x 90 s, not 180 s. EVIDENCE:
`newcomer.spec.ts` lines 132 to 185 are all `run(...)`; the first `await` is line 186. EXPECTED: a real stall still
fails named at the first stuck command (about 30 s of work plus 90 s), which is what this pull request is for; only
many slow commands in a row that each finish could pass 180 s, and then the failure is Playwright's plain "Test
timeout" with no command named. FIX: when next touched, give each command the smaller of 90 s and the journey's time
left. Files: `run-within.ts`, `newcomer.spec.ts`.

UNIT: `packages/tools/tests/lib/run-within.test.ts`, the fit test. TAG: Nit. REASON: 2 x 180 s + 240 s is exactly
600 s, so the check passes with no room, and the 4 minutes for the rest of the piece is an estimate (measured: about
2). EXPECTED: fine today. FIX: none needed; if piece 5 gains tests, revisit the 4 minutes.

UNIT: `packages/tools/tests/lib/run-within.ts`, `killSignal`. TAG: Nit. REASON: the kill reaches the command only, not
what it started, so a stalled child of `pnpm` or `npm run` keeps running until the job ends. EVIDENCE: the probe's
`sleep` outlived its `sh`. EXPECTED: harmless in CI, where the machine is thrown away. FIX: none needed.

## Verdict

c0c22e2 PASS. The fix does not prove the cause, and the pull request and the record both say so. What it does
guarantee is that the next stall fails within its own piece and names the command.
