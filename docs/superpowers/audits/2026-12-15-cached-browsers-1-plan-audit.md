7082384 PASS
Task: plan audit of draft Framework #213, spec `docs/superpowers/specs/2026-12-15-cached-browsers-design.md`, lane 3.
Last commit: 7082384 (the pull request's head, branch claude/project-thread-vf13yg), rechecked 2026-12-15 20:02 UTC.
Next step: none for this auditor; the plan thread deletes its live-state file and merges.
Open decisions: none (D1 answered 19:57 UTC, "Yes, change both lines").

## Recheck at 7082384

Old line 1: `0ca9ce1 FAIL: 2 important`. Read only the fix diff, `git diff 722f8c4 7082384` (722f8c4 is this audit
cherry-picked onto 0ca9ce1): the spec and the live-state file.

- I1: fixed. Plan, AC8 and units 3 to 8 now make three pull requests. B holds `ci.yml`, both actions, the compare
  workflow, the rules, `differences.json` and the docs, with no test and no `playwright.config.ts`. A (tests only)
  takes out exactly the two pins B breaks, each one named. C (tests only) holds the new pins, seen red on `main`
  before B merges, plus the 15-minute wording and the config comment. No pull request changes a workflow file and a
  test together. At most three are open at once.
- I2: fixed. Unit 2 runs `--reporter=list,json` and keeps the report. `compare` reads `image/png` `body` attachments
  from it, named by profile, file, title and name, numbered where a name repeats. It fails if any of the four
  attaching journeys has no steady attachment. AC1 gives the counts for files and attachments apart.
- N1 to N5: carried (unit 1's steps 1 and 3 and its first-run checks, Boundaries, the `this-repo` line). N6: said.
- New nits, none blocking:
  - R1. Boundaries says A merges "just before B". But B's CI can only go green, and B can only be reviewed, after A
    is merged and `main` is merged into B (unit 3 says so itself). The window with fewer pins is therefore B's review
    and CI time, not one merge. Say that.
  - R2. AC9 counts "C's first run" as the next pull request that hits both entries. C opens after A, which can be
    before B merges, and then its first run is before `main` holds the entries. Say "C's first run after B merges".

# Plan audit 1: cached Playwright browsers, no image

Auditor: Opus 5.5, medium. Commit examined: `0ca9ce1` (first read at `5db3a6e`; `0ca9ce1` only records D1 as
answered). The plan is on `main` 026f982; `main` is now 5bdd393, and `git diff 026f982 origin/main` over `.github`, `tests`, `playwright.config.ts` and `packages/tools/src/features/browser`
is empty, so the spec's facts still hold. Read: the spec, `REVIEW.md` and `build`/`release`/`this-repo` from the
checkout, `docs/superpowers/owner-rules.md`, the flaky record, `.github/workflows/ci.yml`,
`.github/actions/setup-pnpm/action.yml`, `tests/ci-caches.test.ts`, `packages/tools/tests/lib/run-within.test.ts`,
`packages/tools/src/features/browser/open.ts`, `packages/tools/tests/lib/built-game.ts`, `playwright.config.ts`, every
`screenshot(` in the shell journeys, Playwright 1.65.1's `lib/util.js`, and #212's files and plan audit on GitHub.
Graphify (index at 5bdd393): `graphify_tests_for open.ts` (smooth.spec via `hasGraphicsChip`; built-game weak),
`graphify_file_neighbors tests/ci-caches.test.ts` (imports only `select-browser-tests.ts`; it reads `ci.yml` by file,
which Graphify cannot see, so a text search found the readers).

Audit all of your work for completeness, consistency, cohesion, and harmony, both within itself and relative to the
spec and relative to the codebase. Assume nothing. Verify everything.

## What holds

- The evidence matches the flaky record and #212's audit (three stalled pulls; median pull 25.5 s; setup median 41 s).
- Decisions 1, 3, 4, 6 and 7 are sound and as small as the outcome allows. Pinning `ubuntu-24.04` matches `noble`;
  two entries (browsers by Playwright version, packages by runner image) is the right split; keeping the word `host`
  in setup-pnpm's key keeps today's entries hitting, and `preview.yml` already uses the default (no `where`).
- One Playwright version in the repo today: `@playwright/test` 1.65.1 (root), `playwright-core` 1.65.1 (tools, art),
  one `playwright-core@1.65.1` in the lockfile. So one browser entry serves the tests and `open.ts`.
- `run-within.test.ts` reads the first `timeout-minutes` after `\n  browser:`; the job's own line sits above every
  step, so the new step's 5 cannot be read in its place. The spec says so.
- The fallback (same image on GitHub's registry) and the stop rules (three tries, no apt in every piece) are honest.

## Rulings on the three points asked

**(1) Pins in `tests/ci-caches.test.ts` changing in the same pull request as `ci.yml`.** Not allowed as planned: see
I1. `build` says CI workflow files change "only in a pull request that changes no product code and no tests", and
`ci-caches.test.ts` is a test (the spec says so itself). No line in `build`, `release` or `REVIEW.md` excepts a test
that only reads `ci.yml`, and an auditor cannot grant one. #212 has the same shape (`ci.yml`, `ci-caches.test.ts` and
`run-within.ts` in one pull request) and its plan audit did not rule on it; that is a second problem, reported to the
coordinator, not judged here. The rule can be met without a card and without a red `main`: three pull requests (I1).
The kit could say how a workflow's own pin tests move with it; that is a kit question, upstream.

**(2) Removing the runner's Chrome.** Sound; keep it. `open.ts` tries `AUTOMATA_CHROMIUM`, then `channel: 'chrome'`,
then Playwright's Chromium; on Linux Playwright's `chrome` channel looks only at `/opt/google/chrome/chrome`, which the
container lacks and the runner has. Removing that folder makes the runner take today's path with no product change
(an env switch in `open.ts` would be product code in a CI change, and `AUTOMATA_CHROMIUM` would reach the WebKit
profiles, as the spec found). Nothing else in the job opens Chrome: `built-game.ts` `hasGraphicsChip` and every
Playwright project launch Playwright's own builds. AC6's "fails if it still exists" makes it a check that fails by
itself. Edge, Chromium and chromedriver on the runner are not reached by any `channel` the repo names.

**(3) System packages as `.deb` files keyed by `ImageOS`-`ImageVersion`.** Sound; keep it. The saved set is what apt
resolved against that image's installed libraries, so the image version belongs in the key; `dpkg -i` of the whole
set exits non-zero on a missing dependency, so a wrong entry goes red by name, and `v1` drops it. N1 to N3 are what to
measure and say, none blocks.

## Findings

### I1. Important: the plan puts `ci.yml` and the test that pins it in one pull request

UNIT: "Plan" (units 3 and 4, one pull request), AC8, Boundaries' "the build is one pull request".
TAG: Important. REQUIREMENT: `build`, "A change does not quietly edit its own check": "CI workflow files, `CLAUDE.md`,
`REVIEW.md` and the shared skills change only in a pull request that changes no product code and no tests."
REASON: unit 3 changes `tests/ci-caches.test.ts` and unit 4 changes `ci.yml` in the same pull request; unit 4 also
changes `playwright.config.ts` (test config).
EVIDENCE: spec lines 189-199 (one builder, one pull request, units 3 and 4); "Second problems" item 2 names the clash.
Today's pins that the new `ci.yml` breaks: `ci-caches.test.ts:59-61` (`where: playwright`) and `:85`
(`npm_config_cache: /github/home/.npm-journey`), so `ci.yml` cannot land alone either.
EXPECTED: every pull request that changes a workflow file changes no test; the new pins are still written first and
seen red.
FIX: rewrite "Plan" and AC8 as three pull requests, at most three open at once (Settings):
- PR A (tests only, lane 1, merges on green): delete the two pins above, each named in the body with why ("the
  container goes in PR B"). Opened only once AC1 has passed (D1 is answered), and merged just before PR B, so the
  window with fewer pins is one merge long.
- PR B (lane 3: `ci.yml`, both actions, the compare workflow until deleted, `release`, `this-repo`,
  `differences.json`, the flaky record): no test, no `playwright.config.ts`. Its review and AC1 to AC7 as now.
- PR C (tests only, lane 1): the new pins of AC8, written first and seen failing on `main`'s `ci.yml` before PR B
  merges (run in a copy, the run named in the body with its commit), then merged after PR B on green; the 15-minute
  test's wording and `playwright.config.ts`'s comment go here. AC9 reads `main` after PR C.
Files: the spec only. Budget line: say the extra hour.

### I2. Important: the side-by-side run would not see most of the pictures it names

UNIT: Unit 2 ("upload every `.png` under `test-results/`"), AC1.
TAG: Important. REQUIREMENT: the Outcome ("the pictures the tests take are the same"), AC1, `build`'s Old-versus-new.
REASON: four of the seven journeys unit 2 lists take their pictures only as in-memory attachments
(`test.info().attach(name, { body })`), and Playwright writes a `body` attachment to no file. Only `look`, `languages`
and `small-screens` save `.png` files under `test-results/` (`info.outputPath`). The compare would pass with
`palettes`, `letters`, `save-cards` and `touch-forgiving` never compared, and nothing would say so.
EVIDENCE: `palettes.spec.ts:130,149`, `letters.spec.ts:60`, `save-cards.spec.ts:158,349,405,413`,
`touch-forgiving.spec.ts:221,232,313,328` all use `attach(..., { body })`; `look.spec.ts:184`,
`languages.spec.ts:74-75`, `small-screens.spec.ts:53-54` use `page.screenshot({ path: info.outputPath(...) })`.
`node_modules/.pnpm/playwright@1.65.1/.../lib/util.js:237-239` (`normalizeAndSaveAttachment`): with `body`, it
returns `{ name, contentType, body }` and writes nothing; only `path` attachments are copied under the output folder.
EXPECTED: every picture each listed journey takes is in the compare, and the counts say how many came from each.
FIX: in unit 2, each job also runs with `--reporter=json` and keeps the report; `compare` takes both the `.png` files
under `test-results/` and every `image/png` attachment with a `body` in the report, named by project, file, test
title and attachment name (in order, for repeated names), and AC1's counts are given per source. Or, smaller, drop
the four journeys from the list and from the Outcome's claim, saying which pictures were not compared. Files: the
spec only.

### Nits

- N1. `dpkg -i` runs every package's triggers; on GitHub's Ubuntu images `man-db` is a known slow one. AC4 (51 s)
  holds the line; say in unit 1's first-run checks to time the `dpkg` step, and if it is slow, turn off `man-db`'s
  auto-update in the setup step only.
- N2. A new runner image rolls out over days, so pieces of one run can carry different `ImageVersion`s and some go
  cold. Bounded by the 5 minutes; say it in Boundaries.
- N3. `.deb` files copied from `/var/cache/apt/archives` with `sudo` stay owned by root; copy them as the runner user
  (they are world-readable) so the cache save and a later clean need no `sudo`.
- N4. `this-repo`'s planned line says "a Playwright version change needs no second edit"; a bump edits three
  `package.json` files (root `@playwright/test`, tools and art `playwright-core`). If they ever differ, `open.ts`
  finds no browser for its revision and runs `playwright install chromium` with its output hidden (`open.ts:62`).
  Cheap guard: the setup step's version read fails when tools' `playwright-core` differs. Or say the three edits.
- N5. Decision 4 leans on `SEGMENT_DOWNLOAD_TIMEOUT_MINS` in `actions/cache` v6.1.0; the first run's log should show
  the restore honours it (quote the line), since a newer cache backend could ignore it.
- N6. The live-state file `docs/superpowers/live/claude-project-thread-vf13yg.md` must go before #213 merges.

## Edge cases

- Slow or failed network: the subject. Warm runs fetch nothing (AC3); a stuck restore becomes a miss at 2 minutes;
  cold fetches sit in a step bounded at 5 minutes. A stall cannot be staged in CI and the spec says so. PASS (plan).
- Leaving mid-request: a cancelled save leaves no entry; a bad saved entry goes red by name and `v1` drops it. PASS.
- The smallest phone: `small-phone` runs everything (no `testMatch`), and `look`/`languages` give it file pictures in
  AC1. PASS once I2 is fixed for the attached ones.
- WebKit: `tablet` and `phone-webkit` need the cached packages; AC3 and AC5 run them, AC1 compares `look`
  (`phone-webkit`) and `languages`/`small-screens` (`tablet`). PASS (plan).

## Verdict

`0ca9ce1 FAIL: 2 important` (I1, workflow and its pins in one pull request; I2, attached pictures not compared). The
approach itself, plain runner, two cache entries, the runner's Chrome removed, is sound and is kept.
