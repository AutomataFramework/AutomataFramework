# The browser tests stop downloading the Playwright image

Spec and plan, 2026-12-15. Lane 3 (a CI workflow file, and two lines of the `release` skill). Queue row "CI: the
Playwright image pull can stall". Framework only. Written by the plan thread on Fable 5.2, medium, from `main` at
026f982. The plan audit (Opus 5.5, medium) and the one review (Fable 5.2, medium) are fresh threads; the builder is
Opus 5.5, medium.

The owner's word: card "Fix slow Playwright image downloads in Framework CI how?", 2026-12-15 19:43 UTC, "can we do
both". The first half is #212 (each piece gets 15 minutes). This is the second half: drop the image download and keep
the browsers in a cache, with the pictures the same.

## The problem, measured

Each of the 10 browser pieces starts in the container `mcr.microsoft.com/playwright:v1.65.1-noble`. GitHub downloads
it in "Initialize containers", before the job's first step. That step cannot carry a limit of its own, cannot be given
a second source, and counts against the job's time.

| Seen | Where | The download took |
|---|---|---|
| 2026-12-03 | #130, piece 5 | 7 minutes; the piece timed out (owner allowed one rerun) |
| 2026-12-15 | `main` push run 49610208680 at c5a9657, piece 8 | 10 minutes, never finished; `main` went red |
| 2026-12-15 | #210 run 49625337445, piece 6 | 4.5 minutes; the piece timed out (owner allowed one rerun) |

- A normal download: 20 to 29 s, median 25.5 s, over the ten pieces of run 49608631945 (c5a9657, merge queue).
- A piece's whole setup there, from job start to the step that picks its tests: 38 to 50 s, median 41 s. So the image
  is more than half of every piece's setup.
- The image version (`v1.65.1`, with its digest) is written in `ci.yml` and must be kept equal by hand to
  `@playwright/test` `1.65.1` in `package.json`.

## Outcome

A browser piece runs on the plain runner with no container. Playwright's own Chromium and WebKit builds for the locked
version, and the system packages they need, come from GitHub's Actions cache. On a run whose caches are warm, a piece
downloads nothing from outside GitHub to get its browsers. On a cold cache the downloads happen in ordinary steps:
each has a limit, names itself when it fails, and fills the cache for the next run. The pictures the tests take are
the same as today's, shown by a side-by-side run before the image is dropped.

Patterns: Cache-Aside (look in the cache, on a miss fetch and fill it), as `setup-pnpm` and the journey cache already
do; Fail Fast (every download has a limit and a name); Old-versus-new (`build`) for the pictures.

## Decisions the facts asked for

1. **No container; the runner is pinned to the image's Ubuntu.** The `browser` job drops `container:` and its
   `options`, and runs on `ubuntu-24.04` (the image is `noble`, which is 24.04). `ubuntu-latest` would one day move
   the browser tests to a newer Ubuntu without a diff. The other jobs keep `ubuntu-latest`.
2. **One setup step for the browsers, ours, like `setup-pnpm`.** A composite action,
   `.github/actions/setup-browsers/action.yml`, used by the `browser` job after `pnpm install`. It does three things:
   - **Browsers.** Restores `~/.cache/ms-playwright` under `playwright-browsers-<runner.os>-v1-<version>`. The
     version is the exact `@playwright/test` in `package.json`; a range there fails the step. On a miss it runs
     `pnpm exec playwright install chromium webkit` and saves at once. The browser builds are fixed by the Playwright
     version, so the same version gives the same binaries the image holds.
   - **System packages.** WebKit needs libraries the runner does not carry. Restores `~/playwright-packages` under
     `playwright-packages-<ImageOS>-<ImageVersion>-v1-<version>` (`ImageOS` and `ImageVersion` are the runner's own
     variables). On a hit it installs the saved `.deb` files with `dpkg`, offline. On a miss it runs
     `pnpm exec playwright install-deps chromium webkit`, copies what apt downloaded into the folder, and saves. The
     key carries the runner image's version because the saved packages fit the libraries that image already has.
   - **Only Playwright's browsers.** The plain runner has Google Chrome, and `packages/tools` tries a person's own
     Chrome first (`open.ts`: `channel: 'chrome'`). In the container there is none, so the tools' tests use
     Playwright's Chromium today. The step removes `/opt/google/chrome` and fails if it is still there, so the same
     code path runs as today. Setting `AUTOMATA_CHROMIUM` instead was weighed and left out: `playwright.config.ts`
     gives that path to every profile, WebKit included, and a named path is another launch than today's.
