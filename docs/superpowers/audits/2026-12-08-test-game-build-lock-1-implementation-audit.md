# Implementation audit 1: build the test game one worker at a time (#157)

- Task: review Framework #157 (lane 2), branch `claude/test-game-build-lock-1796751797`, against its acceptance
  criteria, `REVIEW.md` and the `review` skill, both read from `main` at 7fc4dd6.
- Commit examined: 241d846df1125d302c3b3a5ba76566432607f065 (one commit on `main` 7fc4dd6). Written 2026-12-08 17:52 UTC.
- Next step: the builder cherry-picks this file; this reviewer confirms the new head in words once its CI ends.
- Open decisions: none.

Reviewer: Fable 5.2, medium, a session that did not build this change.

## Verdict

241d846 PASS

No Important finding. Two nits.

## What was read and run

- The diff `origin/main...241d846`: `packages/shell/tests/lib/test-game.ts` (the lock, `oneAtATime`, and
  `buildTestGame` using it), `packages/shell/tests/test-game-lock.test.ts` (new) and the flaky record. No product code,
  no workflow, no rules file, no golden and no existing test changes. The commit is authored by McThayDT and carries a
  `Checked:` line.
- The failure it answers: `main` run 48120723868 on 7fc4dd6, `browser 4 of 6` failure, the other five pieces cancelled,
  `gate` failure (read from the jobs API).
- The lock test at 241d846 in a scratch worktree, three times: 4 pass each time.
- The same test with the lock's taking loop cut out of `oneAtATime` (a lock that does nothing): 2 of 4 fail, "two jobs
  on the same lock never overlap" (`a in, b in, a out, b out`) and "buildTestGame waits" (the words `settings.json`
  changed while the lock was held). So the test fails by itself without the fix, as the body says.
- Three separate processes calling `buildTestGame` at once, six rounds, with the lock: 18 of 18 built, and the times in
  a round step up (1990, 4017, 6086 ms), so they took turns. Without the lock the same six rounds also passed here: the
  race is rare and did not show in this container, so the evidence that it is closed is the test above and the
  reasoning below, not a before and after of the real failure.
- Why the lock covers the race: a text search for writers of the test game's `node_modules/.automata` finds only the
  words plugin (`packages/shell/src/features/words/plugin.ts`), which runs inside `buildGame`; the only call that
  builds from the shared folder is `buildTestGame` (`buildGame` in `packages/tools/tests/lib/built-game.ts` and
  `scripts/preview.ts` builds other folders). `mkdirSync` of one folder is all or nothing across processes, and the
  `finally` lets go on a failed build.

## Acceptance criteria

- Lock test, four cases, failing first: met (above, and CI `test` success).
- `pnpm lint`, `pnpm typecheck`, `pnpm test`: met by CI at 241d846 (`lint`, `typecheck`, `test` success).
- All six browser pieces pass with two workers: met. Each piece's log says "using 2 workers"; pieces passed 66, 60, 56,
  60, 68 and 35 tests, and the three alone steps 9, 7 and 7 with one worker. `browser-all`: "All 475 browser tests ran
  once across 12 pieces. Mode some: packages/shell/tests/lib/test-game.ts: shell code, reached by the specs of shell,
  tools; packages/shell/tests/test-game-lock.test.ts: a unit test, run by bun test, no browser test".
- `main` green after the merge: not yet, owed after the merge. One green run does not prove a rare race gone; the next
  `main` runs are the real read (the SZ-read queue row already reads the next 10 `main` runs).

## Reaches

Graphify's index is at b837c1f, so callers were checked by text search at 241d846. `buildTestGame` is called by
`packages/shell/tests/lib/fixture.ts` (the `served` fixture) and `scripts/preview.ts`; both are in the body. `buildGame`
is unchanged; its callers (`built-game.ts`, `preview.ts`) are named. `gameDir`, `lockPath` and `oneAtATime` are new
exports read only by the new test. `files.spec.ts` reads `readIn`, unchanged. No caller is left out. The feature map is
untouched: no journey changes, and every shell and tools journey ran in this pull request's CI.

## CI at 241d846 (every job ended, none rerun, all attempt 1)

- ci 48122581870: plan, rules, private-names, commit-authors, lint, typecheck, test, build, budgets, browser 1 of 6 to
  6 of 6, browser-all, gate: all success.
- commit-authors 48122581514: commit-authors, private-names: success.
- preview 48122581549: preview: success. The body holds the play link line and ends with "Requested by **McThayDT**".

## Edge cases

No product code changes, so each case is the unchanged journeys run in CI at 241d846.

- Leaving mid-request: the shell journeys that cover it ran in ci 48122581870, browser pieces 1 to 6, success. PASS.
- Slow or failed network: the same run, the page and episodes journeys, success. PASS.
- The smallest phone: the `small-phone` project ran in every piece of ci 48122581870, the project the `main` failure
  was on, success. PASS.
- WebKit: cannot run in this container. The `phone-webkit` project ran in ci 48122581870 (its tests are in the logs of
  `browser 1 of 6` and `browser 4 of 6`), success. PASS.

## Nits

**N1. Two waiters can both take over a stale lock.**
UNIT: `packages/shell/tests/lib/test-game.ts`, `oneAtATime`. TAG: Nit. REQUIREMENT: the criterion "two jobs on one lock
never overlap", in the stale case only. REASON: two waiting workers that both read the lock as older than 5 minutes can
each remove it; the second removal can delete the first one's fresh lock, and both then build. EVIDENCE: the loop reads
the age, then `rmSync`, then retries `mkdirSync`, with nothing tying the removal to the lock that was measured.
EXPECTED: only one waiter wins a takeover. It needs a dead worker's lock plus two live waiters in one folder; a CI job
starts from a fresh checkout, so it cannot happen there. FIX: take over by `renameSync` of the stale lock to a unique
name before removing it (only one rename succeeds), in that file and its test only.

**N2. The wait test's first check cannot fail on a fast build.**
UNIT: `packages/shell/tests/test-game-lock.test.ts`, the last test. TAG: Nit. REASON: `expect(finished).toBe(false)`
after 1.5 s also holds with no lock, since a build takes about 2 s; the `settings.json` time check is what catches it
(it did, above). EXPECTED: no change needed for the criterion. FIX: a comment saying which line is the real check, when
the file is next touched.

## Not a finding

The body and the flaky record report, and do not fix, that two builds of one real game at once would race the same way
in the words plugin. That is product code outside this request, said once, as "Keep to the request" asks.
