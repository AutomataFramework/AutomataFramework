Task: the plan audit of Framework #62 (the browser tests in 6 pieces), plan read from the pull request body at 303bddd.
Last commit: none of mine on the builder's branch; this file and the implementation audit are all this reviewer writes.
Next step: none for this audit. The implementation audit of the same head follows.
Open decisions: none.

# Browser tests in 6 pieces: plan audit 1

**303bddd PASS.** Auditor: Fable 5.2, medium. Written 2026-12-02 00:17 UTC.

Read from `main` 99e5727: `REVIEW.md`, `CLAUDE.md` (Risk, Settings), the `release` skill (Fast CI, Making CI fast,
Sized runs), `.github/workflows/ci.yml`. Read from GitHub: the body of #62, and the rules on `main`
(`gh api repos/AutomataFramework/AutomataFramework/rules/branches/main`).

## The plan against the rules

| Rule | Where | The plan | Holds |
|---|---|---|---|
| Browser tests run in 6 pieces | Settings; `release`, Fast CI | step 1: a 6-way matrix, `--shard=N/6` | yes |
| The pieces are shown to have run every file they were given | `release`, Making CI fast | step 2: `browser-all` fails unless every listed test ran exactly once | yes, and stricter (per test, not per file) |
| One aggregate gate, never skipped; a new job joins `needs` and APPLIES | `release`, Sized runs; the comment on `gate` | step 3 | yes |
| The required check on `main` is kept | `release`, Setup check | `gate` keeps its name; the rules on `main` require the one context `gate` | yes |
| The browser job runs in an image pinned by digest | `release`, Making CI fast | unchanged | yes |
| No test, check or job is rerun; no wider timeout; nothing checked less | `release`, Making CI fast | no retry, the 10 minute limit is kept, one check is added | yes |
| Shards are filled by the test times `main` records | `release`, Making CI fast | named as not done | no: see P1 |
| A CI workflow file is lane 3 | Risk | the body says lane 3 | yes |

The merge queue stays at one pull request at a time (`max_entries_to_build` 1): the owner's decision, not a finding.

## Is the approach sound

- `needs.browser.result` for a matrix job is `success` only when all 6 pieces pass, so `gate` needs no change for the
  pieces themselves. A failed piece leaves `browser-all` skipped, which `gate` reads as not passed (it applies, so
  only `success` is good).
- With no `playwright.config.ts`, `browser` is skipped and so is `browser-all` (same condition, and it needs
  `browser`), and `gate` wants both skipped. Docs-only runs the same.
- The list comes from the same checkout, image and config as the runs, in piece 1, so the list and the pieces cannot
  describe different trees.
- The criteria are observable by a program: the job names, the `browser-all` sentence, the `gate` log and the unit
  test.

## Findings

**P1. UNIT:** `.github/workflows/ci.yml`, job `browser`. **TAG:** Pre-existing. **REQUIREMENT:** `release`, Making CI
fast: "Shards are filled by the test times `main` records". **REASON:** the pieces are filled by Playwright's own
split, by count. **EVIDENCE:** the body's "Not done" line; on run 46776553353 the pieces took 67 to 149 seconds.
**EXPECTED:** pieces of about equal time, from the times `main` records. **FIX:** its own queue item (a recorded
times file and a split step); it touches only `ci.yml` and a new script. `main` had no time-filled pieces before this
change either, and this change brings the count and the every-test proof, so it does not block.

## Verdict

**303bddd PASS** (the plan). One Pre-existing finding for the queue.
