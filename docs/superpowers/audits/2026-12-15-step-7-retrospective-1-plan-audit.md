7fff3bc FAIL: 1 important

# Step 7 retrospective (Framework #203): plan audit 1

- Current task: plan audit of draft #203 (lane 3), head 7fff3bc; Opus 5.5, medium (the plan auditor Settings names).
- Last commit: this file, on branch `claude/project-thread-46jmfl` from `main` 5f4cd49.
- Next step: the builder fixes I1 and merges `main` (owner-rules.md conflict, below); this auditor rechecks the fix.
- Open decisions: none new. The three rule changes already carry the owner's "Yes, all three" (card 2026-12-09 20:16
  UTC, line in `owner-rules.md` on the branch).

Audit all of your work for completeness, consistency, cohesion, and harmony, both within itself and relative to the
spec and relative to the codebase. Assume nothing. Verify everything. Investigate any incomplete implementations or
incomplete integrations. Do your best work.

Read: `CLAUDE.md`, `REVIEW.md`, `review` and `staged-path` skills (from `main`); #203's body; the diff
`origin/main...7fff3bc` (8 files: `differences.json`, `staged-path`, `CLAUDE.md`, `REVIEW.md`, the retrospective,
`history.md`, `owner-rules.md`, `queue.md`); queue rows 5-o6 and 5-up. Graphify: Framework is indexed, but the diff
holds no code (rules and docs only), so it reaches no symbol; readers were found by search, as `## Reaches` says.

## Checks run (at 7fff3bc, worktree)

- `bun test ./.claude/hooks/kit-match.test.ts ./.claude/hooks/rules-length.test.ts`: 40 pass, 0 fail.
- Fails by itself: with the new `CLAUDE.md` sentence removed, `kit-match` fails ("every line in differences.json is
  still needed", the CLAUDE.md adds and drops entries stale). Not repeated for `REVIEW.md` or `staged-path`.
- `git merge-tree origin/main 7fff3bc`: CONFLICT in `docs/superpowers/owner-rules.md` (both sides append lines at the
  end; `main` added six since b52a409). `queue.md` merges cleanly. No rules file changed on `main` since b52a409, so
  the row and kit-match results above still hold after the merge.

## What holds

- The three rule changes match the owner's card word for word in meaning: short-box lesson widened (both ways; every
  part whole inside each clipping box), stand-in model at a usage limit in `CLAUDE.md` Settings, `staged-path` Slice
  end and Retrospective say the next slice is built meanwhile and lessons go into the building slice's briefs.
- Each has a `differences.json` entry with a reason; the `staged-path` entry keeps O6's history and adds step 7's.
- Rows: `REVIEW.md` 60 of 60, `staged-path` 90 of 90 (rules-length passes). The `staged-path` prune drops only words
  said twice ("the first one included, begun as Slice end says", "at each retrospective"); nothing of substance lost.
- The retrospective names every loop with times and evidence, what slowed the slice, each lesson's home (L1-L10),
  the reviewer replays (by reading, said plainly) and the prune. Rows 7-fr (widened, a source test a diff shows: the
  loop's step 10) and 7-v (one shared measure, DRY) are bounded and name their files.
- `history.md` lessons are in the `review` skill's form (ACCEPTED, DERIVED, TRIGGER, LOOK FOR, LANDS IN).
- Commits: all five authored and committed by McThayDT; no Claude trailer.

## Findings

I1. UNIT: `docs/superpowers/queue.md`. TAG: Important. REQUIREMENT: owner rule 2026-12-08 16:20 UTC (kit issues are
fixed upstream in `mcthaydt/claude-md-kit`) and the PR's own words "2 and 3 are kit issues and go upstream"; the
precedent of #174's plan audit (F2, F3), which gave O6 rows 5-o6 and 5-up. REASON: no row carries the new O7
(stand-in model) or the widened O6 (built meanwhile, lessons into briefs) upstream or to Examples, Site and Editors,
so the claim has no home and the sibling repos' `CLAUDE.md` Settings and `staged-path` keep the old words (their
Fable reviewers, e.g. Examples #82, have no stand-in rule). EVIDENCE: `grep -n -i "upstream\|claude-md-kit\|O6\|O7"
queue.md` at 7fff3bc finds rows 5-o6 and 5-up, both naming #174's O6 words only, and older hook rows; no O7. EXPECTED: each kit issue the PR names has a
queue row to carry it upstream and to the three sibling repos. FIX: widen rows 5-o6 and 5-up (or add one row each)
to carry O7 and #203's O6 words; `queue.md` only.

## Notes (not blocking)

- N1 `queue.md` row 7-r: its status still says the rule changes "wait on the owner's yes"; the yes came at 20:16 UTC.
  Its text also keeps "its build starts once this pull request is open", which this PR's `staged-path` drops.
- N2 The retrospective's live-state lines at the top are frozen at 2026-12-09 ("the design round's last look, the
  Examples bump ... still to come"); fine as a record, but they now read as stale.

## Before merge (not a finding)

- Merge `main` (not rebase): the `owner-rules.md` conflict is two appended blocks; keep both, in time order (the
  2026-12-09 20:16 UTC line before `main`'s 2026-12-15 lines). Then rerun the two hook tests.

## For the owner (lane 3, already approved 2026-12-09 20:16 UTC "Yes, all three")

1. `REVIEW.md` short-box lesson: each question asked both ways; every part whole inside each box that clips it.
2. `CLAUDE.md` Settings: a model at its usage limit is stood in for by Opus 5.5, same effort, until it resets.
3. `staged-path`: the next slice is planned and built meanwhile; the retrospective's lessons go into its briefs.
