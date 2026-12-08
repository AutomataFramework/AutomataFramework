# Implementation audit 1: more browser pieces, pull request 1 (the replay filling)

- Task: the one review of Framework #166 (queue row BP, pull request 1 of 3, lane 2), units 1 to 3 of
  `docs/superpowers/specs/2026-12-08-more-browser-pieces-design.md`.
- Commit examined: cf9f249 (branch `claude/project-thread-ocmyn9`, base `main` at 40dc0b4), audited 2026-12-08T22:28Z.
- Next step: the builder quotes the verdict line on #166 and merges on green; nothing to fix first.
- Open decisions: none of the reviewer's.

Reviewer: Fable 5.2, medium, a fresh session. `REVIEW.md` and the spec were read from `main` (40dc0b4).

## Verdict

**cf9f249 PASS**

No Important finding. Three nits and two notes for pull request 2, below.

## What was checked, and how

| Criterion | Result | Evidence (all at cf9f249, in a cloud container unless a CI job is named) |
| --- | --- | --- |
| AC1 the estimate is the replay | PASS | `tests/scripts/select-browser-tests.test.ts`, the seven AC1 tests: 76 s, 98 s both ways, time + 8 s, alone after one more 8 s, empty 0, a pair missing from the order. Read against `estimate`: worker i is free at (i + 1) × 8 s, each pair goes to the worker free first, the alone pairs add 8 s and their sum. |
| AC2 never worse, the same everywhere | PASS | 240 seeded rounds over 1 to 12 pieces: every pair once, highest estimate at or below `packBySum`'s, reversed input gives the same pieces; the median test. No new dependency (`package.json` and the lockfile are not in the diff). |
| AC3 better on real times | PASS | Rebuilt the fixture myself from the six saved artifact zips of run 48160638366 with `browser-times.ts --reports <folder> --pieces 6`: byte for byte the committed file (85 pairs). Recomputed the table with my own script, in the order of that run's `list.json`: 6 pieces 141 against 156 s, 8: 112 against 148, 10: 99 against 133, 12: 86 against 119, 16: 86 against 89. The body's table holds. |
| AC4 the model is true enough | PASS | Replayed each piece of run 48160638366 from its own report: 153, 175, 133, 144, 116, 152 s. Step times read from GitHub's jobs API: 154, 179, 136, 149, 118, 159 s. Slowest piece 2% off (limit 25%). |
| AC5 `browser-all` cannot be fooled by a count | PASS | The unit cases, and the real script on the real twelve reports: `--pieces 6` prints "All 520 browser tests ran once across 6 pieces (12 reports)" and exits 0; `--pieces 10` names the twelve missing files, exit 1; `--pieces 5` names the three piece-6 files, exit 1. Old tests unchanged in the diff. |
| AC6 one number | PASS | In a scratch copy: Settings line at 10 gives 3 of 17 failing (matrix and name, selector call, `browser-all` files); `--workers=3` on the tests step gives 2 failing. As the body says. |
| The order is Playwright's | PASS | Start times in piece 2's report of run 48175147992: eleven `small-phone` pairs, then two `tablet`, then two `phone-webkit`, files by path within each. `list.json`'s order through `reportPairs` is the same on both runs. |
| The old calls still work | PASS | `browser-times.ts <out> <piece.json>...` run with node on real reports; `ci.yml` is not in the diff and its `browser-all` job passed in run 48175147992. `browser-all`'s sparse checkout holds both files `browser-times.ts` now needs. |
| Reaches | PASS | Graphify does not index `scripts/`, so read from the files: the three scripts are named only by `ci.yml`, their three tests, `tests/ci-caches.test.ts`, `tests/sized-runs.test.ts` and the `this-repo` skill. All are in `## Reaches`. `pack`, `gather` and `reportPairs` only gained optional arguments. The five test files: 122 pass. |
| Changed existing tests | PASS | The two named in the body were read first. Pointing the old sum property at `packBySum` is right: it is the sum filling's property, and that filling is still exported and still `pack`'s fallback. The `browser-all` test accepts both calls and still fails on a wrong count (shown above). |
| Rules | PASS | Both commits authored by McThayDT, each with a `Checked:` line, no co-author or session line. Body ends "Requested by **McThayDT**". Live-state file deleted. No workflow, `CLAUDE.md`, skill or hook file in the diff, so lane 2 is right. The preview link line is there. |
| Feature map | PASS | No journey added or changed; `docs/superpowers/features.md` is not in the diff. |

## CI at cf9f249

