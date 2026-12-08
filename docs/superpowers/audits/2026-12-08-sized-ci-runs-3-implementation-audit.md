Current task: recheck of the fixes for audit 2, on #155 (sized CI runs, `ci.yml`, replaces #152) at e794050.
Last commit: this audit file, on `claude/project-thread-lr3n44` (with `main` 5fbc614 merged in).
Next step: confirm the final head in words, then AC5 after the builder marks the pull request ready.
Open decisions: none.

# Implementation audit 3: sized CI runs, `ci.yml` runs the browser tests a change reaches (the fixes)

e794050 PASS

Reviewer: Fable 5.2, medium, the same thread as audits 1 and 2. Reviewed 2026-12-08 17:01 UTC. Lane 3. This reads only
what changed since audit 2 (`e17dbe7 FAIL: 3 important`) and the new commit 34bda0c. No Important finding is left. AC5
cannot be read before the pull request is marked ready; it is the one thing still owed (below).

Audit all of your work for completeness, consistency, cohesion, and harmony, both within itself and relative to the spec
and relative to the codebase. Assume nothing. Verify everything. Investigate any incomplete implementations or incomplete
integrations. Do your best work.

Read, from `main` at 5fbc614: `REVIEW.md`. Read at e794050: the diff against `main` (6 files, 225 lines added, 18
removed), the three commits (791fbaa, 34bda0c, e794050), the pull request body. Read from GitHub: every job log of
`ci` run 48111291365, and the list of every workflow run at this head.

## The three findings of audit 2

- **I1, answered.** The selector and its test merged alone as #154 (5fbc614; audit
  `2026-12-08-sized-ci-runs-alone-1-implementation-audit.md`). This diff holds `ci.yml`, the `this-repo` skill, three
  notes (`owner-rules.md`, `queue.md`, the plan) and audit 2: no code and no test, so the `build` skill's line 50
  holds. `ci.yml` and the skill are byte-equal to e17dbe7, which audit 2 read in full with no finding
  (`git diff e17dbe7 e794050` is empty for both), and `main` changed nothing else they depend on since then but #154.
- **I2, answered.** The body's "Measured (AC9)" has the spec's six rows for run 48111291365 beside #145's, and says
  plainly "A full run is 1:58 over 3 minutes" and why (pieces packed by count, no `main` times yet). I checked the
  rows against GitHub: the run was created 16:52:16 and `gate` ended 16:57:14 (4:58); `lint` 28 s, `typecheck` 27 s,
  `test` 54 s, `build` 30 s; the slowest piece (4) ended 16:56:54, 20 s before the end; the piece logs give 1.7, 2.0,
  2.2, 3.0, 2.5 and 2.4 min with two workers and 18.8, 28.6 and 20.0 s alone. The body also names `browser-all`'s
  changed sparse checkout and the alone step's missing npm settings (audit 2's note and nit).
- **I3, answered** in #154's body, which carried the selector. This body's `## Reaches` says text search and names the
  two readers of `ci.yml`; both pass (below).

## New since audit 2: commit 34bda0c, the owner's answer

It changes notes only: one line in `owner-rules.md`, the SZ-read queue row, and the plan's AC9, AC10, one boundary and
the first line of "If the run is still over 3 minutes". The target becomes under 3 minutes for a small change; `main`,
the merge queue and a change that reaches nearly everything run in full and are measured, not held to it; the kit's
1-minute median is dropped.

- This loosens a criterion this pull request is judged by (AC9), so I read the source. The project chat has the
  owner's own message "Yes" at 2026-12-08 16:36:10 UTC, and the coordinator's relay to the builder at 16:36:14 says
  what it answered: under 3 minutes for a small change, the queue and `main` still run everything, drop the 1-minute
  aim. The `owner-rules.md` line says the same. It is the owner's change to the brief, not the builder's.
- No step of the build changes, and no check is removed: AC10 still reads the runs back and reports them as they are.
- Note for the coordinator, not a finding: the plan's text now differs from what plan audit 2 passed (8b21656), by
  these 16 lines. If the plan auditor is to see every change to an audited plan, this is the diff to send it.

## The criteria at e794050

| Criterion | Result | Evidence |
| --- | --- | --- |
| AC4 | PASS | `gate` success; `browser-all`: "All 520 browser tests ran once across 12 pieces. Mode all", why naming the skill and `ci.yml` |
| AC5 | owed | still a draft; the builder records it after marking ready and I confirm it in words |
| AC6 | PASS before the merge | all six pieces: `cores: 4`, `using 2 workers`; three alone steps: `using 1 worker`; `plan`: "Recorded times: miss". The save on `main` is after the merge |
| AC7 | PASS | one `ci` run at this head, attempt 1, green, a full run with two workers; #152's two runs are listed in the body with the flaky record |
| AC8 | PASS | `[tablet]` and `[phone-webkit]` test lines in every piece's log (177, 16, 30, 53, 21, 22); all 520 counted as run once |
| AC9 (as the owner changed it) | PASS | I2 above |
| AC11 | PASS | as audit 2; `ci.yml` is byte-equal to the file read there |

Ran at e794050: `bun test tests/scripts tests/ci-caches.test.ts tests/sized-runs.test.ts
packages/tools/tests/lib/run-within.test.ts`, 244 pass, 0 fail; `node .claude/hooks/rules.mjs --check`, "No blank
left."

Still open as a nit from audit 2: the alone step has no `npm_config_cache` or `npm_config_offline`; fix when a file
that uses npm goes on the `alone` list.

## Edge cases

- Leaving mid-request: no screen changes. In run 48111291365 the two `main`-only steps of `browser-all` did not run on
  the pull request, as in audit 2; the save itself is first seen after the merge (AC6). PASS for what can run before
  the merge.
- Slow or failed network: CI ran with a times cache miss: equal weights, all 520 tests. PASS.
- The smallest phone: `small-phone` tests ran in all six pieces of run 48111291365. PASS.
- WebKit: this container has none. CI jobs `browser 1 of 6` to `browser 6 of 6` of run 48111291365 ran the `tablet`
  and `phone-webkit` tests and `browser-all` counted them. PASS.

## CI at e794050

Every job ended; all green on the first attempt, so there was no failing log to read.

| Run | Job | Result |
| --- | --- | --- |
| ci 48111291365 | plan, rules, private-names, commit-authors | success, each |
| ci 48111291365 | lint, typecheck, test, build, budgets | success, each |
| ci 48111291365 | browser 1 of 6, 2 of 6, 3 of 6, 4 of 6, 5 of 6, 6 of 6 | success, each |
| ci 48111291365 | browser-all | success |
| ci 48111291365 | gate | success |
| preview 48111291132 | preview | success |
| commit-authors 48111291094 | commit-authors, private-names | success, each |
| commit-authors 48112772595 | commit-authors, private-names | success, each |

## Standing rules

The three commits are authored by McThayDT, each with a `Checked:` line and no co-author or session line. The body's
last line is "Requested by **McThayDT**" and it has the preview link line. No live-state file is in the diff.
