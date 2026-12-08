# Plan audit 2 (recheck): more browser pieces

- Task: recheck only the fix for plan audit 1's I1 and its nits, `git diff 46dd704 1d7e943 --
  docs/superpowers/specs/2026-12-08-more-browser-pieces-design.md`. Framework #165, branch
  `claude/project-thread-xd1ax9`.
- Commit examined: head 646fb13 (fix 1d7e943, then plan audit 1 cherry-picked), audited 2026-12-08T21:58Z.
- Next step: none for this auditor; the plan goes on to its build (pull request 2 still waits on the owner's card).
- Open decisions: none of the auditor's.

Auditor: Opus 5.5, medium, the same session as plan audit 1.

## Verdict

646fb13 PASS

## I1, rechecked

- (a) New section "When two runs overlap" gives jobs asked for, jobs that wait and the later run's result at 6, 6
  by the replay and 10 pieces. The planner models the two-runs-together wait as 20 to 75 s, because each run's 8
  quick jobs free 16 slots within about 75 s; the whole-piece wait is stated for a run that starts later and for
  three runs. I read it the same way, with one caveat the spec already carries: it is a model, not measured at 10
  pieces, and which 20 jobs GitHub starts first is not in our hands. That uncertainty is what AC9 and AC10 now
  measure, so it does not block.
- (b) The small-run Boundaries line now says idle pieces hold one of the 20 slots for about 50 s. Fixed.
- (c) AC9 records each run's longest wait for a runner and whether another run overlapped. AC10 has a threshold
  (median over 3:40, or a piece waiting over 60 s in 3 or more of 10 runs) that sends the reader to the coordinator
  and to "If it is not faster", which now starts with fewer pieces (8) or a matrix sized by `plan`. Fixed.
- The recommendation stays at 10 pieces and the spec says when 10 can be slower than 6 (three or more full runs at
  once). That is honest; no change to the owner's card is needed.

## Nits, rechecked

- N1: AC11 now quotes the new call's wording, "across 10 pieces (20 reports)", and says the old one counted files.
- N2: AC3 names the one-day report limit and the fallback run, named in the fixture.
- N3: decision 1 and AC1 add one start cost before the `alone` pairs.
- N4: one line under the choices table on small runs. Its "1:05 to 1:40 today" is the planner's reading, not
  rechecked here; it changes no decision.

Nothing else in the spec changed in 1d7e943 (the rest of the diff to 646fb13 is the live-state file and audit 1).
