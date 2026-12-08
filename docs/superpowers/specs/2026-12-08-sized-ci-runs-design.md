# CI runs only what a change touches

Lane 3 (CI workflow files, and the `this-repo` skill's Sized runs lines). Framework only. First draft of the spec by
the thread "Make CI run only what changed" (`/mnt/project-files/ci-sizing/spec.md`); this file is that spec with its plan, written by
the plan thread on Fable 5.2, medium, from `main` at 5e18964. The plan audit (Opus 5.5, medium) and the one review
(Fable 5.2, medium) are fresh threads; the builder is one fresh thread (Opus 5.5, medium).

The owner's word: "Yes" (2026-12-08 14:44 UTC, in the thread "Make CI run only what changed", to the first draft), for this one lane 3
change to Framework's `ci.yml`. It removes no check: the change still needs this plan's audit, its one review and
green CI before it merges. One criterion of the draft the owner read is corrected (2d and the shell, below); the
owner was told in the plan thread.

The `this-repo` skill's Sized runs lines are a rules change, which that yes does not cover. The plan thread asked
the owner as a card on 2026-12-08 ("Update the repo's this-repo skill notes together with the CI change?"). The
skill lines are in pull request 2 only if the card's answer is yes, and the builder names the answer in that pull
request's body. With no answer, or a no, pull request 2 changes `ci.yml` alone and the skill is not touched.

## The problem, measured

Framework #145, run 48082325254 at aec6339 (job times read from GitHub on 2026-12-08):

| Part                                                                 | Time                                              |
| -------------------------------------------------------------------- | ------------------------------------------------- |
| `plan`, then waiting for runners                                     | 11 s                                              |
| Browser piece setup (container, checkout, pnpm, node, install)       | 25 to 50 s                                        |
| Browser piece tests, one at a time (`workers: 1`)                    | 1:44, 2:15, 2:27, 3:41, 4:03, 4:18 (18:28 in all) |
| `lint`, `typecheck`, `test`, `build` jobs                            | 21 s, 18 s, 53 s, 17 s                            |
| After the slowest piece: `browser-all`, `gate` and the waits between | 35 s                                              |
| Whole run                                                            | 5:46                                              |

- The six pieces are filled by test count (`--shard`), not by time: the slowest takes 2.5 times the quickest. Filled
  evenly they would take 3:05 each.
- Each piece runs one test at a time on a machine with more than one core.
- #145 ran CI five times. The last two were on the same commit: once for the push, again for `ready_for_review`.
- `ci.yml` runs every browser test on every pull request. Its only sizing is the notes-only skip.

## Outcome

A pull request's run is sized to its change: the diff decides which browser tests run, any doubt runs all of them,
and `main` and the merge queue always run all of them. The pieces are filled evenly from the times `main` records,
and each piece runs test files side by side. Marking a pull request ready starts no second run on a commit that
already has its result. Safari's engine still runs before every merge, and the preview link is untouched.

Patterns: Strategy (three ways to choose: everything, some, none, behind one manifest); Pipes and Filters (changed
files, then reach, then packing, then the list each piece runs); Cache-Aside for the recorded times; Fail-Safe
Defaults (every unknown ends in "run everything"); Single Writer (only a `main` run records times).

## What the tests really reach (read from the code, 5e18964)

This decides the design, and it changes one line of the first draft.

- Playwright's import graph (`playwright test --only-changed=<ref>`) sees what a spec file imports in Node: other
  spec helpers such as `packages/shell/tests/lib/fixture.ts`. It does not see the code the page loads in the browser.
- The page gets its code by other roads: the shell journeys build the test game with Vite (`tests/lib/test-game.ts`,
  aliased to each package's `src/`); the 2d tests serve `/src/...` files one by one (`tests/lib/browser-page.ts`);
  core's world test bundles with rolldown (the root `tests/lib/bundle.ts`); the newcomer journey packs core, 2d,
  shell, tools and create-automata (`newcomer.spec.ts` line 18) and installs the tarballs. So the runner's graph alone would run nothing for a change to `packages/shell/src/`.
- What a page can load is bounded by the workspace's own `package.json` files: 2d lists core; shell lists core and
  2d; tools lists core; art and create-automata list no workspace package.
- The tools tests go further without listing it, so the selector carries one written row, **tools also reaches 2d,
  shell and create-automata**: `packages/tools/tests/lib/built-game.ts` builds with the shell's `buildGame`, which
  reads core, 2d and shell from `src/`; `packages/tools/tests/lib/tools.ts` (`templateGame`) reads create-automata's
  template; the newcomer journey packs the five packages above. Nothing in tools reaches art.
- So the selector uses two graphs, neither of them Graphify: the runner's import graph, and the workspace's
  `package.json` edges plus a short written table for the tools tests. A unit test keeps the table honest (AC3).
- **Changed from the first draft:** it said "a change to 2d code runs no shell journeys". The shell imports 2d
  (`packages/shell/src/features/start/start.ts`) and the test game draws with it, so a 2d change can break a shell
  journey and must run them. What holds instead: a shell change runs no core, 2d or art tests; a 2d change runs no
  core or art tests; an art change runs only art's.

## Decisions

1. **One selector, plain code: `scripts/select-browser-tests.ts`.** A pure function `select(input)` with a thin
   command line around it. Input: the event name, the changed files (`git diff --name-only HEAD^1 HEAD` on the pull
   request's merge commit, deleted and renamed paths included), every test Playwright lists, the files Playwright's
   own `--only-changed=HEAD^1` list reaches, the workspace `package.json` files, the recorded times, and the piece
   number. Output: a manifest (`mode`, `why`, the chosen project and file pairs, the six pieces), the list file
   for this piece, and the list file of every chosen pair. The merge commit's first parent must be there, so the
   `browser` job's checkout gets `fetch-depth: 2`; without it `HEAD^1` is missing, rule 2 would quietly make every
   run a full one, and AC12 is the check that this did not happen.
2. **It runs inside each browser piece, not in `plan`.** Asking the runner's graph needs the install, which every
   piece already does; doing it in `plan` would add about 30 s in front of every run. Every input is fixed by the
   commit, and the times come from `plan` as one job output, so all six pieces reach the same manifest;
   `browser-all` fails the run if they do not.
3. **The rules, first match wins.**
   1. A push to `main` or a merge queue run: everything.
   2. Any error (git, Playwright, a file that does not parse, a head that is not a merge of two parents): everything.
   3. A changed file outside `packages/` that is not a note: everything. That covers the lockfile, the root
      `package.json`, `.github/`, `playwright.config.ts`, `tsconfig.json`, `scripts/`, the root `tests/`, `.claude/`,
      `preview/` and `fresh-agent/`. Notes are what `plan` already calls docs (`CLAUDE.md`, `docs/**/*.md`); a
      notes-only pull request never reaches the browser job, as today.
   4. In `packages/<name>/`, anything that is neither under `src/` nor a `.ts` file under `tests/` outside a
      `fixtures/` folder: everything. That covers `package.json`, build config, fixtures, readmes, vendored files
      and create-automata's template.
   5. A file under `packages/<name>/src/`, or a `.ts` helper under its `tests/` that is not a `.spec.ts` or
      `.test.ts`: every spec of every package that reaches `<name>` (itself, the packages that list it, the packages
      that list those, and the written row: tools also reaches 2d, shell and create-automata). So core is reached by
      core, 2d, shell and tools; 2d by 2d, shell and tools; shell by shell and tools; create-automata by tools;
      tools by tools; art by art.
   6. A `.spec.ts`: itself. A `.test.ts`: no browser test (`bun test` runs whole in its own job).
   7. Whatever Playwright's `--only-changed` list reaches is always added.
   8. Rule 5 fired and the choice is still empty: everything (a code change that reaches no test).
   9. Only rule 6 fired, with no spec chosen: none. The pieces run nothing and say so.
4. **Even pieces from recorded times.** The unit is a project and file pair, such as
   `[tablet] › shell/tests/journeys/look.spec.ts`, so one long file on three profiles spreads over three pieces.
   Longest first, each into the
   lightest piece, ties broken by name, so the answer is the same everywhere. A pair with no recorded time gets the
   median of the known ones; with no times at all, every pair weighs the same. Always six pieces (Settings in
   CLAUDE.md); in a small run some pieces have nothing to do and end after setup. A piece with no pairs does not
   call Playwright: the selector writes its manifest and an empty report (`{"suites":[]}`) as `piece-N.json`, so
   the upload and `browser-all` always find the files they expect.
5. **A piece runs its pairs with one Playwright call:** `pnpm test:browser --test-list=<file>`, one line per pair.
   Tried on Playwright 1.63 in the plan session: lines of the form `[project] › file` select exactly those pairs.
   The builder proves the same on the pinned 1.65.1 first. If it fails there, the fallback is one call per project
   in the piece (`--project=<name> <files>`), each writing `piece-N-<project>.json`; `check-browser-shards` already
   takes any number of piece reports, and `browser-all` passes it every `piece-*.json` it downloaded.
6. **`main` records the times; nothing is committed.** On a push to `main`, `browser-all` (which holds all six
   reports) writes `browser-times.json` with `scripts/browser-times.ts` and saves it with `actions/cache/save`
   under `browser-times-v1-<commit>`. `plan` restores the newest (`restore-keys: browser-times-v1-`) and hands the
   content on as a job output. A pull request never saves. A miss means equal weights, never fewer tests. GitHub
   caps a job's outputs at 1 MB; one number for each of a few hundred pairs is a few kilobytes, and the writer
   fails if the file passes 500 KB.
7. **Two test files side by side in each piece.** `--workers=2` on the command line in `ci.yml`; the config keeps
   `workers: 1` for everyone else. Files run side by side, the tests inside a file keep their order, and each worker
   builds and serves its own copy of the test game (`fixture.ts`), on a port the system picks. The builder's first
   run prints `nproc`; with fewer than 4 cores it stays at 1 and reports.
8. **`ready_for_review` leaves `ci.yml`'s triggers.** The first draft had the gate read the earlier result; GitHub
   already does that, because a required check belongs to the commit, not to the event. With the trigger gone, the
   `gate` result from the push stands, nothing is cancelled and nothing runs twice. A failed result stays failed
   until a new push, which is what "no reruns" already means. `preview.yml` and `commit-authors.yml` keep their own
   triggers. The pull request's words are still read for private names after the last push: `commit-authors.yml`
   has its own `private-names` job (lines 35 to 50 at 5e18964) that runs `check-private-names.ts` with the title
   and body on every `edited` event, and it is not changed. What does go: `ci`'s copy of that read at the moment of
   marking ready. Neither read ever covered an edit made after marking ready.
9. **`browser-all` is where "every chosen file ran" is checked.** `scripts/check-browser-shards.ts` gains the six
   manifests as input and fails when: they differ; the listed tests are not exactly the manifest's pairs; a listed
   test did not run once (as today); a chosen spec file has no test with a result; or the mode is "none" and
   something ran. Piece 1 makes the list with the same road the pieces run by: `pnpm test:browser --list
   --test-list=<every chosen pair>`, in every mode. An empty piece's empty report counts as zero tests. In mode
   "none" piece 1 writes the empty report as the list too, and the check passes on six empty pieces; an empty list
   in any other mode still fails, as today. Called the old way, it behaves as today, so it can merge before `ci.yml` changes. `gate` keeps its
   shape: it is never skipped and needs `browser` and `browser-all` to pass whenever code changed.
10. **Unit tests, lint, typecheck and build stay whole.** They take 17 to 53 s and several unit tests read files they
    do not import (`ci.yml`, the feature map, the template), which no import graph sees.

## Acceptance criteria

Numbers in brackets are the first draft's criteria.

- AC1 [1]. **Sized.** `select` unit tests show, each with its `why`: a shell `src/` file gives every shell and tools
  spec and no core, 2d or art spec; a 2d `src/` file gives every 2d, shell and tools spec and no core or art spec; a
  core `src/` file gives everything but art; an art `src/` file gives only art's spec; one changed `.spec.ts` gives
  that file on each of its profiles and nothing else; one changed `.test.ts` gives none; `fixture.ts` gives every
  shell journey and the newcomer journey.
- AC2 [2]. **Any doubt runs everything.** A unit test per case: the lockfile, a `package.json` (root and package),
  a file under `.github/`, `playwright.config.ts`, a file under a `fixtures/` folder, a `vite.config.ts`, the
  template, a root `tests/` or `scripts/` file, a file with no rule, a thrown error from each input, a head with one
  parent, and a `src/` change that reaches nothing.
- AC3. **The reach table cannot drift.** `tests/sized-runs.test.ts` reads every `.ts` and `.svelte` file under
  `packages/<a>/` and fails, naming the file, when it names another workspace package `<b>` (as
  `@automataframework/<b>` or by a relative path into `packages/<b>/`) that `<a>` does not reach by the selector's
  own table. It passes at once, so the builder shows it can fail (a core test file that names 2d), then puts it back.
- AC4 [3]. **`main` and the queue run everything; the gate is honest.** Unit tests: `push` and `merge_group` give
  everything whatever changed. `check-browser-shards` tests: each failure in decision 9, one case each, plus one
  empty piece among full ones (passes), six empty pieces in mode "none" (passes) and six empty pieces in mode
  "some" (fails). In the lane
  3 pull request's own runs (which are "everything" runs, since it changes `ci.yml`), `gate` ran and `browser-all`
  printed the count and the mode.
- AC5 [4]. **No second run.** After the lane 3 pull request is marked ready, `gh api
repos/AutomataFramework/AutomataFramework/actions/runs?head_sha=<head>` lists one `ci` run for that head, `gate` on
  it is `success`, and the preview job ran again and the link line is in the body. The `private-names` check that
  `commit-authors.yml` started for the body's last edit is `success` on that head.
- AC6 [5]. **Even and side by side.** A unit test: for any set of weights the packing never leaves a piece heavier
  than the lightest piece plus the heaviest single pair, and the same input gives the same pieces. In the lane 3
  pull request's last run, each piece's log says `using 2 workers`. After its merge, the `main` run saves
  `browser-times-v1-<commit>`, and the next pull request's `plan` logs a hit.
- AC7 [5]. **No new flake.** Every run of the lane 3 pull request is a full run with two workers; the body lists each
  run id and its result. A test that fails in one of them and is green alone is handled as "If two workers shake a
  test" below, never rerun. The ten `main` runs after the merge are read by AC10.
- AC8 [6]. **Safari stays.** A unit test: every pair Playwright lists for a chosen file is chosen, so `tablet` and
  `phone-webkit` come with their files. In the lane 3 pull request's runs and the first `main` run after it, the
  list names tests on `tablet` and `phone-webkit` and `check-browser-shards` counts them as run.
- AC9 [7]. **Faster, measured.** The lane 3 pull request's body carries the same table as "The problem, measured"
  for its last run, and says how far a full run is from 3 minutes. Aim (owner, 2026-12-08 16:36 UTC): a small
  change gets its result in under 3 minutes. A full run (`main`, the merge queue, and a change that reaches nearly
  everything) is measured but not held to it: see "If the run is still over 3 minutes".
- AC10 [5, 7]. **Read back later.** A lane 1 queue row, done by a fresh thread once they exist: the next 20 pull
  request runs (median and p95 of the "some" and "none" runs against 3 minutes, with each run's mode) and the next
  10 `main` runs (any test that failed once). It reports the numbers as they are.
- AC11. **Nothing else moves.** Job names, `needs`, `APPLIES`, the image, the npm journey cache
  steps, every `timeout-minutes`, `preview.yml`, `publish.yml`, `fresh-agent.yml` and `commit-authors.yml` are
  unchanged. The one checkout that changes is the `browser` job's (`fetch-depth: 2`). Every new `uses:` is pinned to
  the commit `ci.yml` already uses for that action. `pnpm lint`, `pnpm knip`, `pnpm typecheck` and `pnpm test` pass
  on every pull request.
- AC12. **The diff really works in CI.** Pull request 3 changes only `tests/ci-caches.test.ts`, so its run is full
  by rule 3, not by an error: the builder reads a browser piece's log there, and its manifest's `why` names that
  file and no error. A `why` that names an error sends the work back to unit 4. The first run in mode "some" is
  read in AC10.

## Boundaries

- A change to shell, 2d or core source still runs most of the browser tests, because they really reach them. Those
  runs get faster from even pieces and two workers, not from running less. Running less helps changes to one spec,
  to unit tests, to art, and mixed notes.
- The kit's 1-minute median is dropped (owner, 2026-12-08 16:36 UTC): a browser piece's setup alone is 25 to 50 s.
  The target is under 3 minutes for a small change.
- The pull request that changes `ci.yml` cannot show a "some" run on itself (rule 3 makes its runs full). Before the
  merge, "some" is shown by the unit tests and by the builder running the real command in its container on real
  commits (unit 2). In CI it is first seen on the next ordinary pull request; if the selector fails there, rule 2
  runs everything.
- No Graphify in CI, no new secret, service, spend or `package.json` dependency. `actions/cache` is already used.
- No retries, no wider timeouts, no skipped test, no `--pass-with-no-tests`.
- Not in this work: Examples and Site; RunPod; the slow Playwright image pull (its own queue row); sizing `bun
test`; stopping a draft's run at its first failure; review rounds.
- Rollback: revert the lane 3 pull request's merge commit. The scripts then sit unused.
- Open product decisions: none. The owner's yes for the lane 3 pull request is given (top of this file).

## Edge cases

- **Leaving mid-request.** No person-facing screen changes. The nearest thing is a run cancelled by a newer push:
  only `main` saves times and a `main` run is never cancelled; the save is the job's last step, so no half-written
  entry exists. A cancelled pull request run leaves nothing behind. Checked by AC6's read of the `main` run.
- **Slow or failed network.** The selector uses git and files only, no API. A times cache that misses or fails to
  restore gives equal weights and the same tests (unit test: empty times). The image pull is unchanged.
- **The smallest phone.** `small-phone` pairs are chosen with their files and always run on `main` and in the queue
  (AC8's unit test covers every project).
- **WebKit.** As AC8. A cloud container has no WebKit, so the evidence is the CI jobs named in the pull request body.

## If two workers shake a test

Tried in this order, three tries in all, each a new push (never a rerun), each with a record in
`docs/superpowers/flaky/`:

1. If the cause is shared state (a port, a temp folder, the npm journey cache), fix the test helper.
2. If the test measures real time or frame rate (candidates: `page.spec.ts` "steps down once when frames are slow",
   `smooth.spec.ts`, `frame-count.spec.ts`, `webgpu.spec.ts`), its file goes on a short `alone` list in the selector
   with the reason, and a piece runs its `alone` pairs after the others with `--workers=1`. Built only if needed.
3. After three tries, workers go back to 1, pieces stay even, and the builder reports the time that gives.

## If the run is still over 3 minutes

This is for a small change's run; a full run is not held to 3 minutes (owner, 2026-12-08 16:36 UTC). The builder
reports the measured table and stops there; the next lever is a choice. In order of cost: three workers
if the runs with two were steady; building the test game once per piece instead of once per worker; more pieces
(a Settings change in CLAUDE.md, the owner's yes).

## Reaches (Graphify, index at 5e18964)

- `scripts/check-browser-shards.ts`: imported only by `tests/scripts/check-browser-shards.test.ts`; called by
  `ci.yml`'s `browser-all`.
- `.github/workflows/ci.yml`: read by `tests/ci-caches.test.ts` (finds the browser test step by its first line,
  `- run: pnpm test:browser --shard=`, which this work changes) and by `packages/tools/tests/lib/run-within.test.ts`
  (the browser job's `timeout-minutes`, unchanged).
- `packages/shell/tests/lib/fixture.ts`: imported by the 29 shell journeys and `newcomer.spec.ts`; not changed. Its
  worker-scoped `served` fixture is why two workers each build their own game.
- `playwright.config.ts`: not changed. Journeys and screens: none changed; every one still runs before a merge.
- Lessons in `REVIEW.md`: none has a trigger this diff matches (the template is read, not changed).

## Plan

| #   | Unit                                                       | Waits on                                | Files                                                                                                                                                                                    | Output                          | Check                                                                                                                                                                                                                   |
| --- | ---------------------------------------------------------- | --------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Prove the list file, read real times                       | the plan audit                          | none                                                                                                                                                                                     | a note in pull request 1's body | decision 5 on 1.65.1; per-pair times from a recent `main` run's reports                                                                                                                                                 |
| 2   | The selector, the packing, the gap check, the times writer | 1                                       | `scripts/select-browser-tests.ts`, `scripts/browser-times.ts`, `scripts/check-browser-shards.ts`, their tests in `tests/scripts/`, `tests/sized-runs.test.ts`, `tests/ci-caches.test.ts` | draft pull request 1 (lane 2)   | AC1 to AC4, AC6 and AC8 unit tests, each seen failing first; the real command run for all six pieces on three scratch commits (a shell file, one spec, the lockfile), manifests equal, one piece's list run in Chromium |
| 3   | Review and merge pull request 1                            | 2                                       | none                                                                                                                                                                                     | merged                          | one review; `main` green                                                                                                                                                                                                |
| 4   | `ci.yml` and the skill's Sized runs lines                  | 3 merged                                | `.github/workflows/ci.yml`; `.claude/skills/this-repo/SKILL.md` only on the owner's yes                                                                                                                        | draft pull request 2 (lane 3)   | AC4 to AC9, AC11, from its own runs                                                                                                                                                                                     |
| 5   | Review, merge under the owner's yes, read `main`           | 4                                       | none                                                                                                                                                                                     | merged                          | one review; green CI; AC6's save on `main`                                                                                                                                                                              |
| 6   | Pin tests                                                  | 5 merged                                | `tests/ci-caches.test.ts`                                                                                                                                                                | pull request 3 (lane 1)         | fails if `ci.yml` lists `ready_for_review`, drops `--test-list` or `--workers`, saves times off `main`, or loses the manifest check or `fetch-depth: 2`; each shown failing once; AC12 from its own run                                                           |
| 7   | Read back                                                  | 20 pull request runs and 10 `main` runs | a note                                                                                                                                                                                   | a queue row for a fresh thread  | AC10                                                                                                                                                                                                                    |

- One builder does units 1 to 6 in order; one reviewer thread judges pull request 1, then pull request 2.
- Pull request 1 changes one existing test: `tests/ci-caches.test.ts` finds the browser test step by what it holds
  (its npm cache settings) instead of by its command, so it passes before and after unit 4. The body names it.
- `ci.yml` and the skill change in a pull request with no product code and no tests (`build`). The skill's Sized
  runs section says where the rules live and that CI uses the runner's import graph and the `package.json` edges,
  never Graphify. `ci.yml`'s header comment is rewritten to match. The skill lines need the owner's yes on the card
  (top of this file); without it they stay out.

## Audit

Plan audit 1 (`ed5109f FAIL: 5 important`): I1 answered by `fetch-depth: 2` in decision 1, AC11 and the new AC12;
I2 by the exact reach row in "What the tests really reach" and rule 5; I3 by the owner's card (top of this file,
unit 4); I5 by the empty report in decisions 4 and 9 and AC4's three cases. I4 is answered with evidence, not a
change: `commit-authors.yml` at 5e18964 already has a `private-names` job on `edited` (decision 8), and AC5 now
reads it. N1 by the wording, N2 by decision 9, N3 by decision 5, N4 by decision 6.
- Budget: pull request 1 about 3 hours; pull request 2 about 3 hours with five CI runs; pull request 3 about 45
  minutes. Past twice that, the builder reassesses and reports.

## Second problems, reported and not fixed here

- CLAUDE.md says CI does not use Graphify to pick tests; the `release` skill's Sized runs says it does. This work
  follows CLAUDE.md. The two rules files need one answer from the owner.
- A notes-only pull request skips `bun test`, but `tests/feature-map.test.ts` reads a file under `docs/`. The kit
  says notes-only runs "every test that imports no product code". Already so on `main`.
- `bun test` has `--changed`, `--parallel` and `--timings` (bun 1.4.4). Not used here; the unit job is 53 s.
- A draft's run does not stop at its first failure, as the kit's Fast CI line asks.
