# Plan audit 1: more browser pieces, filled by how long they really take

- Task: audit the spec and plan `docs/superpowers/specs/2026-12-08-more-browser-pieces-design.md` and queue row BP,
  Framework draft #165, branch `claude/project-thread-xd1ax9`.
- Commit examined: head 46dd704 (base `main` 254e5dc), audited 2026-12-08T21:55Z.
- Next step: the planner fixes I1 in the spec; this auditor rechecks only that fix.
- Open decisions: none of the auditor's; the owner's card "Raise Framework's browser test pieces from 6 to how
  many?" still gates pull request 2, as the plan says.

Auditor: Opus 5.5, medium (plan audit role, CLAUDE.md Settings). Plan written on Fable 5.2, medium, as the spec says.

## Verdict

46dd704 FAIL: 1 important

## What was checked, and how

- Read at 46dd704: the spec, the queue row, `scripts/select-browser-tests.ts`, `scripts/check-browser-shards.ts`,
  `scripts/browser-times.ts`, `.github/workflows/ci.yml`, `playwright.config.ts`, `tests/ci-caches.test.ts`,
  `CLAUDE.md` Settings, `.claude/kit/differences.json`, `.claude/skills/this-repo/SKILL.md`,
  `docs/superpowers/owner-rules.md`. Graphify does not index `scripts/`; files were read instead.
- Reaches: `grep` over every `.ts` outside `node_modules` for the three script names finds exactly the files the
  spec lists (three scripts, `tests/ci-caches.test.ts`, `tests/sized-runs.test.ts`, and the three tests under
  `tests/scripts/`). Complete.
- "A pair is never split" holds: `playwright.config.ts` has no `fullyParallel`, so one file on one project is one
  test group on one worker. The model's unit is right.
- AC1's numbers, worked by hand with start cost 8 s on two workers: 60, 30, 30 gives 76 s; 30, 30, 60 gives 98 s;
  one pair gives its time plus 8 s. All three match.
- Decision 1's "keep the better of the two fillings" makes AC2's "never worse" true by construction; the property
  test still checks it. Pure and seeded inputs keep every piece on the same manifest.
- Decision 3 keeps the old call working, so pull request 1 can merge before `ci.yml` changes; unit 6 tightens the
  pin afterwards. The order of the three pull requests is sound, and the changed existing test is named.
- Lanes: pull request 1 is lane 2 (CI scripts, a shared test), pull request 2 is lane 3 (`ci.yml`, `CLAUDE.md`, a
  skill) and waits on the owner's card, pull request 3 is lane 1. Matches CLAUDE.md Risk.
- `CLAUDE.md` line 88 is the kit's text; `.claude/kit/differences.json` already carries owner-approved Settings
  differences (O1, O4) in the same shape, so decision 6 follows a working precedent. This is a repo setting, not a
  kit problem, so "kit issues go upstream" (owner 2026-12-08 16:20 UTC) does not apply.
- Every ci.yml location the count shows in (line 2 comment, the `browser` job comment, name, matrix, `--pieces 6`,
  both `browser-all` steps and its comment) is covered by decision 5; `this-repo` line 55 ("all six pieces") and
  `tests/ci-caches.test.ts` line 127 are named.
- Rules: no retry, no skipped or loosened test, no new dependency, budget and fallback given, patterns named,
  workers stay 2, owner target "under 3 minutes for a small change" (2026-12-08 16:36 UTC) is not contradicted.

## Findings

### I1. Important: the model leaves out the 20-job cap, and one boundary claims more than it shows

- UNIT: the spec's "What each choice gives", Boundaries (small pull request runs) and AC10.
- REQUIREMENT: CLAUDE.md "Report honestly"; the spec's own Outcome ("about 3:20 instead of about 4:35").
- REASON: the spec measures that the Free plan runs 20 jobs at once and that one run today holds up to 14, but the
  model that gives 3:20 assumes no other run. At 10 pieces a run holds up to 18. Two overlapping runs then ask for
  36 slots against 20, so about 16 jobs wait, against about 8 today, and a waiting piece waits for a whole job of
  the other run to end (a piece is 3 minutes or more), not the 15 to 25 s measured today. Overlap is not rare here:
  a merge queue run for the next pull request starts as the last one lands on `main` and its push run starts, and
  step 5 runs several builders at once. The Boundaries line says the 4 extra idle pieces on a small run "cost
  nothing and do not slow its result"; true of that run, but each holds a slot for about 50 s that an overlapping
  run's piece is waiting for. The spec's "Second problems" calls this "a little worse", with no number behind it.
- EVIDENCE: spec lines on the Free plan (20 at once, "up to 14", run 48160638366 waited 15 to 25 s); decision table
  "10 pieces, filled by the replay … 3:20" with no overlap case; AC10 reports waits over 30 s but nothing acts on it.
- EXPECTED: the plan says what 10 pieces give when two full runs overlap, and what happens if waits eat the gain.
- FIX (spec only, `docs/superpowers/specs/2026-12-08-more-browser-pieces-design.md`): (a) add one row or a short
  note to "What each choice gives" for two overlapping full runs at 6 and at 10 pieces (from the same replay, with
  20 slots), stating the second run's result time; (b) reword the small-run Boundaries line to say idle pieces hold
  runner slots another run may be waiting for; (c) make AC9 record the longest runner wait of every pull request 2
  run, and give AC10 a threshold that feeds "If it is not faster" (for example, median whole-run of the next 10
  `main` runs over 3:40, or any piece waiting over 60 s, puts "fewer pieces, or a matrix sized by `plan`" before the
  owner as the first option). If the overlap numbers change the recommendation on the owner's card, say so to the
  coordinator once.

## Nits

- N1. AC11 expects "All N browser tests ran once across 20 pieces". Today that number is the count of report files
  (`pieceFiles.length`, 12 at 6 pieces), not pieces. Decision 3's new `--reports --pieces` call should say what it
  prints, and AC11 should quote that (for example "across 10 pieces"), so the check reads one way.
- N2. Piece reports are kept one day (`retention-days: 1`). AC3's fixture from run 48160638366 must be fetched by
  about 21:07 UTC on 2026-12-09, else the builder takes a newer `main` run as AC3 already allows; AC4 has the same
  limit. Worth one line in unit 1.
- N3. The model adds the `alone` pairs with no start cost, though they run in a second Playwright call. AC4 will show
  whether that matters; if it does, the constant belongs in `estimate` too.
- N4. The owner's target is small changes under 3 minutes; the Outcome speaks only of full runs. One sentence on what
  a "some" run gains (its few pairs spread over more pieces) would tie the work to the target the owner set.
