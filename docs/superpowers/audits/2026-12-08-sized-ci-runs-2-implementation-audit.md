Current task: implementation review of #152 (sized CI runs, pull request 2 of 3, `ci.yml`) at e17dbe7.
Last commit: this audit file, on `claude/project-thread-lr3n44` (with `main` c5db24f merged in).
Next step: recheck the fix when the builder thread sends it (the split for I1, the body for I2 and I3).
Open decisions: none.

# Implementation audit 2: sized CI runs, `ci.yml` runs the browser tests a change reaches (pull request 2)

e17dbe7 FAIL: 3 important

Reviewer: Fable 5.2, medium, the same thread that judged pull request 1. Reviewed 2026-12-08 16:19 UTC. Lane 3 (a CI
workflow file and a rules file). The workflow, the skill lines and the selector code are right and the run is green;
the three findings are about what this pull request carries beside the workflow and what its body says.

Audit all of your work for completeness, consistency, cohesion, and harmony, both within itself and relative to the spec
and relative to the codebase. Assume nothing. Verify everything. Investigate any incomplete implementations or incomplete
integrations. Do your best work.

Read, from `main` at c5db24f: `REVIEW.md`, the spec `docs/superpowers/specs/2026-12-08-sized-ci-runs-design.md`, the
`build` skill (line 50). Read at e17dbe7: the whole diff against `main` (5 files, 181 lines added, 23 removed), both
commits (3560509, e17dbe7), the pull request body. Read from GitHub: every job log of `ci` run 48102497208 (e17dbe7),
the log of the failed piece of `ci` run 48100534758 (3560509), and the list of every workflow run on the branch.

Graphify's index is at b837c1f, before #150 merged, so `scripts/select-browser-tests.ts` is not in it yet. Its readers
were found by text search at e17dbe7: `tests/scripts/select-browser-tests.test.ts` and `tests/sized-runs.test.ts`
(imports), `scripts/check-browser-shards.ts` and its test (a type only), `ci.yml` (calls it), and the `this-repo`
skill (names it). See I3.

## The criteria

| Criterion | Result | Evidence |
| --- | --- | --- |
| AC4 `main` and the queue run everything; the gate is honest | PASS | run 48102497208: `gate` success; `browser-all` printed "All 520 browser tests ran once across 12 pieces. Mode all" with its why. The old full run at eb51dfe (48096144021) also counted 520 |
| AC5 no second run | not judged yet | the pull request is still a draft. Read from the code: `ready_for_review` is gone from `ci.yml`'s triggers; `preview.yml` and `commit-authors.yml` are not in the diff. The builder records AC5 after marking ready and I confirm it in words |
| AC6 even and side by side | PASS for what can be seen before the merge | each of the six piece logs says `cores: 4` and `using 2 workers`; the alone steps say `using 1 worker`; `plan` logged "Recorded times: miss". The save on `main` and the next hit are after the merge |
| AC7 no new flake | PASS | two `ci` runs, both attempt 1: 48100534758 failed on one test and was not rerun; 48102497208 is green. Handled as the design's "If two workers shake a test", step 2, with a record in `docs/superpowers/flaky/` (below) |
| AC8 Safari stays | PASS | every piece's log has `[tablet]` or `[phone-webkit]` test lines (177, 16, 30, 53, 21 and 22 lines); the check counted all 520 as run once |
| AC9 faster, measured | FAIL | I2 |
| AC11 nothing else moves | PASS with one note | job names, `needs`, `APPLIES`, the image, the npm journey cache steps and every `timeout-minutes` are unchanged; the two new `uses:` are `actions/cache` at 55cc834, the commit `ci.yml` already pins; lint, typecheck, test and build are green. Note: `browser-all`'s sparse checkout also gains `scripts/browser-times.ts`, which decision 6 needs; the body should say so, since AC11 names one changed checkout |
| Decision 8 | PASS (code) | as AC5 |
| The skill's Sized runs lines | PASS | they say where the rules live, name the two graphs and "never Graphify", and the owner's card (15:14 UTC) is named in the body; `rules` is green |

The step "If two workers shake a test", step 2:

- The failure is real and was read: run 48100534758, `browser 3 of 6`, `[tablet] › menus.spec.ts:331` "a stick held
  while walking does not run the focus off Resume", 1 failed, 48 passed, 19 skipped, with two workers.
- The cause fits the code: `repeatDelayMs` is 800 in `packages/shell/src/features/remap/repeat.ts`, and the test waits
  on frames while the stick is held.
- In run 48102497208 the same test passed alone on all three profiles: small-phone 2.2 s (piece 1), tablet 3.3 s
  (piece 3), computer 2.1 s (piece 4).
- The selector at e17dbe7, run by me on a scratch merge that changes only `menus.spec.ts`: mode some, 3 of 85 pairs,
  pieces 1, 1, 1, 0, 0, 0; each piece wrote its pair to `alone.txt`, an empty `piece-N.json`, and no empty alone
  report; the two manifests were byte-equal. With `BROWSER_TIMES=unreadable`: mode all, why "could not read times".
- `bun test tests/scripts tests/ci-caches.test.ts tests/sized-runs.test.ts packages/tools/tests/lib/run-within.test.ts`
  at e17dbe7: 244 pass, 0 fail. `node .claude/hooks/rules.mjs --check`: "No blank left."
- The two notes from audit 1 are answered in the code, each with a test: a reach that finds nothing is a doubt beside
  other changes, and a time that is not a finite number weighs the median.

## Findings