3. **Two cache entries, not one.** The browsers change with the Playwright version (rarely). The packages change with
   the runner image too (about weekly). One entry would download the browsers again every week.
4. **Limits.** The workflow step that uses the action has `timeout-minutes: 5` (a step inside a composite action
   cannot carry one). Both restores set `SEGMENT_DOWNLOAD_TIMEOUT_MINS: 2`, so a stuck restore gives up and the step
   goes on as a miss, to the second source. The Playwright download keeps its own connection timeout. Nothing is
   retried by us.
5. **The pictures are shown to be the same before the image goes.** A short-lived workflow on the build's own branch
   runs the same commit three ways: twice in today's image (`image-a`, `image-b`) and once with the new setup
   (`cached`). Each job runs the picture-taking journeys on every profile and keeps every picture. A fourth job
   compares them file by file, byte for byte. A picture that differs between `image-a` and `image-b` is not steady
   (something on screen moves) and is set aside and counted. Every steady picture must be the same in `cached`. The
   workflow is deleted before the review; its run is the evidence. It is the pilot: if the pictures cannot be made
   the same, the build stops before `ci.yml` changes.
6. **The pnpm entry and the journey cache move with the home folder.** The browser job's home is `/home/runner`, not
   `/github/home`. `setup-pnpm` loses its `where` input (no job is in a container any more) and keeps the word `host`
   in its key, so today's entries still hit. The journey cache's key goes from `v1` to `v2` and `npm_config_cache`
   becomes `/home/runner/.npm-journey`: an entry saved in the container unpacks in the wrong place on the runner
   (plan audit 1 of the npm cache spec, I1).
7. **The 15 minutes stay.** #212's limit is the owner's decision and is not reopened. Its comment and its test's name
   speak of the image download, which will be gone, so their words change to "a slow download in a setup step".
8. **The rules say what CI does.** `release` says browsers are "in the job's image" and that "a browser job runs in an
   image pinned by digest". Those two lines change (below), listed in `.claude/kit/differences.json` with this
   reason, and the `this-repo` skill gains the facts a session needs. A rules change needs the owner's yes: D1,
   given.

Weighed and left out:

- **A copy of the same image on GitHub's own registry.** The pictures would be the same with no check, and the diff
  is one line. But the download would still happen before any step, with no limit and one source, which is the
  shape of the problem. It is the fallback the owner is offered if decision 5's check cannot pass.
- **Download the image in a step, then run each step inside it by hand.** Bounded, but every step becomes a
  `docker exec`.
- **The image saved in the Actions cache.** The whole image restored and loaded in every piece, where today only
  its download is paid: not measured, judged slower.
- **`playwright install --with-deps` in every piece, no cache.** Two outside downloads in every piece, every run.

Not measured yet, and said as such: the sizes of the two entries, the seconds each restore takes and how often the
runner image version changes (GitHub ships images about weekly). Unit 1 measures the first two; AC4 is the limit.

## Acceptance criteria

The build is three pull requests (Plan): A takes two old pins out, B changes CI and the rules, C adds the new pins.
The checks are B's own CI runs, read from their logs and listed in its body with run and job ids. Baseline for the times: run 49608631945 (setup 38 to 50 s, median 41 s).

- AC1. **Same pictures.** In the compare run, every steady picture is byte-equal in `cached`. A picture is either a
  `.png` file a journey saves under `test-results/` (`look`, `languages`, `small-screens`) or an `image/png`
  attachment a journey keeps in memory (`palettes`, `letters`, `save-cards`, `touch-forgiving`), read from the json
  report, because Playwright writes those to no file. The steady set holds at least one picture from each of the
  four profiles (`small-phone`, `tablet`, `computer`, `phone-webkit`), the pictures `languages.spec.ts` takes, and at
  least one attachment from each of the four attaching journeys. The body gives the counts for files and for
  attachments apart: pictures, steady, not steady, different. Each job also keeps its font list (`fc-list`, sorted)
  so a difference can be traced.
- AC2. **No image.** `ci.yml` names no `container:` and no `mcr.microsoft.com`. No job has an "Initialize containers"
  step. The `browser` job runs on `ubuntu-24.04`.
