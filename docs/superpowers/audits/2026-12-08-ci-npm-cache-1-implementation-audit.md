Current task: implementation review of #139 (CI: pnpm and the newcomer journey's npm from caches) at c418c4f.
Last commit: this audit file, on `claude/project-thread-m9coik` (based on `main` 88aff33).
Next step: recheck the pull request body when the builder thread sends the fix for I1 and I2.
Open decisions: none.

# Implementation audit 1: CI stops depending on npm's registry being quick (pull request 1)

c418c4f FAIL: 2 important

Reviewer: Fable 5.2, medium, a fresh thread. Reviewed 2026-12-08 11:29 UTC. Lane 3 (CI workflow files). Both findings are
in the pull request's text, not its code: the three changed files pass every criterion this pull request can meet today.

Audit all of your work for completeness, consistency, cohesion, and harmony, both within itself and relative to the spec
and relative to the codebase. Assume nothing. Verify everything. Investigate any incomplete implementations or incomplete
integrations. Do your best work.

Read, from `main` at 88aff33: `REVIEW.md`, `docs/superpowers/features.md`, the spec
`docs/superpowers/specs/2026-12-03-ci-npm-cache-design.md`, plan audit 1. Read at c418c4f: the diff against `main`
(`.github/actions/setup-pnpm/action.yml` new, `ci.yml`, `preview.yml`; 94 lines added, 6 removed), both commits, the
pull request body. Read from GitHub: every job log of `ci` run 48048225683 (at 732ba23, the cold run), `ci` run
48049193685 and `preview` run 48049193819 (both at c418c4f, the warm run), all three green on their first attempt.
`git ls-remote https://github.com/actions/cache refs/tags/v6.1.0` gives 55cc8345863c7cc4c66a329aec7e433d2d1c52a9.

Graphify (index at 88aff33): `packages/tools/tests/lib/run-within.ts` has two neighbours, `newcomer.spec.ts` and
`run-within.test.ts`, and is not in the diff; `tests/scripts/preview.test.ts` imports only `scripts/preview.ts`. The
diff changes no exported symbol. Workflow files are not in the graph, so their readers were found by text search:
`packages/tools/tests/lib/run-within.test.ts:46` reads `ci.yml`, and `tests/scripts/preview.test.ts:129` reads
`preview.yml` (I1).

## The criteria

| | Result | Evidence |
|---|---|---|
| AC1 | Met | No `pnpm/action-setup` in `ci.yml` or `preview.yml` at c418c4f. Six `uses: ./.github/actions/setup-pnpm` (lint, typecheck, test, build, the browser matrix of 6, preview: 11 jobs), each straight after the checkout and before `actions/setup-node`. |
| AC2 | Met in the runs, not yet in the body (I2) | Run 48049193685 and preview run 48049193819: all 11 setup steps log `Cache hit for:` their key, the npm step and the save step show `outcome=skipped`, and each prints `pnpm 10.34.9`. `lint` (job 147418249419) hit `pnpm-Linux-host-10.34.9`; `browser 1 of 6` (job 147418249522) hit `pnpm-Linux-playwright-10.34.9`. `actions/setup-node` hit the store cache in all 11 and `pnpm install --frozen-lockfile` finished in 1 to 1.7 seconds in each. |
| AC3 | Met | The miss step sets `npm_config_fetch_timeout` 30000 and `npm_config_fetch_retry_maxtimeout` 10000, the values at `run-within.ts:14`. `timeout-minutes: 3` is on all six workflow steps (11 jobs). The last step compares `pnpm --version` with `packageManager` and exits 1 on a difference. The miss path ran for real in the cold run (typecheck, browser 2 and 3): install in about 2 seconds, then `pnpm 10.34.9`. |
| AC4 | Met | Run 48048225683: all six pieces log `Cache not found` for `npm-journey-Linux-v1-4aa12f54…b4d0` and `npm_config_offline: false`. Piece 1 (small phone) and piece 5 (tablet, computer) ran the journey and logged `filled=true`; piece 1 saved, piece 5 got "Unable to reserve cache", a warning. Pieces 2, 3, 4 and 6 logged `filled=false` and their save step did not run. `npm config get cache` printed `/github/home/.npm-journey` in all six. |
| AC5 | Met in the run, not yet in the body (I2) | Run 48049193685: all six pieces log `Cache hit for: npm-journey-Linux-v1-4aa12f54…b4d0` and `npm_config_offline: true`. `newcomer.spec.ts` passed on small phone (piece 1, job 147418249522, 37.9s) and on tablet and computer (piece 5, job 147418249503, 34.9s and 33.0s). The six pieces pass the same counts as in the cold run (67, 68, 61, 49, 72, 76), so `offline` on the whole test step, pnpm included, broke nothing: the spec's second risk did not happen. |
| AC6 | Not yet due | It is read after the merge, from `main`'s push run and the next pull request's first run. |
| AC7 | Met | Four new remote `uses:`, all `actions/cache/restore` or `actions/cache/save` at 55cc8345863c7cc4c66a329aec7e433d2d1c52a9 with `# v6.1.0`; the tag reads the same today. The outputs used (`cache-hit`, `cache-primary-key`) behave as the logs show. |
| AC8 | Met | The diff touches three files, all under `.github/`. Job names, `needs`, `APPLIES`, the matrix, the image digest and every job-level `timeout-minutes` are untouched; `publish.yml`, `fresh-agent.yml` and `commit-authors.yml` are not in the diff. `run-within.test.ts` ("the newcomer journey fits its CI piece") passed in both runs. |
| AC11 | Met | Jobs `lint` (which runs `pnpm knip`), `typecheck` and `test` are green in both runs. |

