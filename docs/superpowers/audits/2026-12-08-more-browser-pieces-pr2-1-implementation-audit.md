# Implementation audit 1: more browser pieces, pull request 2 (10 pieces)

- Task: the one review of Framework #167 (queue row BP, pull request 2 of 3, lane 3), unit 4 of
  `docs/superpowers/specs/2026-12-08-more-browser-pieces-design.md`.
- Commit examined: fdd838d (branch `claude/project-thread-ocmyn9`, base `main` at 7985f8b), audited 2026-12-08T22:48Z.
- Next step: the builder quotes the verdict line on #167; after the merge it adds the merge queue and `main` runs to
  the body's table and reads AC11 on `main`.
- Open decisions: none of the reviewer's.

Reviewer: Fable 5.2, medium, the same session that reviewed pull request 1 (#166), as the plan says. `REVIEW.md` and
the spec were read from `main` (7985f8b). Lane 3 prompt: audit all of the work for completeness, consistency, cohesion
and harmony, within itself, against the spec and against the codebase; assume nothing; verify everything.

## Verdict

**fdd838d PASS**

No Important finding. One nit and three notes, below.

## Lane 3's four needs

| Need | Result | Evidence |
| --- | --- | --- |
| The plan's audit | PASS | `docs/superpowers/audits/2026-12-08-more-browser-pieces-2-plan-audit.md` on `main` (646fb13 PASS, merged in #165 at 033e5ed). |
| The owner's word | PASS | Read in the thread "Speed up CI with more browser shards": the member picked the card's first option at 2026-12-08T22:25:11Z, and the thread's reply names it "10 pieces". The body, `differences.json` and `owner-rules.md` all quote "10 pieces, filled smarter" with 22:25 UTC. The diff does that one change and nothing more. |
| Green CI | PASS | Listed under "CI at fdd838d". |
| The one review | this file | |

## What was checked, and how

| Criterion | Result | Evidence (at fdd838d; in a cloud container unless a CI job is named) |
| --- | --- | --- |
| AC6 one number, now 10 | PASS | `tests/ci-caches.test.ts` and `packages/tools/tests/lib/run-within.test.ts`: 23 pass. CI job `test` green. No test file is in the diff. |
| AC7 nothing else moves | PASS | `git diff origin/main fdd838d -- .github` touches `ci.yml` only, 11 lines each way: the top comment, the `browser` job's comment, name and matrix, `--pieces 10` in `select`, `browser-all`'s comment and its two `node` steps. No trigger, image, cache step, timeout, `needs`, `APPLIES` or other job. `node .claude/hooks/rules.mjs --check`: "No blank left", exit 0. CI job `rules` (kit match, rules length, hook tests) green. |
| AC8 no new flake | PASS | One full run so far, 48179395560. Summed over its twenty reports: 413 passed, 0 failed, 0 flaky, 107 skipped, the same four numbers as `main` run 48160638366 and #166's run 48175147992. Run attempt 1; nothing rerun. |
| AC9 faster, measured | PASS | Read from GitHub's jobs API myself: the run took 3:03 (22:43:22 to 22:46:25); the pieces' tests took 103, 95, 90, 89, 82, 82, 79, 79, 77 and 64 s; the longest wait for a runner was 7 s (piece 8); `main` run 48178721410 ended 22 s into it. Both aims met (under 125 s, under 3:40). The two six-piece rows also hold: 4:11 with 165 s, 4:17 with 171 s. One run is not a median: see the notes. |
| AC11 the gate is as honest | PASS | CI job `browser-all` printed "All 520 browser tests ran once across 10 pieces (20 reports)"; `gate` passed. I downloaded the ten artifacts and ran both calls as `ci.yml` now writes them: `check-browser-shards.ts --reports <folder> --pieces 10` exits 0 with that line, and with `--pieces 6` exits 1 naming the twelve files above 6; `browser-times.ts <out> --reports <folder> --pieces 10` records 85 pairs, so the step that only `main` runs works on a real ten-piece folder. All ten manifests are equal. |
| The Settings line and its kit entry | PASS | `CLAUDE.md` line 88 says 10; `differences.json` entry O5 drops the kit's line and adds this one, naming the card and its time; `rules.mjs --check` and CI `rules` pass. |
| The `this-repo` skill | PASS | The Sized runs lines match the code merged in #166: the replay on two workers, the sum filling kept when quicker, `browser-all` told the count. No "six" is left in `ci.yml`, the skills, `CLAUDE.md` or `scripts/` (searched). |
| `owner-rules.md` | PASS | One dated line for the 22:25 UTC answer. |
| Reaches | PASS | `ci.yml` is read by the two tests named; `CLAUDE.md` line 88 and `differences.json` by `kit-match` and `tests/ci-caches.test.ts`. All are in `## Reaches`. Graphify does not index `.github/` or `scripts/`. No exported symbol changes. |
| Rules | PASS | Both commits authored by McThayDT with a `Checked:` line and no co-author or session line. The body ends "Requested by **McThayDT**", carries the preview link and names its lane. Draft. Live-state file deleted. No product code, no test, no dependency. |
| Feature map | PASS | No journey added or changed. |

## CI at fdd838d

Every job ended green. Run 48179395560 (`ci`): plan, rules, private-names, commit-authors, lint, typecheck, test, build,
budgets, browser 1 to 10 of 10, browser-all, gate. Runs 48179395751 and 48180064865: commit-authors, private-names.
Run 48179395507: preview. None was red, so no log needed reading for a failure; `browser-all`'s log was read for AC11.

## Edge cases

- **Leaving mid-request:** no screen or request changes; the diff holds no product code. CI `gate` green. PASS.
- **Slow or failed network:** a piece whose report never arrives is now named and fails `browser-all`: ran the new call
  on a real folder with the wrong count, exit 1 with each file named. The times cache is read as before. PASS.
- **The smallest phone:** CI job `browser-all` of run 48179395560 counted all 520 tests once across the ten pieces;
  the longest pair, `[small-phone] look.spec.ts` (68 s), ran in it. PASS.
- **WebKit:** a cloud container has none. CI jobs `browser 1 of 10` to `browser 10 of 10` of run 48179395560 ran the
  `tablet` and `phone-webkit` pairs, and `browser-all` counted them. PASS.

## Nit (never blocks)

- **N1.** UNIT: `.github/workflows/ci.yml`, the `browser` job's comment. TAG: Nit. REASON: the rewrapped comment leaves
  one line about 150 columns wide where its neighbours stop near 120. EVIDENCE: the line ending "A list with nothing
  to run calls no Playwright and". EXPECTED: wrapped like the rest. FIX: that comment only, when `ci.yml` is next
  touched.

## Notes (not findings)

- **The first run was a quick one.** Its tests added up to 1,284 s, against 1,406 s and 1,456 s in the two runs
  measured for #166, so 103 s is the good end. Replaying each piece from its own report gives 101 s for the slowest,
  2% under the measured 103 s, so the model still holds at 10. Expect 100 to 125 s over more runs, as the body now
  says; the median of this pull request's merge queue run, the first `main` run and AC10's ten is where AC9 is judged.
- **Waiting for runners is not yet tested.** Only 22 s of this run overlapped another, and no piece waited more than
  7 s. The spec's worry (two full runs at once, 20 to 75 s of waiting) is still a model. AC10's read-back is where it
  shows; a builder's push landing on a `main` run is the case to watch.
- **The first `main` run after the merge is filled from six-piece times.** That is fine: the times are per pair, not
  per piece, and that run then saves its own `browser-times-v1-<commit>`. AC11's last line can only be read then.