- AC3. **Warm run, nothing from outside.** In a run with both caches warm, all 10 pieces log a hit on both keys, run
  no `playwright install` and no `apt-get`, and pass. The log of one piece is quoted.
- AC4. **Warm setup is no slower.** Over the 10 pieces of a warm run, the median time from job start to the step
  that picks the tests is at most 51 s (today's median plus 10 s), and no piece is above 90 s. The body gives all ten.
- AC5. **Cold run fills once.** In the first run on a new key, each piece logs a miss, installs inside its 5 minutes,
  and passes; one piece saves each entry and the rest only warn. The body gives the cold setup times.
- AC6. **Only Playwright's browsers.** A step fails if `/opt/google/chrome/chrome` exists after setup. The tools'
  tests that open a game (`shot.spec.ts`, `smooth.spec.ts`, `newcomer.spec.ts`) pass.
- AC7. **Every test still runs once.** `browser-all` passes: the same count of tests as the last `main` run before
  the change, each run once, on the same four profiles.
- AC8. **Pins, red first, in their own pull requests.** No pull request that changes a workflow file or an action
  changes a test or `playwright.config.ts` (`build`). Pull request A removes the two pins the new job breaks
  (`where: playwright`, `/github/home/.npm-journey`), each named in its body with why. Pull request C's pins are
  written before B merges and seen failing on `main`'s `ci.yml` of that moment (the output and the commit in C's
  body), one failure for each new pin: no `container:` or `mcr.microsoft.com` in `ci.yml`; the `browser` job runs on `ubuntu-24.04`; it uses
  `./.github/actions/setup-browsers` once, after `pnpm install`, with `timeout-minutes: 5`; `setup-pnpm` has no
  `where`; `npm_config_cache` is `/home/runner/.npm-journey` and the journey key holds `-v2-`; both restores in the
  action set `SEGMENT_DOWNLOAD_TIMEOUT_MINS`; neither key lists `restore-keys`; the action fails when the
  three Playwright versions differ. C's body names each test changed and why (`build`).
- AC9. **`main` gets its own.** After B merges, the push run on `main` fills both entries in `main`'s scope, and the
  next pull request's first run (C's) hits both. The builder reads both runs and adds them to C's body.
- AC10. **The words.** `release`'s two lines and `differences.json` change as written below; `this-repo` says where
  the browsers come from; `playwright.config.ts`'s comment no longer speaks of the image (in C); the flaky record ends with
  a `Closed:` line naming the pull request and the AC3 run. `bun test ./.claude/hooks/` passes (kit match, rules
  length).
- AC11. `pnpm lint`, `pnpm knip`, `pnpm typecheck` and `pnpm test` pass on all three pull requests, and `main` is
  green after each merge. Every new `uses:` is pinned to a commit.

## Edge cases

- **Leaving mid-request.** A newer push cancels a pull request's run while a piece is saving a cache. A save that
  does not finish leaves no entry (the cache service serves only finished saves), so the next run misses and fills it.
  A bad entry that did get saved shows itself: Playwright says the browser is missing, or `dpkg` fails, and the piece
  goes red with that message. The way back is a pull request that raises `v1` in the key; nobody deletes a cache by
  hand. Check: AC5 (a miss then a fill), and the pin on `v1` being in both keys.
- **Slow or failed network.** The subject of this spec. Warm: nothing from outside (AC3). A stuck restore gives up
  after 2 minutes and becomes a miss. Cold: the Playwright download and apt each run inside the step's 5 minutes and
  fail by name. Check: AC8's pins on the limits, AC5's cold run. A stall cannot be made on purpose in CI, so no run
  proves the stall itself; this is said, not rounded up.
- **The smallest phone.** `small-phone` runs in every piece as today (AC7) and its pictures are in AC1's steady set.
- **WebKit.** `tablet` and `phone-webkit` run on the plain runner only if the saved packages are right: AC3 (warm,
  from `dpkg`) and AC5 (cold, from apt) both run them, and AC1 compares their pictures.

## Boundaries

- A cold cache still reaches outside: Playwright's download host once per Playwright version, and Ubuntu's package
  mirror once per runner image version (about weekly), in a pull request's own scope and on `main`. A stall in
  exactly that run still fails it, within 5 minutes and by name. This plan does not claim otherwise. GitHub rolls a
  new runner image out over days, so for a while pieces of one run can carry two image versions and some go cold.