Every job ended green. Run 48175147992 (`ci`): plan, rules, private-names, commit-authors, lint, typecheck, test, build,
budgets, browser 1 to 6 of 6, browser-all, gate. Run 48175147848: commit-authors, private-names. Run 48176250699:
commit-authors, private-names. Run 48175147855: preview. None was red, so no log needed reading.

## Edge cases

- **Leaving mid-request:** no screen or request changes. The scripts write only their own output files. PASS (the diff
  holds no product code; CI `gate` green).
- **Slow or failed network:** a missing times cache gives equal weights and the same tests (the existing `gather` and
  `pack` tests, run above, 122 pass). A piece report that never arrived is now named by `--reports`: ran the script on
  a folder short of files, exit 1 with each file named. PASS.
- **The smallest phone:** `small-phone` pairs are packed like the rest; CI job `browser-all` of run 48175147992 counted
  all 520 tests run once with the new filling. PASS.
- **WebKit:** a cloud container has none. CI jobs `browser 1 of 6` to `browser 6 of 6` of run 48175147992 ran the
  `tablet` and `phone-webkit` pairs, and `browser-all` counted them. PASS.

## The builder's note: the 188 s slowest piece

Weighed, and it does not block. What I measured:

- Between the fixture run and #166's own run, pairs over 5 s moved by 18% (standard deviation of the ratio, 61 pairs),
  from 0.55 to 1.45 times. `[phone-webkit] look.spec.ts` went 68 to 93 s and `[tablet] newcomer.spec.ts` 46 to 62 s,
  and both happened to sit in piece 2.
- The filling is not fooled more than the old one by this. Packed on one run's times and judged on the other's, by
  the estimate:

| Pieces | Replay, packed on fixture, judged on #166's run | Sum, same | Replay, the other way round | Sum, same |
| --- | --- | --- | --- | --- |
| 6 | 170 s | 167 s | 160 s | 172 s |
| 8 | 134 s | 177 s | 121 s | 135 s |
| 10 | 125 s | 145 s | 99 s | 140 s |
| 12 | 110 s | 148 s | 88 s | 110 s |

- With that 18% noise drawn 2,000 times over the fixture: at 6 pieces the replay's slowest piece averages 156 s against
  164 s and is the quicker one in 86% of draws; at 10 pieces 109 s against 135 s, quicker in every draw.
- So at 6 pieces the gain is real but about the size of one run's noise, as the builder says, and at 10 it is not. No
  criterion of pull request 1 promises a measured gain at 6: AC3 is on the model and AC4 on the model's truth, and
  both hold. Nothing here was tuned after the fact.

## Nits (never block)

- **N1.** UNIT: `scripts/check-browser-shards.ts` `checkFolder`. TAG: Nit. REQUIREMENT: decision 3, "fails, naming it".
  REASON: a reports folder that does not exist ends in a raw `ENOENT` stack from `readdirSync`, not a named gap.
  EVIDENCE: `node scripts/check-browser-shards.ts --reports /tmp/nope --pieces 6`. It still exits 1, so the gate is
  safe. EXPECTED: one line, "the reports folder <name> is missing". FIX: return after the missing-file gaps when the
  folder is absent; that file and its test only.
- **N2.** UNIT: `scripts/select-browser-tests.ts` `estimate`. TAG: Nit. REASON: the model charges each worker's start
  once, but Playwright starts fresh workers for each project (piece 2 of run 48175147992 used worker indexes 0 to 7).
  EVIDENCE: the model reads 1 to 5% under the measured time on all twelve pieces of both runs, never over. EXPECTED:
  nothing now; it is inside AC4's limit. FIX: only if a later reading drifts, a start per project in `estimate`.
- **N3.** UNIT: the pull request body, "Unit 1". TAG: Nit. REASON: "at 10 pieces about 99 s for the slowest" reads as
  a forecast; it is the estimate on the very times it was packed from. EVIDENCE: the table above (125 s on another
  run's times). EXPECTED: say 100 to 125 s. FIX: one line of the body.

## Notes for pull request 2 (not findings)

- AC9 aims at "the slowest piece's tests under 125 s". On #166's real times the 10-piece filling packed from the
  fixture comes out at 125 s by the estimate, and the model reads a few percent low. Expect single runs a little over
  that line; judge AC9 on the median of pull request 2's runs, as "a target with a fallback" already allows.
- Unit 3's reading (the next `main` run's slowest piece against 160 s) can miss on a single run for the same reason:
  the noise run above puts the 90th centile at 164 s before the model's few percent. One miss there is noise, not a
  fault in the filling.