AC9 and AC10 belong to pull request 2.

Also checked and holding: both commits are authored and committed by McThayDT with a `Checked:` line and no trailer;
the body ends with "Requested by **McThayDT**"; the merge commit c418c4f brings in only #138's two docs. The journey
on the feature map (`features.md` line 13) keeps its test. `preview.yml` runs on `pull_request`, never
`pull_request_target`, so a pull request's cache saves stay in its own scope. On a host the pnpm store sits inside
`~/setup-pnpm` (`…/node_modules/.bin/store/v10`, as it did under `pnpm/action-setup`), but the pnpm entry is saved
before `pnpm install` runs, so it stays at about 4 MB. The store's cache key and path did not move: every job hit the
store entry `main` had already saved.

## Findings

### I1. `## Reaches` says no test reads `preview.yml`; one does

- UNIT: the pull request body, `## Reaches`. TAG: Important.
- REQUIREMENT: `REVIEW.md` Order 2 and `CLAUDE.md` loop step 3 (the body lists what the change reaches: files, callers,
  tests); "Report honestly".
- REASON: the body states "`preview.yml` by no test", and this pull request changes `preview.yml`.
- EVIDENCE: `tests/scripts/preview.test.ts:129` does `readFileSync(new URL('../../.github/workflows/preview.yml', …))`
  and three tests under "the preview workflow" match its text (the environment block, the upload step, the summary and
  body lines). None of the matched lines is in the diff, and the tests passed in job `test` of both runs, so nothing is
  broken; the line is only wrong. The spec carries the same sentence.
- EXPECTED: `## Reaches` names `tests/scripts/preview.test.ts` as a reader of `preview.yml`, with what it reads and that
  it is unchanged and ran.
- FIX: edit the pull request body only. The spec's copy is corrected in pull request 2 when that file is next touched.

### I2. The body's evidence is still empty

- UNIT: the pull request body, `## Acceptance criteria` and `## Evidence`. TAG: Important.
- REQUIREMENT: the spec, "Its checks are its own CI runs, read from their logs and listed in the pull request body with
  run and job ids", and AC2 ("the body names one host job (`lint`) and one browser piece, each with its hit and its own
  key").
- REASON: every box is unticked and `## Evidence` reads "To be filled from this pull request's runs."
- EVIDENCE: the body at c418c4f, read 2026-12-08 11:28 UTC.
- EXPECTED: the boxes for AC1 to AC5, AC7, AC8 and AC11 ticked with the runs and jobs in the table above (cold run
  48048225683, warm run 48049193685, preview 48049193819; `lint` 147418249419; `browser 1 of 6` 147418249522;
  `browser 5 of 6` 147418249503); AC6 left open and said to be read after the merge.
- FIX: edit the pull request body only. No commit is needed, so the head stays c418c4f.

### N1. The version reader would take a hash suffix as part of the version

- UNIT: `.github/actions/setup-pnpm/action.yml`, step `version`. TAG: Nit.
- `packageManager` may carry a hash (`pnpm@10.34.9+sha512.…`, which Corepack writes). The `sed` would then hand
  `10.34.9+sha512.…` to npm and to the version check, and the step would fail. It fails loudly, and today's value has
  no hash. When the file is next touched, stop the capture at `+` as well as `"`.

### N2. No live-state file was kept

- UNIT: `docs/superpowers/live/`. TAG: Nit. The branch never carried `claude-project-thread-91cfms.md`. It would be
  deleted before this review anyway; noted for the builder's next job.

## Verdict

c418c4f FAIL: 2 important (I1, I2). Both are fixed by one edit of the pull request body; the code and both runs pass. I
recheck only the body, and a PASS will name the head it stands on.