- "The same pictures" is shown once, at the switch. Later runner images can change a library; no test compares
  against a stored picture today (`toHaveScreenshot` is used nowhere), so nothing goes red by itself. A stored
  picture check, if one is added later, is recorded on the plain runner.
- Framework only. Examples (`v1.65.1`) and Site (`v1.63.0`) use the same image and can stall the same way: two queue
  rows for the coordinator, not built here.
- No change to the pieces, the workers, the selector, `browser-all`, `gate`, job names or `APPLIES`. No product code.
  No new secret, spend, service or dependency: `actions/cache` is already used, and the entries count toward the
  repo's free 10 GB (their sizes are measured in unit 1).
- No retries, no skipped test, no weaker check.
- The build waits for #212 to merge (same job, same test file).
- Between A's merge and C's, `main` has fewer pins on the browser job than today. A merges just before B, so the
  time with neither the old pins nor the new is as short as the two merges allow.

## Open product decisions

None open. D1, answered: card "Change the two release rule lines that say browsers come in an image?", owner,
2026-12-15 19:57 UTC, "Yes, change both lines". It is the owner's yes for unit 4's two `release` lines and their
`differences.json` entry, this one change only. Unit 4 also adds the dated line to `owner-rules.md` (written for the
coordinator, said in the commit; not added here, because #212 adds a line at the same place).

## Audit

Plan audit 1 (`0ca9ce1 FAIL: 2 important`): I1 answered by three pull requests (Plan, AC8, units 5 and 6), so no
pull request changes a workflow file and a test; I2 by AC1 and unit 2 reading the attached pictures from the json
report; N1 and N5 by unit 1's first-run checks, N2 by Boundaries, N3 and N4 by unit 1's steps 1 and 3 and the
`this-repo` line. N6: the live-state file is deleted before this spec's pull request merges. The audit ruled the
runner's Chrome being removed and the packages keyed by the runner image version sound.

## Reaches (Graphify, index at 026f982)

- `.github/workflows/ci.yml`: read by `tests/ci-caches.test.ts` (pins, changed in A and C) and
  `packages/tools/tests/lib/run-within.test.ts` (the first `timeout-minutes` after `browser:`; the job's own limit
  must stay the first one in the job's text, above the new step's 5).
- `.github/actions/setup-pnpm/action.yml`: used by five `ci.yml` jobs and `preview.yml`; only the `browser` job
  passes `where` today.
- `playwright.config.ts`: Graphify lists no code neighbour; every `*.spec.ts` runs through it. One comment changes, in C.
- `packages/tools/src/features/browser/open.ts` (not changed): the reason for decision 2's third part.
- `scripts/select-browser-tests.ts` and `scripts/check-browser-shards.ts`: not changed; a workflow change makes the
  selector run everything, which the build's own runs need.
- Journeys: all of them, on all four profiles. Screens: none change.
- Lessons (`REVIEW.md`): "a new or changed check names the change that turned it red" applies to AC8.

## Plan

One builder session, three pull requests, units in this order. A unit waits on another when it reads its output or
they touch the same file. No pull request that changes a workflow file or an action changes a test (`build`; plan
audit 1, I1). At most three pull requests are open at once (Settings), these included.

- **Pull request B** (lane 3): `ci.yml`, both actions, the compare workflow until it is deleted, `release`,
  `this-repo`, `differences.json`, the flaky record, `owner-rules.md`. No test, no `playwright.config.ts`. It has this
  plan's audit, one review, the owner's word and D1.
- **Pull request A** (lane 1, tests only, merges on green): removes the two pins B breaks. Opened only once AC1 has
  passed, merged just before B.
- **Pull request C** (lane 1, tests only, merges on green): the new pins, the 15-minute test's wording and
  `playwright.config.ts`'s comment. Written and seen red before B merges, merged after B.

| # | Unit | Pull request | Waits on | Files it owns | Output | Check |
|---|---|---|---|---|---|---|
| 1 | The setup step | B | this spec merged, #212 merged | `.github/actions/setup-browsers/action.yml` | the action | used by 2 |
| 2 | The pictures, side by side | B | 1 | `.github/workflows/pictures-compare.yml` (short-lived) | one compare run | AC1 |
| 3 | The browser job | B | 2 passed | `.github/workflows/ci.yml`, `.github/actions/setup-pnpm/action.yml` | the job on the runner | AC2, AC5 to AC7 on the first run; AC3, AC4 on the next push |
| 4 | The words | B | 3 | `.claude/skills/release/SKILL.md`, `.claude/kit/differences.json`, `.claude/skills/this-repo/SKILL.md`, the flaky record; for the coordinator: `owner-rules.md`, `queue.md` | rules that match | AC10 |
| 5 | The old pins out | A | 2 passed | `tests/ci-caches.test.ts` (two pins removed) | merged A | `pnpm test` green on A; B's `pnpm test` green once A is merged into it |
| 6 | The new pins, red | C | 3 (reads B's files) | `tests/ci-caches.test.ts`, `playwright.config.ts` (comment) | C's branch, not yet open | AC8: each pin seen red on `main` before B merges |
| 7 | Review and merge B, read `main` | B | 4, 5 merged, 6 seen red | none (the compare workflow and the live-state file are deleted first) | merged B | AC9, AC11 |
| 8 | Merge C | C | 7 | none | merged C | AC8 green on `main`, AC9, AC11 |

Budget: about 5 hours, with about eight CI runs (three pull requests cost about an hour more than one). Past twice
that the builder reassesses and reports. The warm run that AC3 and AC4 need is the next push on B, never a rerun.

### Unit 1, the setup step

Written to mirror `setup-pnpm` (same pinned `actions/cache/restore` and `save` commits, same shape). In order:

1. Read the version: `node -p` on `package.json`'s `devDependencies['@playwright/test']`; fail unless it is three
   plain numbers, and fail unless `playwright-core` in `packages/tools/package.json` and `packages/art/package.json`
   is the same version (one that differed would send `open.ts` off to download a browser of its own, silently). Read `ImageOS` and `ImageVersion` from the environment; fail if either is empty.
2. Restore the browsers; on a miss `pnpm exec playwright install chromium webkit`, then save.
3. Restore the packages. On a hit, `sudo dpkg -i ~/playwright-packages/*.deb`. On a miss, make apt keep what it
   downloads, run `pnpm exec playwright install-deps chromium webkit`, copy the `.deb` files from
   `/var/cache/apt/archives` into the folder as the runner's user (not root), with a `packages.txt` that lists
   them, then save.
4. `sudo rm -rf /opt/google/chrome`, then fail if `/opt/google/chrome/chrome` exists.

Things the builder checks in its first run, and writes in the body:

- Whether apt on the runner keeps downloaded files; if not, an apt setting written before the install makes it.
- Whether the runner already has every package (no `.deb` at all). The folder then holds only `packages.txt`, and
  the hit path skips `dpkg`.
- Whether `dpkg -i` of the whole set installs cleanly on a second runner with the same `ImageVersion` (the warm run
  is that proof).
- The size of each entry and the seconds each restore and the `dpkg` step take. `dpkg` runs every package's
  triggers and `man-db`'s is slow on GitHub's images; if it is, its auto-update is turned off in the setup step only.
- That the restore honours `SEGMENT_DOWNLOAD_TIMEOUT_MINS` in the pinned `actions/cache` (the log line is quoted).
- `knip` may read the action's commands; if it flags one, fix the command, not knip's list.

### Unit 2, the pictures

`pictures-compare.yml` runs on the pull request, with four jobs, each bounded at 20 minutes:

- `image-a` and `image-b`: today's container line, copied from `ci.yml`.
- `cached`: `ubuntu-24.04` with unit 1's action.
- All three run the same list on every profile, one worker, with `--reporter=list,json`: `look`, `languages`,
  `small-screens`, `palettes`, `letters`, `save-cards` and `touch-forgiving` (the journeys that take pictures), then
  upload every `.png` under `test-results/`, the json report and `fc-list` sorted.
- `compare` reads two kinds of picture. Files: each `.png` by its relative path. Attachments: each `image/png`
  attachment with a `body` in the json report (Playwright 1.65.1 keeps a `body` attachment in the report and writes
  no file), named by profile, file, test title and attachment name, numbered in order where a name repeats. For
  each, set it aside if `image-a` and `image-b` differ, else fail if `cached` differs or lacks it. It prints the four
  counts for each kind, and fails on any difference, if a profile has no steady picture, or if one of the four
  attaching journeys has no steady attachment.

If pictures differ: read the two font lists first. A fix may change only the setup step (for example a font setting
that makes the runner answer as the image does). After three tries (Settings) the builder stops, leaves `ci.yml` as
it is, and reports; the owner then gets one card (the same image from GitHub's registry, or keep the image).

### Unit 3, the browser job (pull request B)

- `ci.yml`, `browser` job only: `runs-on: ubuntu-24.04`; no `container:`; `setup-pnpm` without `with:`; after
  `pnpm install`, `- uses: ./.github/actions/setup-browsers` with `timeout-minutes: 5`; the journey key `-v2-`; both
  `npm_config_cache` lines `/home/runner/.npm-journey`; the header comments say what is true. The job's
  `timeout-minutes: 15` stays above every step.
- `setup-pnpm`: the `where` input goes; the key reads `pnpm-<runner.os>-host-<version>`.
- B's `pnpm test` is red on the two old pins until A is merged and `main` is merged into B (a clean merge, no
  rebase). That is expected and said in B's body; B is not marked ready before it.
- If the cached packages cannot be made to work within the tries, the builder stops and reports; it does not ship
  apt in every piece instead, because that is another outcome than this spec's.

### Unit 4, the words (pull request B)

- `release`, the browser line (one row, as now): "- Browser tests run in the pieces set in Settings (CLAUDE.md),
  with the browsers and installs restored from caches."
- `release`, the last sentence of the parallel-jobs line (the line keeps its rows): "Nothing a job can be given
  ready-made is installed in it: a browser job restores its browsers from a cache."
- `differences.json`: one entry for `.claude/skills/release/SKILL.md` with both lines as adds and the kit's two as
  drops, reason "Cached browsers, no image (owner cards 2026-12-15 19:43 UTC, \"can we do both\", and 19:57 UTC,
  \"Yes, change both lines\"): the image download stalled three times and cannot be bounded".
- `this-repo`, under Checks kept for CI, one line: the browser job runs on `ubuntu-24.04` with
  `.github/actions/setup-browsers` (browsers by Playwright version, packages by runner image version; raise `v1` in a
  key to drop a bad entry); a Playwright version change is the three `package.json` lines and nothing in `ci.yml`.
- The flaky record gets what changed and its `Closed:` line. `owner-rules.md` gets D1's dated line. Both, and the
  queue row, are the coordinator's files; if it cannot write, the builder writes them and says so in the commit.

### Units 5 and 6, the pins (pull requests A and C)

- A removes exactly two checks and names each in its body with why ("the container goes in B"): the test "the
  browser job keeps its own pnpm cache entry, since its home folder is elsewhere" (`where: playwright`) and the line
  that expects `npm_config_cache: /github/home/.npm-journey`. Nothing else in the file moves.
- C is written on a branch from `main` while B is still open: the pins of AC8, the wording of "a slow image download
  leaves the tests their time" (the 15 stays pinned), and the config comment. `bun test tests/ci-caches.test.ts` is
  run there against `main`'s `ci.yml` and each new pin fails; that output and its commit go in C's body. C is opened
  after A has merged, so no more than three pull requests are open, and merges after B, when the same run is green.

### Checklist (the builder's tracking document)

- [ ] 1: the setup step (0%)
- [ ] 2: the compare run passes AC1, files and attachments
- [ ] 3: the browser job; cold run, then warm run
- [ ] 4: the words
- [ ] 5: A opened, merged
- [ ] 6: C's pins seen red on `main`
- [ ] 7: compare workflow and live state deleted; B reviewed, merged; `main` read
- [ ] 8: C opened, green, merged; the next pull request's run read

## Second problems, reported and not fixed here

- Examples and Site CI use the same image (Boundaries).
- `build` says a CI workflow file changes "only in a pull request that changes no product code and no tests", and
  says nothing of a test that only pins the workflow, so this build takes three pull requests (plan audit 1, I1).
  #212 changes `ci.yml` and `tests/ci-caches.test.ts` together. How a workflow's own pins move with it is a kit
  question, for upstream.
- `playwright.config.ts` gives `AUTOMATA_CHROMIUM` to the WebKit profiles too, so a cloud session that sets it cannot
  run `tablet` or `phone-webkit`.
- `setup-node`'s pnpm store entry has been shared by container and runner jobs under one key since #139; after this
  change every job is on the runner.
