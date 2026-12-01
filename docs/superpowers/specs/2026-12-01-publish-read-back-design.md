# Preview publish read-back that does not flake

Lane 3 (`scripts/publish-preview.ts` publishes to npm). Queue item "Flake: `publish` read-back times out though npm
took the upload". Spec and plan written by the builder thread (Opus 5.5, medium); the plan audit (Opus 5.5, medium)
and the one review (Fable 5.2, medium) are fresh threads. The owner's word covers the merge (owner rule, 17:21 UTC).

## The problem, measured

- The read-back (`waitForAll`) asks npm every 10 s whether each new preview is listed and turns the run red after a
  10-minute budget, telling the reader to re-run. The kit allows no re-runs to get green ("Retries: none"), so a slow
  npm leaves `main` red with no allowed way back.
- How long npm took to serve the last version of a run, first upload to last "npm serves" line, read from the job logs
  of runs 18 to 30 (`gh api repos/AutomataFramework/AutomataFramework/actions/jobs/<id>/logs`, 2026-12-01 19:15 UTC):
  179, 180, 181, 191, 199, 211, 213, 218, 252, 266, 269, 320 and **518 s** (run 18, `tools`, 8 m 38 s). Run 11
  (2026-11-27) went red at the old 5-minute budget; runs 2 and 4 did too. The 10-minute budget holds today with 82 s
  to spare, so the flake is still open.
- The delay is npm's own, not a cache in front of it: a package document asked with a new `?fresh=` query answers
  `cf-cache-status: MISS`, the version page and `/-/package/<name>/dist-tags` answer `DYNAMIC` (`curl -sI`,
  2026-12-01 19:16 UTC). No shorter wait or other URL is proven faster, so the fix does not rest on one.

## Outcome

A run goes red only for something wrong: a tarball that fails its check, an upload npm refuses, or a preview npm took
in an earlier run and still does not serve. npm being slow to serve what it took in this run never turns `main` red;
that version is checked again by the next run, which waits for it a full budget of its own, so it is judged at least
one full budget after its upload.

Pattern: deferred work, like the Event Queue in Game Programming Patterns: "npm took it" and "npm serves it" are
decoupled in time, and the check for the second moves to the next run instead of blocking this one.

## Acceptance criteria

Each is a test in `tests/scripts/publish-preview.test.ts`, written first and seen failing on today's code, unless it
says otherwise.

- AC1. **Wait returns what is left.** `waitForAll` keeps its one shared wait and budget, logs each version npm serves,
  and at the end of the budget returns the versions npm does not serve yet instead of throwing. When all are served it
  returns an empty list as soon as they are, without waiting out the budget.
- AC2. **Earlier previews.** A new `previewTag(name, get)` reads `https://registry.npmjs.org/-/package/<name with %2f>/dist-tags`
  with `cache-control: no-cache` and returns its `preview` value, or `undefined` when the package has none. Any answer
  but 200 throws, naming the package and the status, as `onNpm` does.
- AC3. **Judging the end of the wait.** A new pure `readBack(current, earlier, left)` returns `{ red, warnings }`:
  - an earlier version still left is red: `npm took <name>@<version> in an earlier run and still does not serve it.`
  - a current version still left is a warning:
    `npm took <name>@<version> but does not serve it yet; the next run checks it again.`
  - a version that is both earlier and current (the same version) is judged as current.
  - nothing left gives no red and no warnings.
- AC4a. **Which earlier versions.** A pure `earlierToCheck(tags, current)` takes each package's preview tag
  (`{ name, version: string | undefined }[]`) and this run's versions, drops a package with no tag, and keeps a tag
  that names a version other than this run's version of that package. Tests: no tag, a tag equal to this run's version,
  a tag for an older version.
- AC4b. **The exit.** A pure `finish({ red, warnings })` returns the lines to print and the exit code: one
  `::warning::<text>` line per warning, each red line as it is, and exit code 1 when there is any red line, else 0.
  Tests: nothing left (no lines, 0), warnings only (`::warning::` lines, 0), red with warnings (both, 1).
