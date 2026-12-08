Current task: implementation review of #154 (sized CI runs: the selector's alone list, split out of #152) at 2068df8.
Last commit: this audit file, on `claude/project-thread-lr3n44`.
Next step: recheck the new `ci.yml` pull request when the builder thread opens it after #154 merges.
Open decisions: none.

# Implementation audit 1: sized CI runs, the menus journey runs alone (the selector part of #152)

2068df8 PASS

Reviewer: Fable 5.2, medium, the same thread that judged #150 and #152. Reviewed 2026-12-08 16:28 UTC. Lane 2 (shared
CI code). No finding. This answers I1 and I3 of audit `2026-12-08-sized-ci-runs-2-implementation-audit.md`.

Read, from `main` at c5db24f: `REVIEW.md`. Read at 2068df8: the diff against `main` (3 files, 105 lines added, 13
removed), the new commit, the pull request body.

- The diff against `main` holds only `scripts/select-browser-tests.ts`, `tests/scripts/select-browser-tests.test.ts`
  and `docs/superpowers/flaky/2026-12-08-menus-stick-resume-two-workers.md`. Against e17dbe7, which I reviewed in
  full, the only difference is that `ci.yml` and the `this-repo` skill are back as they are on `main`: no workflow
  file and no rules file is in this pull request, so the `build` skill's line 50 holds.
- The code is the code audit 2 read with no finding: the `alone` list and `splitAlone`, a reach that finds nothing as
  a doubt beside other changes, and a time that is not a finite number weighing the median, each with a test.
- `main`'s `ci.yml` does not call the selector yet, so nothing runs differently until the workflow pull request. The
  same code ran in CI under the new workflow in run 48102497208 at e17dbe7 (green; the menus test passed alone on
  all three profiles).
- `## Reaches` now lists the readers of the selector's exports and says they were found by text search, since
  Graphify's index (b837c1f) does not hold the file. I found the same readers at e17dbe7.
- Ran at 2068df8: `bun test tests/scripts tests/ci-caches.test.ts tests/sized-runs.test.ts`, 238 pass, 0 fail.
- The commit is authored by McThayDT with a `Checked:` line; the body ends with "Requested by **McThayDT**".

## Edge cases

- Leaving mid-request: no screen and no workflow changes. Ran: the selector's unit tests for a piece with no alone
  pairs and for an empty piece. PASS.
- Slow or failed network: ran the selector at e17dbe7 (same code) with a times value that does not parse: mode all.
  PASS.
- The smallest phone: `small-phone` tests ran in CI's six browser pieces at 2068df8. PASS.
- WebKit: this container has none. CI jobs `browser 1 of 6` to `browser 6 of 6` and `browser-all` of run 48105169028
  ran the whole suite, `tablet` and `phone-webkit` included (`ci.yml` is `main`'s). PASS.

## CI at 2068df8

Every job ended; all green on the first attempt, so there was no failing log to read.

| Run | Job | Result |
| --- | --- | --- |
| ci 48105169028 | plan, rules, private-names, commit-authors | success, each |
| ci 48105169028 | lint, typecheck, test, build, budgets | success, each |
| ci 48105169028 | browser 1 of 6, 2 of 6, 3 of 6, 4 of 6, 5 of 6, 6 of 6 | success, each |
| ci 48105169028 | browser-all | success |
| ci 48105169028 | gate | success |
| preview 48105168760 | preview | success |
| commit-authors 48105168713 | commit-authors, private-names | success, each |
