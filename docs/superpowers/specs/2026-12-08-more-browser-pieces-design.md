# More browser pieces, filled by how long they really take

Lane 3 (CI workflow files, the Settings line in `CLAUDE.md`, the `this-repo` skill). Framework only. Spec and plan
by the thread "Speed up CI with more browser shards" on Fable 5.2, medium, from `main` at 254e5dc. The plan audit
(Opus 5.5, medium) and the one review (Fable 5.2, medium) are fresh threads; the builder is one fresh thread (Opus
5.5, medium).

The owner's ask (2026-12-08 21:44 UTC): "Are we able to have more shards? This is taking a while". The owner's
word for the lane 3 part is asked on one card in that thread ("Raise Framework's browser test pieces from 6 to how
many?": 10 filled smarter, recommended; 12 filled smarter; keep 6 and only fill smarter). Pull request 1 below is
lane 2 and needs no card. Pull request 2 is built only on the card's answer, and its body quotes the answer.

## The problem, measured

The last ten full runs of `ci` (five pushes to `main`, five merge queue runs, 2026-12-08 18:42 to 21:07 UTC, read
from GitHub's job and step times; run ids 48139021654, 48140012111, 48145821995, 48146695500, 48149049138,
48149987540, 48155939095, 48156740201, 48159685158, 48160638366):

| Part                                                                        | Time                                |
| --------------------------------------------------------------------------- | ----------------------------------- |
| Whole run                                                                   | 4:03 to 5:45, median 4:34           |
| `plan`, then waiting for a runner                                           | about 13 s                          |
| A browser piece's setup (image 18 to 32 s, checkout, pnpm, node, install)   | 38 to 55 s, median 46 s             |
| A piece's tests, two files at a time                                        | 88 to 192 s                         |
| A piece's `alone` files after them (3 of 6 pieces have some)                | 19 to 49 s                          |
| The slowest piece's tests and `alone` files together, per run               | 149 to 204 s, median 187 s          |
| After the slowest piece: upload, `browser-all`, `gate` and the waits between | about 30 s                          |
| Runner minutes per run (every job's time added up)                          | 22.5 to 25.0, median 23.5           |

- Everything but the slowest piece's tests adds up to about 1:35. The tests are the part more pieces can shrink.
- The tests themselves took 1,335 s in run 48160638366 (84 project and file pairs, read from the six pieces'
  logs). Shared evenly over 6 pieces and 2 workers that is 111 s a piece; the slowest piece took 179 s.
- Why the gap: `pack` balances the sum of each piece's times. It does not see that a piece's pairs run on two
  workers (so one long pair, or a long pair late in the order, leaves a worker idle), or that the `alone` pairs
  run one at a time after the rest. Piece 2 of that run got `menus.spec.ts` on two profiles (44 s alone) on top of
  an ordinary share.
- The floor: the longest pair, `[small-phone] › shell/tests/journeys/look.spec.ts`, takes 78 s by itself, and a
  pair is never split. No number of pieces gets a piece under that plus its start (about 8 s to build the test
  game).
- The machines have 4 cores (`cores: 4` in every piece's log). The repo is public, so runner minutes cost nothing.
- GitHub's Free plan runs 20 jobs at once for the account. A run today has up to 14 at once. Two runs that overlap
  already wait in line: in run 48160638366 four pieces waited 15 to 25 s for a runner while pull request run
  48160540984 was still going; in the other nine runs every piece waited 2 to 4 s.

## What each choice gives (a model, checked in unit 1)

The model replays a piece the way Playwright runs it: its pairs in Playwright's own listed order, each to the worker
that is free first, each worker starting after its turn to build the test game (8 s, one at a time), then the
`alone` pairs in a row. On run 48160638366 the model says 154 s for the slowest piece where 179 s was measured, so
its numbers are multiplied by 1.2 below. It is one run's times; unit 1 replays it on real reports before anything
is built on it.

| Choice                                             | Slowest piece's tests | Whole run, about |
| -------------------------------------------------- | --------------------- | ---------------- |
| Today: 6 pieces, filled by the sum                 | 187 s (measured)      | 4:35 (measured)  |
| 6 pieces, filled by the replay                     | 160 s                 | 4:15             |
| 10 pieces, filled by the sum (more pieces alone)   | 160 s                 | 4:15             |
| **10 pieces, filled by the replay**                | **108 s**             | **3:20**         |
| 12 pieces, filled by the replay                    | 104 s                 | 3:20             |
| 16 pieces, filled by the replay                    | 104 s                 | 3:20             |

- More pieces alone buys little; filling by the replay alone buys little; together they reach the floor at 10.
- A third worker at 10 pieces changes nothing in the model (104 s against 108 s) and puts three browsers on four
  cores, where `menus.spec.ts` already shook with two. Not done.
- Building the test game once per piece instead of once per worker saves the second worker 8 s; in the model the
  slowest piece does not move, because the floor is the longest pair. Not done.
- 10 pieces cost about 4 more piece setups a run: about 27 runner minutes instead of 23.5, free on a public repo.
  A run then has up to 18 jobs at once, still under 20.
- A small pull request's run ("some" or "none") is not what this work speeds up: its result is already set by one
  piece's setup and a few tests (1:05 to 1:40 today, under the owner's 3-minute target), and stays so.

### When two runs overlap

The table above is a run with the runners to itself. The Free plan's 20 jobs at once (GitHub's documented limit;
the account's plan cannot be read from a session, and the builder confirms it in unit 1 from the waits it sees) is
shared by every run of the account. The common overlap is a merge queue run starting while the last merge's
`main` run is still going; a builder's push is another.

| Two full runs at once   | Jobs asked for | Jobs that wait | The later run's pieces wait, about | Its result, about |
| ----------------------- | -------------- | -------------- | ---------------------------------- | ----------------- |
| 6 pieces (measured)     | 28             | 8              | 15 to 25 s (run 48160638366)       | 4:35 to 5:00      |
| 6 pieces, by the replay | 28             | 8              | 15 to 25 s                         | 4:15 to 4:40      |
| 10 pieces, by the replay | 36            | 16             | 20 to 75 s                         | 3:40 to 4:35      |

- Why 20 to 75 s and not a whole piece: each run has 8 quick jobs (`plan`, `private-names`, `budgets`, `lint`,
  `typecheck`, `build` in 10 to 25 s; `test` in about 60 s; `rules` in about 75 s). When both runs start together,
  the 16 waiting jobs get the slots those quick jobs free, the last when `rules` ends. That is the model's worst
  case for two runs; it is not measured at 10 pieces.
- When the first run's pieces already hold their slots and the second starts later, the second's pieces beyond the
  free slots wait until pieces of the first end: up to a whole piece (about 2:30 with setup). With three runs at
  once, some pieces always wait that long. At 6 pieces the same happens later (three runs ask for 42).
- So 10 pieces are faster than 6 alone and about the same or faster with one overlap, and can be slower than 6
  when three or more full runs pile up. AC9 and AC10 measure the waits, and "If it is not faster" starts with
  fewer pieces.

## Outcome

A full run of Framework's `ci` gives its result in about 3:20 instead of about 4:35, with the same tests, the same
two workers, the same `alone` list and the same gate. The pieces are filled by how long each will really take, and
the number of pieces lives in one Settings line that a test holds `ci.yml` to.

Patterns: Strategy (the filling rule is one pure function behind `pack`); Simulation (the estimate replays the
runner's schedule instead of adding weights); Single Source of Truth (the Settings line, pinned by a test);
Fail-Safe Defaults (a count that disagrees anywhere fails `browser-all`, it never runs fewer tests).

## Decisions

1. **`pack` fills by the replay.** `scripts/select-browser-tests.ts` gains a pure `estimate(keys, order, times,
   workers)`: the pairs that are not `alone`, taken in Playwright's listed order (`input.pairs`, which is the order
   of the config's projects and then the files), each given to the worker that is free first, every worker starting
   `startCost` later than the one before it (a constant, 8,000 ms, the measured build of the test game); the answer
   is the last worker's end plus, when the piece has `alone` pairs, one more `startCost` (their own Playwright
   call builds the game again) and their times in a row. `pack` still goes longest pair first, and now
   puts each into the piece whose estimate after taking it is lowest, ties by the lower sum and then the lower
   piece. The sum filling of today stays in the file as a second strategy: `pack` works out both and keeps the one
   whose highest estimate is lower (the replay filling on a tie), so the new filling can never be worse by its own
   measure. A pair with no recorded time weighs the 90th percentile (owner, 2026-12-09 20:15 UTC; the median
   before); with no times at all every pair weighs the same.
   Every input is fixed by the commit and the recorded times, so all pieces still reach the same manifest.
2. **Workers stay at 2.** The selector takes `--workers` (default 2) only so the estimate and the command line can
   never disagree silently: the pin test holds `ci.yml`'s `--workers=2` and the selector's value to the same number.
3. **`browser-all` reads the folder, and is told the count.** `scripts/check-browser-shards.ts` gains `--reports
   <folder> --pieces <n>`: it reads `list.json` and, for every piece 1 to n, `piece-<i>.json`,
   `piece-<i>-alone.json` and `manifest-<i>.json`, and fails, naming it, on a file that is missing, on a file for a
   piece above n, and when a manifest's own `pieces` is not n long. Then it checks as today. Called the old way it
   behaves as today, so pull request 1 can merge before `ci.yml` changes. `scripts/browser-times.ts` gains the same
   `--reports <folder> --pieces <n>` and reads the same piece reports.
4. **The number is the Settings line.** `CLAUDE.md` says "Browser test pieces in CI: N". `tests/ci-caches.test.ts`
   reads N from that line and holds `ci.yml` to it: the matrix is 1 to N, the job's name says "of N", the selector
   and `browser-all` are both given N. Written against N, it passes at 6 today and at 10 after pull request 2.
5. **`ci.yml` changes only where the count shows.** The matrix list, the job name, `--pieces` on the selector, the
   two `browser-all` steps (now `--reports reports --pieces 10`), and the comments that say six, 6 or twelve.
   Nothing else: no trigger, image, cache step, timeout, `needs`, `APPLIES` or other job.
6. **The kit's line differs by the owner's word.** `CLAUDE.md`'s Settings line is the kit's text with 6;
   `.claude/kit/differences.json` gets one entry for it (the old line dropped, the new one added, the reason naming
   the owner's card and its time), so `kit-match` stays green. The `this-repo` skill's Sized runs lines say how the
   pieces are filled and stop saying "six".

## Acceptance criteria

- AC1. **The estimate is the replay.** Unit tests, each seen failing first, with two workers and a start cost of
  8 s: pairs of 60, 30 and 30 s in that order give 76 s (the first worker is free at 8 and ends the first pair at
  68; the second is free at 16 and ends the other two at 46 and 76); the same pairs listed 30, 30, 60 give 98 s
  (38, 46, then 38 + 60), so the listed order is what counts, not a sorted one; one pair alone gives its time plus
  8 s; `alone` pairs are added in a row after the rest, with one more 8 s before them; an empty piece gives 0.
- AC2. **Never worse, and the same everywhere.** Property tests over generated weights from a fixed seed, for 1 to
  12 pieces: the highest estimate is never above the sum filling's highest estimate; the same input gives the same
  pieces; every pair is in exactly one piece; a pair with no time weighs the 90th percentile of the known ones (the
  median before 2026-12-09). No new dependency: the
  generator is a few lines of seeded arithmetic in the test.
- AC3. **Better on real times.** A fixture of one real run's pair times (run 48160638366's six reports, or a newer
  `main` run's, made with `browser-times.ts`) is committed under `tests/scripts/fixtures/`. A test fails unless the
  new `pack`'s highest estimate on those times is lower than the sum filling's at 6 pieces, and at least 15% lower
  at 10 pieces (the plan's model says 14% and 32%). Piece reports are kept one day: run 48160638366's are gone
  after about 21:07 UTC on 2026-12-09, so the builder downloads them first or takes the newest `main` run's, and
  names the run in the fixture.
- AC4. **The model is true enough.** Before AC3's numbers are trusted, the builder replays each of the six pieces
  of one recent `main` run from its own report (the pairs it really had) and puts model against measured step
  time in pull request 1's body. If the model is off by more than 25% on the slowest piece, the builder stops and
  reports; the plan goes back to its author.
- AC5. **`browser-all` cannot be fooled by a count.** `check-browser-shards` tests, one case each: a missing
  `piece-<i>.json`, a missing `-alone` report, a missing manifest, a report for piece n + 1, a manifest whose
  `pieces` is not n long, n of 0. The old way of calling still passes its old tests unchanged.
- AC6. **One number.** `tests/ci-caches.test.ts` reads N from `CLAUDE.md` and fails when `ci.yml`'s matrix, job
  name, selector call or `browser-all` calls disagree with it, or when the workers on the command line and in the
  selector differ. Shown failing once by changing the Settings line in the builder's checkout, then put back.
- AC7. **Nothing else moves.** In pull request 2, `git diff main -- .github/workflows/ci.yml` touches only the
  `browser` job's name, matrix and `select` step, `browser-all`'s two `node` steps, and comments. `preview.yml`,
  `publish.yml`, `fresh-agent.yml` and `commit-authors.yml` are unchanged. `node .claude/hooks/rules.mjs --check`
  and `bun test ./.claude/hooks/` pass (kit match and rules length included).
- AC8. **No new flake.** Every run of pull request 2 is a full run (it changes `ci.yml`); the body lists each run
  id and result. A test that fails in one and is green alone is handled as "If two workers shake a test" in the
  sized-runs spec, never rerun.
- AC9. **Faster, measured.** Pull request 2's body carries the table of "The problem, measured" for its last run,
  and for each of its runs the longest wait of any job for a runner and whether another run overlapped it. Aim: the
  slowest piece's tests take under 125 s and the whole run under 3:40. This is a target with a fallback, not a
  promise: see "If it is not faster".
- AC10. **Read back, with a line that trips.** The queue row SZ-read already reads the next 10 `main` runs; it
  also reports their whole-run median and each run's longest wait for a runner. If the median is over 3:40, or a
  piece waited more than 60 s in 3 or more of the 10 runs, the reader says so to the coordinator and "If it is not
  faster" applies, starting at its first line.
- AC11. **The gate is as honest as before.** In pull request 2's runs and the first `main` run after it,
  `browser-all` prints "All N browser tests ran once across 10 pieces (20 reports)", the wording the `--reports`
  call prints (the old call's "across 12 pieces" counted report files), with the same N as the last `main` run
  before it (the same tests), and `gate` passed. The first `main` run saves `browser-times-v1-<commit>`.

## Boundaries

- No test is added, removed, split, skipped or given more time. No retry. `alone` stays as it is.
- Workers stay at 2. The test game is still built once per worker. The image and its pull are untouched.
- No new dependency, secret, service or spend.
- A small pull request's run still starts every piece; a piece with nothing to do ends after its setup (about
  50 s), as today. With 10 pieces that is 4 more idle machines on such a run. They cost no money and do not slow
  that run's own result, but for those 50 s each holds one of the account's 20 slots that another run may be
  waiting for.
- Not in this work: splitting `look.spec.ts` or the newcomer journey (the floor); merging `browser-all` into
  `gate`; Examples and Site.
- Rollback: revert pull request 2's merge commit. `pack` keeps filling six pieces by the replay.
- Open product decisions: the one card at the top. Pull request 1 does not wait for it.

## Edge cases

- **Leaving mid-request.** No person-facing screen changes. A run cancelled by a newer push leaves nothing behind;
  only a `main` run saves times, it is never cancelled, and the save is still the job's last step (AC11).
- **Slow or failed network.** The filling uses the recorded times only. A cache miss gives equal weights and the
  same tests (existing unit test; AC2 keeps it). A piece whose artifact upload fails leaves a missing report, which
  `browser-all` now names instead of reading past (AC5).
- **The smallest phone.** `small-phone` pairs are packed like any other and all still run on `main` and in the
  queue; AC11's count is the check.
- **WebKit.** `tablet` and `phone-webkit` pairs come with their files, as before; AC11's count covers them. A cloud
  container has no WebKit, so the evidence is the CI jobs named in pull request 2's body.

## If it is not faster

The builder reports the measured table and stops; nothing is tuned by guesswork. In order of cost, each the
owner's choice: when the cause is waiting for runners, fewer pieces (8), or a matrix sized by `plan` so a small run
starts only the pieces it fills; when it is the tests, split `look.spec.ts` on `small-phone` and `phone-webkit`
into two files (lifts the floor); fold `browser-all` into `gate` (about 10 s); 12 pieces.

## Reaches

Graphify's index (b837c1f) does not hold `scripts/` (`graphify_file_neighbors` answers "not indexed"), so these
are read from the files at 254e5dc.

- `scripts/select-browser-tests.ts` `pack`: called by `select` in the same file; imported by
  `tests/scripts/select-browser-tests.test.ts` and `tests/sized-runs.test.ts`; run by `ci.yml`'s `browser` job.
- `scripts/check-browser-shards.ts`: imported by `tests/scripts/check-browser-shards.test.ts`; run by `browser-all`.
- `scripts/browser-times.ts`: run by `browser-all` on `main`; its test in `tests/scripts/`.
- `.github/workflows/ci.yml`: read by `tests/ci-caches.test.ts` (lines 127 to 140 name pieces 1 to 6 and change in
  pull request 1) and `packages/tools/tests/lib/run-within.test.ts` (the browser job's `timeout-minutes`,
  unchanged).
- `CLAUDE.md` line 88 and `.claude/kit/differences.json`: read by `.claude/hooks/kit-match.mjs` and its test.
- `.claude/skills/this-repo/SKILL.md` lines 53 to 55.
- Journeys and screens: none changed; every one still runs before a merge. Lessons in `REVIEW.md`: none has a
  trigger this diff matches.

## Plan

| # | Unit | Waits on | Files | Output | Check |
| - | ---- | -------- | ----- | ------ | ----- |
| 1 | Prove the model | the plan audit | none | a table in pull request 1's body | AC4 |
| 2 | The replay filling, the folder check, the one-number test | 1 | `scripts/select-browser-tests.ts`, `scripts/check-browser-shards.ts`, `scripts/browser-times.ts`, their tests and one fixture in `tests/scripts/`, `tests/ci-caches.test.ts` | draft pull request 1 (lane 2) | AC1 to AC3, AC5, AC6, each seen failing first; lint, knip, typecheck, `pnpm test`; the real selector run for pieces 1 to 6 and 1 to 10 in the container, manifests equal |
| 3 | Review and merge pull request 1 | 2 | none | merged | one review; `main` green; the next `main` run's pieces read once (slowest piece against 160 s) |
| 4 | The count | 3 merged; the owner's card | `.github/workflows/ci.yml`, `CLAUDE.md` (the Settings line), `.claude/kit/differences.json`, `.claude/skills/this-repo/SKILL.md` | draft pull request 2 (lane 3) | AC7 to AC9, AC11, from its own runs |
| 5 | Review, merge on the owner's word, read `main` | 4 | none | merged | one review; green CI; AC11 on `main` |
| 6 | Tighten the pin | 5 merged | `tests/ci-caches.test.ts` | pull request 3 (lane 1) | fails if `browser-all` is called the old way again; shown failing once |

- One builder does units 1 to 6 in order; one reviewer thread judges pull request 1, then pull request 2.
- Pull request 1 changes one existing test, `tests/ci-caches.test.ts` ("browser-all checks all six manifests…"): it
  reads the count from `CLAUDE.md` and accepts both ways of calling `browser-all`, so it passes before and after
  unit 4. The body names it. `tests/scripts/check-browser-shards.test.ts`'s `six` helper stays.
- Pull request 2 changes no product code and no tests (`build`).
- If the card's answer is "keep 6", units 4 to 6 are dropped and the row closes after unit 3. If it is 12, unit 4
  writes 12 and AC3's second number and AC11's "20 pieces" follow it.
- `docs/superpowers/queue.md` gets one row for this work, written here for the coordinator, who cannot write to
  the repo.
- Budget: pull request 1 about 2 hours; pull request 2 about 90 minutes with three CI runs; pull request 3 about
  30 minutes. Past twice that, the builder reassesses and reports.

## Audit

Plan audit 1 (`46dd704 FAIL: 1 important`): I1 answered by "When two runs overlap", the reworded small-run line in
Boundaries, the waits in AC9, AC10's threshold and the new first line of "If it is not faster". The recommendation
stands (10 pieces): with one overlap it is about the same or faster than 6, and the plan now says when it is not.
N1 by AC11's wording, N2 by AC3, N3 by decision 1 and AC1, N4 by the small-run line under "What each choice gives".

## Second problems, reported and not fixed here

- Two runs that overlap wait for runners (20 jobs at once on the Free plan). With several builder threads pushing
  to one branch this happens more. More pieces make each overlap a little worse; the cure is the account's plan,
  the owner's choice.
- `rules` takes 52 to 79 s, most of it `bun test ./.claude/hooks/`. It is not on the slow path today, and would be
  the next floor if the browser pieces ever got under a minute.
- Every piece spends 8 to 10 s in `actions/setup-node` inside the Playwright image.