- AC4c. **The run.** `main` reads every to-be-published package's preview tag before uploading, passes them to
  `earlierToCheck`, waits once for those together with this run's versions, passes what is left to `readBack` and its
  result to `finish`, prints its lines (warnings to stdout, red to stderr) and sets `process.exitCode`. `main` holds no
  decision of its own: every branch is in AC1-AC4b.
- AC5. **No re-run advice.** No message in `scripts/publish-preview.ts` tells anyone to re-run (test: the file's text
  has no `re-run` or `rerun`, any case). The comment on `upload` keeps its reason for "cannot publish over" (an earlier
  try of the same run, which a cancelled job can still leave), without advising re-runs.
- AC6. **Changed check, said openly.** The test "fails after the budget, naming what is missing and saying to re-run"
  is replaced by AC1's "returns what is left" test; its old expectation is the behaviour this spec removes.
- AC7. **Unchanged.** `publish.yml`, the upload, the tarball checks, the plan and the publish order are untouched; the
  other tests in the file pass unchanged. `pnpm lint`, `pnpm typecheck` and `pnpm test` pass.
- AC8. **Live npm, read-only.** `previewTag` and `listed` answer for `@automataframework/core` against the real
  registry from a script run in the build session (logged in the pull request; not a CI test, CI does not call npm).
- AC9. **Flake record.** `docs/superpowers/flaky/2026-11-27-publish-read-back.md` says
  `Cause: network dependency (npm serves a taken version late)`, names `waitForAll` (not `waitForNpm`) and says what
  changed. It stays open until a `publish` run on `main` after the merge shows the deferred check really ran: it exits
  0 and its log has an `npm serves` line for an earlier preview it read from the tag, or it went red for a real reason
  (an earlier preview npm still did not serve). A green run alone does not close it, since a slow npm now only warns.
  The session that merges reads that run and, in a lane 1 follow-up, ends the record with a `Closed:` line naming it.

## Boundaries

- No new dependency, workflow, secret or npm setting. No change to `publish.yml` or its `timeout-minutes` (20).
- A real loss (npm took a version and never serves it) is still caught, one run later. If no merge follows, it waits
  until the next merge; previews are superseded by each merge, so nothing installs the lost one meanwhile.
- No false red from timing: an earlier version read from the tag waits this run's full budget, which starts after its
  upload, so no version is judged red sooner than 10 minutes after it was taken, as today. Overlapping runs (27 and 28
  started 6 minutes apart) keep that, since each run's budget starts after it reads the tag.
- `publish.yml`'s header comment (lines 16 to 19, a run "that timed out waiting for npm") goes stale. This change keeps
  the workflow file out (CI-file rule in `build`); the pull request body notes it and asks the coordinator to queue a
  lane 3 comment-only follow-up.

## Audit

Plan audit 1 (`90811b5 FAIL: 2 important`): findings 1 and 2 answered by AC4a-AC4c and AC9; nits 3 and 4 by the
Outcome and Boundaries rewording; 5 folded into AC9.

## Plan

| # | Unit | Waits on | Files | Output | Check |
|---|---|---|---|---|---|
| 1 | Failing tests for AC1, AC2, AC3, AC4a, AC4b, AC5, AC6 | the plan audit | `tests/scripts/publish-preview.test.ts` | new tests, red | `bun test tests/scripts/publish-preview.test.ts` fails on them only |
| 2 | `waitForAll` returns what is left; `previewTag`; `readBack`; `earlierToCheck`; `finish` | 1 | `scripts/publish-preview.ts` | code | unit 1's tests green |
| 3 | `main` wiring (AC4c) and messages (AC5) | 2 | `scripts/publish-preview.ts` | code | AC4a, AC4b and AC5 tests green |
| 4 | Live read-only check (AC8), flake record (AC9) | 3 | flaky record; PR body | log in PR | AC8 output pasted |
| 5 | `pnpm lint`, `pnpm typecheck`, `pnpm test`; draft PR; review | 4 | none | PR | all green |

Reaches (Graphify, before the change): `scripts/publish-preview.ts` and its test file; `publish.yml` runs it. Listed in
the pull request's `## Reaches`.
