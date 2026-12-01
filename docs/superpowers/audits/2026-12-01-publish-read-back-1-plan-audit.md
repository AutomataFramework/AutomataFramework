90811b5 FAIL: 2 important

- Task: plan audit 1 of `docs/superpowers/specs/2026-12-01-publish-read-back-design.md` (PR #43, branch `claude/project-thread-j139ry`), lane 3. Auditor: Opus 5.5, medium.
- Last commit examined: 90811b5 (audit written 2026-12-01T19:19:52Z).
- Next: the plan session fixes findings 1 and 2 in the spec; this auditor rechecks only that change.
- Open decisions: none for the owner.

# Plan audit 1: preview publish read-back

Audit all of your work for completeness, consistency, cohesion, and harmony, both within itself and relative to the spec
and relative to the codebase. Assume nothing. Verify everything. Investigate any incomplete implementations or
incomplete integrations. Do your best work.

Read from `main` (95027b9): `REVIEW.md`, `docs/superpowers/owner-rules.md`, the `review`, `build` and `staged-path`
skills. Read at 90811b5: the spec, `scripts/publish-preview.ts`, `tests/scripts/publish-preview.test.ts`,
`.github/workflows/publish.yml`, `docs/superpowers/flaky/2026-11-27-publish-read-back.md`.

## What was verified

- **Measurements.** `gh api .../actions/workflows/publish.yml/runs`: runs 1, 2, 4 and 11 failed, run 10 cancelled,
  runs 12 to 30 succeeded, as the spec says. Run 18 (job log of run 46694016923): first `npm notice Publishing` at
  16:40:57, last `npm serves` (`tools`) at 16:49:35, which is 518 s, as the spec says.
- **dist-tags endpoint.** `curl -H 'cache-control: no-cache' https://registry.npmjs.org/-/package/<name>/dist-tags`
  answers `{"latest":"0.0.1","preview":"0.0.1-preview.30.sha-95027b9"}` for `core`, `tools` and `create-automata`, and
  404 for an unknown package, so AC2's shape (a `preview` key, non-200 throws) matches the real registry.
- **Reaches.** Graphify (index at 1899fb5; the script and test are unchanged since): `waitForAll` is called by `main`
  (L316) and the test file only; the file's only dependent is its test; `publish.yml` runs it. The spec's Reaches is
  complete.
- **Codebase fit.** `waitForAll`, `listed`, `onNpm` and the `Get` type exist as described; the "re-run" texts AC5
  removes are at L231 and L252; the test AC6 replaces exists (L306). Test runner is `bun test` (`package.json`), as unit
  1 uses. AC3's same-version rule covers a run that sees its own version under the preview tag.
- **Lane and scope.** Lane 3 is right (publishes to npm). No new dependency, secret or workflow change; `publish.yml`
  is left alone, which keeps the CI-file rule in `build` (a workflow change needs its own pull request).
- **Pattern.** Deferring "npm serves it" to the next run is a fair use of the Event Queue idea.
- **Overlapping runs.** Runs overlap in practice (27 at 18:45:12, 28 at 18:51:08; runs take 3 to 9 minutes). A run that
  reads a preview tag an overlapping run set seconds earlier waits that version for its own full budget, which still
  starts after that upload. So no run turns red sooner than today's 10 minutes after an upload: no regression.

## Findings

### 1. Important: the end-of-run judgment (AC4) has no check a program runs

- UNIT: spec AC4, plan unit 3.
- REQUIREMENT: CLAUDE.md "A check is a test that fails by itself"; `build` "Acceptance criteria come first" (criteria a
  program or a person can observe, checked by a test written first).
- REASON: the behaviour that decides red or green on `main` (which earlier versions join the wait, printing
  `::warning::` lines, printing red lines and setting exit code 1) lives only in `main`, and the spec checks it "by
  reading the diff". A slip there (red lines printed but `process.exitCode` never set, or an earlier version equal to
  `undefined` passed to the wait) passes every listed test, in a lane 3 path where a silent green hides a lost publish.
- EVIDENCE: spec AC4: "Checked by reading the diff and by AC1-AC3; `main` is not unit-tested today and this change does
  not start." Plan row 3 check: "AC5 test, diff read".
- EXPECTED: the selection of earlier versions and the exit decision are each a pure, tested function, and `main` only
  calls them.
- FIX: add to the spec (and plan units 1 and 3) a pure `earlierToCheck(tags, current)` (drops `undefined`, keeps a tag
  that names a version other than this run's) and a pure `finish({ red, warnings })` returning the lines to print
  (`::warning::` for each warning, each red line) and the exit code (0 or 1), each with a failing-first test in
  `tests/scripts/publish-preview.test.ts`. Files: the spec only, now; later `scripts/publish-preview.ts` and that test.

### 2. Important: AC9 closes the flake on evidence the change makes certain, and leaves out the record's required lines

- UNIT: spec AC9.
- REQUIREMENT: `build` "Flaky tests": the record has a `Cause:` line naming race, leaked state, network dependency or
  randomness, and a `Closed:` line once it is fixed; CLAUDE.md "Report honestly".
- REASON: after this change a slow npm only warns, so "the first `publish` run on `main` after the merge is green" is
  close to certain and proves nothing about the fix. The record's current `Cause:` line is free text and AC9 does not
  ask for the four-way cause or the `Closed:` line.
- EVIDENCE: spec AC9: "stays open until the first `publish` run on `main` after the merge is green". Flaky record line
  3: "Cause: `waitForNpm` gives up ..." (no category; also names `waitForNpm`, which is now `waitForAll`).
- EXPECTED: closing evidence that the deferred check really ran: the first run after the merge that exits 0 and whose
  log shows it read the earlier preview tags and found them served (an `npm serves` line for the earlier version), or
  that judged one red for a real reason. The record says `Cause: network dependency (npm serves a taken version late)`
  and ends with a `Closed:` line naming that run.
- FIX: reword AC9 in the spec to the expected text above. Files: the spec only, now; later the flaky record.

### 3. Nit: two sentences in the spec are inaccurate

- "The preview dist-tag ... can only name a version npm already serves: it cannot cause a false red" (Boundaries)
  contradicts the mechanism: the next-run check exists because the tag can name a taken, not yet served version. The
  no-false-red point holds for another reason (the version waits a full budget after its upload). Reword.
- "which by then has given it at least one more full budget" (Outcome) holds for runs one after another; with
  overlapping runs it is "at least one full budget after its upload". Reword.

### 4. Nit: `publish.yml`'s header comment goes stale

Lines 16 to 19 still describe a run "that timed out waiting for npm". AC7 rightly keeps `publish.yml` out of this
change (CI-file rule); queue a lane 3 comment-only follow-up, or note it in the PR body.

### 5. Pre-existing: the flaky record names `waitForNpm`

The function is `waitForAll` (`scripts/publish-preview.ts` L255). Folded into finding 2's fix.

## Verdict

90811b5 FAIL: 2 important (findings 1 and 2). Both are spec edits; nothing else blocks the plan.
