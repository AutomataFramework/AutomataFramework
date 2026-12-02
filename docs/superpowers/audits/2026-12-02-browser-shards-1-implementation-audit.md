Task: the one review of Framework #62 (the browser tests in 6 pieces) at 303bddd, lane 3.
Last commit: none of mine on the builder's branch; this file and the plan audit are all this reviewer writes.
Next step: none for this reviewer unless a fix is sent back. The builder marks ready and queues the merge.
Open decisions: none.

# Browser tests in 6 pieces: implementation audit 1

**303bddd PASS.** Reviewer: Fable 5.2, medium. Written 2026-12-02 00:17 UTC.

Read: `REVIEW.md` and the `release` skill from `main` 99e5727; the body of #62; `git diff origin/main...303bddd`
(3 files: `.github/workflows/ci.yml`, `scripts/check-browser-shards.ts`, `tests/scripts/check-browser-shards.test.ts`);
the whole workflow at 303bddd. `main` moved from the base 7c74fdd to 99e5727 by `docs/superpowers/queue.md` only.

## Acceptance criteria

| # | Criterion | Evidence | Met |
|---|---|---|---|
| 1 | Six `browser N of 6` jobs green; `browser-all` green with the sentence | run 46776553353 on 303bddd: the 6 check runs are `success`; the `browser-all` log says "All 152 browser tests ran once across 6 pieces." | yes |
| 2 | `gate` green and lists `browser-all` as ok | the `gate` log: "ok  browser-all: applies, success", 11 jobs ok, none unknown | yes |
| 3 | The longest piece well under 6.4 minutes | check run times: 67, 105, 149, 119, 119 and 131 seconds; `plan` start to `gate` end 2 minutes 59 seconds | yes |
| 4 | The unit test fails on a missing, unrun, doubled or unlisted test and an empty list | `bun test tests/scripts/check-browser-shards.test.ts` at 303bddd: 7 pass, 0 fail | yes |

## The merge queue

The rules on `main` require one context, `gate`, and the queue merges with a merge commit, one entry at a time. The
job is still named `gate`; the matrix only names the pieces `browser N of 6`, which no rule reads. The workflow still
lists `merge_group`. `gate` knows `browser-all` in both `needs` and APPLIES, with the condition `browser` has, so a
docs-only run and a run with no Playwright config still want both skipped. The queue is not broken.

## Is the once-each check sound

Checked on the real reports of run 46776553353 (the 6 artifacts, downloaded), with my own reader, not the script:

- The list holds 152 tests (101 small-phone, 21 phone-webkit, 15 tablet, 15 computer, 21 files), and 152 different
  keys of title, project, file and line: no two tests share a key today.
- The pieces hold 28, 32, 31, 19, 20 and 22 tests, 152 in all, each in exactly one piece, none missing, none extra.
  Playwright's own totals agree (147 passed, 5 skipped, 0 failed, 0 flaky, no test with a second result).
- 51 of the 152 spec ids differ between the list and the pieces, so matching by id would have been wrong; the
  builder's change to match by name (fe6f31a) is right and has its own test.

The script itself, `node scripts/check-browser-shards.ts` at 303bddd, on the same reports:

| Input | Result |
|---|---|
| the list and the 6 pieces | "All 152 browser tests ran once across 6 pieces.", exit 0 |
| one test taken out of piece 3 | names it as "did not run", exit 1 |
| piece 1 given twice | 28 lines of "ran in 2 pieces", exit 1 |
| piece 6 left out | "22 browser tests did not run exactly once.", exit 1 |
| a report file that is not there | throws, exit 1 |

A piece whose test step fails uploads nothing, so `browser-all` is skipped and `gate` fails. An upload with no files
is an error. It fails closed everywhere I pushed it.

## Reaches

Graphify (index 99e5727): `playwright.config.ts` has no code neighbours; `findGaps` is new, so not in the index. Its
only caller is the new test (`git grep`). `Report` is used by the same test. The body's `## Reaches` is complete.
The feature map is untouched: no journey or journey test changes.

## Standing rules

- 6 pieces: Settings says 6, the matrix has 6, the script is given 6 report names.
- Every action is pinned to a commit, the image by digest; `permissions` stays `contents: read`.
- No retry, no wider timeout, no skipped test added. The 5 skipped tests were skipped before this change.
- The 3 commits are by McThayDT, each with a `Checked:` line and no attribution line; the body ends with
  "Requested by **McThayDT**"; the live-state file is gone.

## Findings

No Important finding.

**N1. UNIT:** `scripts/check-browser-shards.ts`, `tests`. **TAG:** Nit. **REQUIREMENT:** the plan, step 2 (every
listed test ran exactly once). **REASON:** the key leaves out the `describe` names, so two tests made by one loop
(same title, project, file and line) become one; one of them not running would then pass unseen. **EVIDENCE:**
`found.set(name, …)` overwrites; today 152 tests give 152 keys, so nothing is hidden now. **EXPECTED:** two listed
tests with one key fail the check. **FIX:** in `findGaps`, a gap when the list repeats a key, with one test; only the
script and its test.

**N2. UNIT:** the body of #62. **TAG:** Nit. **REQUIREMENT:** Report honestly. **REASON:** criteria 1 to 3 are met but
unticked, and the body says "6 pass" where the test now has 7. **EVIDENCE:** the table above. **EXPECTED:** the body
matches the head. **FIX:** tick the three boxes and write 7; the body only, last line kept.

**N3. UNIT:** `.github/workflows/ci.yml`, job `browser`. **TAG:** Nit. **REQUIREMENT:** none broken (a draft's run
stops at the first failure by rule). **REASON:** the matrix cancels the other pieces at the first failed one, so a
ready pull request with failures in two pieces learns of the second only after fixing the first. **EVIDENCE:** no
`fail-fast` key, so it is true. **EXPECTED:** the builder's choice, said in the comment. **FIX:** `fail-fast: false`
or one comment line; `ci.yml` only.

**P1.** Pre-existing, from the plan audit: the pieces are not filled by the times `main` records (`release`). Queue.

## Verdict

**303bddd PASS.** 0 Important, 3 Nits, 1 Pre-existing.