- UNIT: the pull request as a whole. TAG: Important. REQUIREMENT: the `build` skill, line 50: "CI workflow files,
  `CLAUDE.md`, `REVIEW.md` and the shared skills change only in a pull request that changes no product code and no
  tests"; the plan repeats it ("`ci.yml` and the skill change in a pull request with no product code and no tests").
  REASON: this pull request changes `ci.yml` and a skill together with a test file and the script it tests.
  EVIDENCE: the diff holds `.github/workflows/ci.yml`, `.claude/skills/this-repo/SKILL.md`,
  `scripts/select-browser-tests.ts` and `tests/scripts/select-browser-tests.test.ts` (46 lines added). EXPECTED: the
  selector change lands first, by itself; then this pull request holds only the workflow, the skill and the flaky
  record. FIX: a new lane 2 pull request with `scripts/select-browser-tests.ts` and
  `tests/scripts/select-browser-tests.test.ts` as they are at e17dbe7 (the flaky record may go with either); I review
  it at once, having read the code here with no finding. After it merges, merge `main` into this branch (no
  force-push), so this diff shows no script and no test. My own note on #150 ("carry them into pull request 2's next
  touch of that file") invited this; that note was wrong and I withdraw it.
- UNIT: the pull request body, "Runs". TAG: Important. REQUIREMENT: AC9: the body carries the same table as "The
  problem, measured" for its last run, against the 3-minute aim. REASON: the body has a per-piece table only, and says
  the aim "is met by 3 of 6 pieces". The aim is the whole run's result in under 3 minutes, and it is not met.
  EVIDENCE, run 48102497208, read from GitHub's job times and logs: `plan`, then waiting, 11 s; browser piece setup
  36 s in piece 1 (the others not read); piece tests 1.7 to 2.7 min with two workers plus 18.5 to 29.5 s alone in
  three pieces; `lint` 20 s,
  `typecheck` 34 s, `test` 59 s, `build` 22 s; after the slowest piece (16:14:13) to the end of `gate` 26 s; whole run
  16:09:59 to 16:14:39, 4:40 (was 5:46 on #145). EXPECTED: the same rows as the spec's table, and one plain line: the
  aim is not met yet, the pieces were filled with equal weights because no `main` run has recorded times, and the
  next lever is the owner's choice ("If the run is still over 3 minutes"). FIX: the body only.
- UNIT: the pull request body, `## Reaches`. TAG: Important. REQUIREMENT: `REVIEW.md`, Order 2: every changed exported
  symbol's callers are listed. REASON: e17dbe7 changes `select` and `pack` and adds `alone` and `splitAlone`, and
  `## Reaches` was not updated: it names no reader of the selector's exports, and says "Graphify, index at 45437ff"
  while the index is at b837c1f and does not hold the file. EVIDENCE: the readers listed at the top of this audit.
  EXPECTED: they are listed, with how they were found. FIX: the body of whichever pull request carries the selector
  change after I1.
- UNIT: `.github/workflows/ci.yml`, the alone step. TAG: Nit. REASON: it does not carry `npm_config_cache` and
  `npm_config_offline`, so if the newcomer journey ever goes on the alone list it would reach the registry again.
  Nothing on the list uses npm today. FIX: when a file that uses npm is added to `alone`; `ci.yml` and
  `tests/ci-caches.test.ts` only.

## Edge cases

- Leaving mid-request: no screen changes. A cancelled run: only a push to `main` writes times, its runs are never
  cancelled (the concurrency block is unchanged), and the save is `browser-all`'s last step. Ran: read the workflow
  and run 48102497208, where the two `main`-only steps were skipped on the pull request. The save itself is first
  seen after the merge (AC6). PASS for what can run before the merge.
- Slow or failed network: ran the selector with a times value that does not parse (mode all) and CI ran with a cache
  miss (equal weights, 520 tests). PASS.
- The smallest phone: `small-phone` tests ran in all six pieces of run 48102497208. PASS.
- WebKit: this container has none. CI jobs `browser 1 of 6` to `browser 6 of 6` of run 48102497208 ran the `tablet`
  and `phone-webkit` tests, and `browser-all` counted them. PASS.

## CI at e17dbe7

Every job ended; all green on the first attempt, so there was no failing log to read at this head.

| Run | Job | Result |
| --- | --- | --- |
| ci 48102497208 | plan | success |
| ci 48102497208 | rules | success |
| ci 48102497208 | private-names | success |
| ci 48102497208 | commit-authors | success |
| ci 48102497208 | lint | success |
| ci 48102497208 | typecheck | success |
| ci 48102497208 | test | success |
| ci 48102497208 | build | success |
| ci 48102497208 | budgets | success |
| ci 48102497208 | browser 1 of 6 | success |
| ci 48102497208 | browser 2 of 6 | success |
| ci 48102497208 | browser 3 of 6 | success |
| ci 48102497208 | browser 4 of 6 | success |
| ci 48102497208 | browser 5 of 6 | success |
| ci 48102497208 | browser 6 of 6 | success |
| ci 48102497208 | browser-all | success |
| ci 48102497208 | gate | success |
| preview 48102497217 | preview | success |
| commit-authors 48102497272 | commit-authors, private-names | success, success |
| commit-authors 48102573246 | commit-authors, private-names | success, success |
| commit-authors 48103726185 | commit-authors, private-names | success, success |

## Standing rules

Both commits are authored by McThayDT and carry a `Checked:` line and no co-author or session line. The body ends with
"Requested by **McThayDT**" and has the preview link line. No live-state file is in the diff. No new dependency,
secret or service; no retry, wider timeout or skipped test. `REVIEW.md`'s one lesson (a changed template) does not
apply.
