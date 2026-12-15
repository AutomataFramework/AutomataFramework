b79db5b PASS

- Task: the one review of #215 (cached browsers, lane 3), Fable 5.2, medium; rechecked at b79db5b.
- Last commit: this file only, on `claude/project-thread-9v07cg`.
- Next step: the builder cherry-picks this file; nothing to fix before the merge.
- Open decisions: none.

# Cached browsers, implementation audit 1

Judged: #215 at 49738dc (`49738dcbff2cda419d091db8b986e16ed59fa30b`), 11 files, against
`docs/superpowers/specs/2026-12-15-cached-browsers-design.md`, `REVIEW.md` and the feature map from `main` (f8dbce7).
Written 2026-12-15 22:14 UTC. 0 Important, 3 Nits, 0 Pre-existing.

The owner's words that shape this review: 19:57 UTC "Yes, change both lines" (the two `release` lines), 21:55 UTC
"Switch to the cached browsers" (the ten mid-animation picture differences are accepted, so AC1 is not reopened),
22:01 UTC "yes 1 pr, this should've been finished hours ago" (workflow files and their pin tests in one pull request,
so the spec's three-pull-request split in AC8 does not apply).

## CI at 49738dc

Every job ended before this verdict; none is red, so no failure log was there to read.

| Run | Job | Result |
|---|---|---|
| ci 49658857821 | rules, commit-authors, plan, private-names, budgets | success |
| ci 49658857821 | lint (with knip), typecheck, test, build | success |
| ci 49658857821 | browser 1 to 10 of 10 | success, all ten |
| ci 49658857821 | browser-all | success: "All 1185 browser tests ran once across 10 pieces (20 reports)", mode all |
| ci 49658857821 | gate | success |
| preview 49658857818 | preview | success |
| 49658857939, 49659026906 | commit-authors, private-names | success |

## Acceptance criteria

- AC1, same pictures: not rechecked; the owner chose to switch at 21:55 UTC with the ten differences shown.
- AC2, no image: PASS. `ci.yml` at 49738dc has no `container:` and no `mcr.microsoft.com` (grep over `.github`, and the
  pin); `browser` runs on `ubuntu-24.04`; the other jobs keep `ubuntu-latest`. `pictures-compare.yml` and the
  live-state file are gone from the diff.
- AC3, warm run: PASS at this head. Piece 1 (job 152951779642), runner image `20261129.29.1`: "Cache restored from
  key: playwright-browsers-Linux-v1-1.65.1", "Cache restored from key:
  playwright-packages-ubuntu24-20261129.29.1-v1-1.65.1", the install and both save steps `outcome=skipped`, "Saved
  packages: 228", `dpkg -i` real 0m23.063s. The other nine pieces passed; their logs were not read line by line.
- AC4, warm setup: PASS at this head. Job start to the pick-the-tests step, pieces 1 to 10: 72, 44, 45, 74, 43, 78,
  44, 46, 45, 43 s. Median 45 s (limit 51), most 78 s (limit 90). Three pieces sit above 70 s; see N3.
- AC5, cold run: taken from the body (pictures-compare run 49642738923, deleted workflow). Not rechecked: no cold
  10-piece run exists yet. `main`'s first push run after the merge is that run (AC9).
- AC6, only Playwright's browsers: PASS. The action removes `/opt/google/chrome` and fails if
  `/opt/google/chrome/chrome` is left; `open.ts` tries `channel: 'chrome'`, which is that path on Linux. Piece 1 logs
  "Only Playwright's browsers: chromium-1255 ...".
- AC7, every test once: PASS, 1185, the count the body gives for `main` f8dbce7.
- AC8, pins red first: the split is set aside by the owner (22:01 UTC). The red-first part holds: in a scratch copy of
  49738dc, `bun test tests/ci-caches.test.ts` gives 26 pass; with the image line, `ubuntu-latest`, `where:` and the
  old npm path put back in `ci.yml`, the setup step taken out and the action removed, the new pins fail one by one
  (container, runner name, setup step, `where`; the run's output was cut after those four). The two removed pins and
  the reworded 15-minute pin are named in the body with why. `REVIEW.md` lesson "a new or changed check names the
  change that turned it red": met (`main` 891def4, 8 fail).
- AC9: after the merge, by its own words. Not judged.
- AC10, the words: PASS. `release`'s two lines and the `differences.json` entry are the spec's text, word for word;
  `this-repo` has the line; the config comment and the flaky record's `Closed:` line are there; `rules` (the hooks'
  tests, kit match and rules length) passed in CI.
- AC11: PASS in CI at this head. Every `uses:` in the new action is pinned to a 40-character commit.

## Reaches (Graphify, index e97413a)

No exported symbol changes. `graphify_file_neighbors` on `packages/tools/src/features/browser/open.ts` gives
`commands/smooth.ts`, `commands/shot.ts` and `tests/lib/built-game.ts`, as the body lists. Readers of the workflow and
action files by text search at 49738dc: `tests/ci-caches.test.ts` (changed), `packages/tools/tests/lib/run-within.ts`
and its test (the job's 15 is still the first `timeout-minutes` after `browser:`; `test` passed),
`scripts/select-browser-tests.ts` and its test (not changed; a workflow change runs everything, and it did). Nothing
left out.

## Edge cases

No product code changes; each line names what ran on the new setup.

- Leaving mid-request: PASS. The journeys ran unchanged, 1185 tests in run 49658857821. For the cache itself (a save
  cut off by a newer push) nothing ran and nothing can be made to run on purpose; the way back is the `v1` in both
  keys, pinned by "neither cache key falls back to another entry".
- Slow or failed network: PASS for the product (`debug-window.spec.ts:231`, "a slow network", listed on `small-phone`
  and `computer` in piece 1's run). For CI: warm, nothing comes from outside GitHub (AC3); a stalled cold download is
  bounded by the step's 5 minutes and the 2-minute restore limit, both pinned. No run shows a stall, as the spec says.
- The smallest phone: PASS, `small-phone` ran in the pieces (piece 1's list).
- WebKit: PASS, `tablet` and `phone-webkit` ran on the plain runner from the saved packages (373 such lines in piece
  1's log; all ten pieces green).

## Findings

UNIT: `.github/actions/setup-browsers/action.yml`, last step. TAG: Nit (N1). REQUIREMENT: the step's own guard.
REASON: `if fc-list | grep -qiE 'dejavu|lato'` runs under `pipefail`; `grep -q` leaves at its first match, and if
`fc-list` is still writing it dies of a closed pipe, the pipeline reads as failed and the guard stays quiet with the
fonts still there. EVIDENCE: the line, under `set -euo pipefail`. EXPECTED: the guard fails whenever a match exists.
FIX: read the list into a variable first, then match it; that file only.

UNIT: `docs/superpowers/owner-rules.md`, the 22:01 UTC line. TAG: Nit (N2). REQUIREMENT: owner instructions are
written as given. REASON: the line ends "no further picture comparison", which the quoted words ("yes 1 pr, this
should've been finished hours ago") do not say. EVIDENCE: the line against the owner's message. EXPECTED: the line
holds what the owner said, or names the question that carried the rest. FIX: the coordinator checks it against the
question asked and trims or sources those four words; that file only.

UNIT: the body's AC4. TAG: Nit (N3). REQUIREMENT: AC4's limits. REASON: at this head three pieces took 72 to 78 s to
reach the tests (the body's run had 62 s at most); inside the limit of 90, but with less room than the body shows.
EVIDENCE: the job times above. EXPECTED: the first `main` runs are read with AC9 and the numbers reported as they
are. FIX: none in this pull request.

## Verdict

PASS at 49738dc. Nothing blocks the merge.

## Recheck at b79db5b

Old line 1: `49738dc PASS`. Written 2026-12-15 22:24 UTC. Only the two commits after 49738dc were read.

- 41fee83: this audit file, byte-equal to 0b2e264, McThayDT as author and committer.
- b79db5b: one line of `docs/superpowers/owner-rules.md`. The 22:01 UTC line now ends at "overriding `build`'s split
  for this change only.", so N2 is closed. Nothing else moved.
- CI at b79db5b (`b79db5bd4db978c83609df171d4e4bb6b02ee47a`), every job ended, all success: ci 49661015329 (rules,
  plan, commit-authors, private-names, budgets, lint, typecheck, test, build, browser 1 to 10 of 10, browser-all,
  gate), preview 49661015399, commit-authors 49661015422; all 24 check runs at this commit read success.
- 0 Important. N1 and N3 stay carried.
