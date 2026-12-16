d79227d PASS

- Task: review Framework draft #237 (row 10-r, step 10's retrospective), lane 1 docs, round 2 of at most 2.
- Last commit: d79227d rechecked (fix diff 44cd7c2..d79227d); 956f707 examined first, read 2026-12-16T08:54Z.
- Next step: the builder cherry-picks this file; a clean pick of an audit file keeps the PASS.
- Open decisions: none of the owner's.

## Recheck at d79227d

The line before this recheck: `956f707 FAIL: 1 important`. Read 2026-12-16 ~09:00 UTC: only the fix diff
44cd7c2..d79227d (44cd7c2 is this file, cherry-picked; McThayDT author and committer on both).

- **I1 fixed.** `history.md` L4 now names the 2026-12-08 20:53 UTC fold (Site `owner-rules.md`, "Fold into step 10
  (go live)"), Framework rows 6-x and 7-dp, go-live moved after 10a to 10c, and the 03:21 UTC card as a restatement.
  DERIVED (a planner reads every repo's `queue.md` for rows folded into or waiting on its step and gives each a unit
  or a written "not in this step, because"), TRIGGER, LOOK FOR and LANDS IN (the plan's brief) fit that failure and
  repeat no earlier lesson (step 5's line 61 is about answers reopening a spec). Retro item 5, the L4 row and the
  miss table's last row say the same cause. The PR body's L4 line says the same; its preview link line and last line
  "Requested by **McThayDT**" are in place.
- **N1, N2, N3 fixed** as asked (`content/` in the rule-change paths, the cap wording, 03:23 sourced to the build
  thread).
- New Nit N4: the three edited lines of the retrospective (the 03:23 line, item 1's cap sentence, the rule change's
  `content/` line) now run past 120 columns (up to about 160). Rewrap when the file is next touched; no check reads it.
- CI at d79227d (read ~09:00 UTC, every job ended): gate, plan, rules, commit-authors (2), private-names (2), preview
  success; lint, typecheck, test, build, budgets, browser-all and the browser pieces skipped by the sized run (docs
  only). The builder reports `pnpm lint` green locally.

## Review 1 (line 1 then: `956f707 FAIL: 1 important`)

# Step 10 retrospective: review 1

Reviewer: Opus 5.5, medium, a fresh thread. Read `REVIEW.md` and the `review` skill from `main` (6fe6b5d), then the
diff `6fe6b5d...956f707` (the retrospective file, `history.md` Lessons, `queue.md` row 10-r) and the PR body.

## What holds (checked against its source)

- Times from GitHub (`gh api .../pulls/<n>`): #225 created 02:27:27, merged 02:55:21; #234 created 04:09:29,
  merged 06:41:59 (6fe6b5d); Examples #90 07:04:12 to 07:46:08; Site #179 07:51:17 to 08:02:32; Examples #91 created
  08:39:04. Walk cf78c14 committed 08:46:41 (file: walked 08:10 to 08:45), design round 1b598b0 08:22:32. All match.
- Verdict lines read from the audits' line 1 and recheck sections: plan audit "c6f3eee PASS" after 77df028 FAIL; core
  saves critic "468437a FAIL" then "6c9f3ad PASS"; card critic "468437a FAIL" then "8d75997 FAIL" (I2 made by the I1
  fix); #234 review 6836700 FAIL 3 (05:13Z), 703be14 FAIL 1, 0a860e2 FAIL 1, "5fb20c4 PASS" (06:25Z) scoped by the
  coordinator under the 2026-12-09 14:03 UTC rule (owner-rules.md line 158); Examples #90 "f733054 FAIL" 3 then
  "2305fc6 PASS". All match.
- I4's numbers (97 px locally, 102 px of words in a 103 px list in CI) are in the #234 audit, lines 104 to 105.
  I5 (9.7 px band, 0 pixels changed on Settings) is in the 5fb20c4/0a860e2 sections and row 10-cue.
- Step 9's build time 2 h 13 is in step 9's retrospective (line 22).
- Graphify (Framework, index de83a0f): `graphify_tests_for` on `packages/shell/src/features/screens/Screen.svelte`
  returns 0 tests, 20 weak (`name_stem`), as the retrospective says.
- Framework `REVIEW.md` is 60 rows at 120 columns (measured with awk), "60 of 60" holds. Examples `REVIEW.md` on main
  has a Lessons heading and no line under it, "holds no lesson at all" holds.
- The rule-change diff `/mnt/project-files/step-10-retro/examples-review-short-box-line.diff` exists and adds the line
  to Examples `REVIEW.md` and `.claude/kit/differences.json`.
- L1 (seen again), L2 (measure what is drawn, not a CSS value) and L3 (font metrics differ; a fit near its limit is
  decided by CI): each grep of `history.md`, `REVIEW.md`, `build` and `visual-check` finds no earlier line saying the
  same. Not duplicates. L1 is placed under the step 9 fix lesson it extends. Each has ACCEPTED, DERIVED, TRIGGER,
  LOOK FOR and LANDS IN.
- Walk nits and the design round's I1 to I3 are carried as the audits say them; the walk's note 3 (second star partly
  under "Stars" on the upright phone) is the "found by the walk (note 3)" the miss table cites.
- Commits authored and committed by McThayDT, each with a `Checked:` line, no Claude trailer. Body ends with
  "Requested by **McThayDT**" and keeps its preview link line. Row 10-r states what was done and what waits.

## Findings

### I1. L4's facts are wrong, so its DERIVED line would not have caught the miss

- UNIT: `docs/superpowers/history.md` (the third new lesson, lines 174 to 178); the retrospective's "What slowed"
  item 5 and the miss table's last row ("no unit owned it (L4)").
- TAG: Important.
- REQUIREMENT: `review` skill, Lessons (a lesson is a confirmed failure, rightly derived); `CLAUDE.md` "Report
  honestly" (read a status from its source).
- REASON: the lesson says the owner tied the Site frame to step 10 only at 03:21 UTC 12-16, 26 minutes after step 10's
  spec merged, and derives "an answer naming a later step reaches that step's spec in the same turn". The owner had
  already folded the Site frame into step 10 eight days before the spec was written, and Framework's own queue said
  so while the spec was being drafted. The miss is that the spec did not take a held row already folded into its
  step (and that the row read "step 10 (go live)" while go-live had since moved to after 10a to 10c), not that an
  answer came late.
- EVIDENCE:
  - Site `docs/superpowers/owner-rules.md` line 60 (main): "2026-12-08 20:53 UTC, card 'Site examples frame too short
    on a small phone: drop or fold?': 'Fold into step 10 (go live)'. The small-phone examples frame is fixed in step
    10, before the core examples go live."
  - Site `queue.md` line 12: the row "Small phone: the examples frame ..." with "folded into step 10 (owner card
    2026-12-08 20:53 UTC)".
  - Framework `queue.md` row 6-x (line 118): "the Site's held row 'Small phone: the examples frame' (Site `queue.md`,
    folded into step 10 by the owner's card of 2026-12-08 20:53 UTC)"; row 7-dp (line 136) points P1 at the same row.
  - Step 10's spec (`specs/2026-12-16-step-10-episodes-and-editions-design.md`) names no frame row; its plan started
    02:14 UTC 12-16 and kept go-live out of the step (owner 2026-12-09 16:08 UTC).
  - The 03:21 UTC 12-16 card (owner-rules.md line 211) restates the fold; it is not the first tie.
- EXPECTED: L4's ACCEPTED names the 12-08 20:53 UTC fold (Site owner-rules line 60) and the Framework rows that
  pointed at it, and that step 10's spec still left it out (with go-live moved out of step 10 since). DERIVED then
  fits that failure, for example: a spec's planner reads every repo's `queue.md` for rows folded into or waiting on
  its step (held rows included) and gives each a unit or a written "not in this step, because"; TRIGGER: a step's
  spec is written; LOOK FOR: each such row named in the spec; LANDS IN: the plan's brief. Whether to keep the
  "same turn" line for a late answer as a second DERIVED is the builder's call. Item 5 and the miss table's last row
  say the same cause.
- FIX: edit only the L4 lesson in `history.md` and, in the retrospective file, item 5 of "What slowed", the L4 row of
  "Lessons and their homes" and the miss table's last row. If the PR body's "What" line on L4 changes, patch the body
  before the last push (the preview link line).

### Nits (none blocks)

- N1 The retrospective's "Rule change" section lists the paths `main.ts`, `pane.ts`, `screens/`, a pin bump; the
  tested diff's line also names `content/`. Make the two say the same.
- N2 "What slowed" item 1 calls the owner's 2026-12-09 14:03 UTC rule a "2-round rule" applied to the review; the
  rule is for Gauntlet critique rounds. The #234 audit says the coordinator applied it to the review by its own
  reassessment; one word ("by the coordinator's call, from the owner's 2-round critic cap") would keep that clear.
- N3 The summary line says "Build ... 3 h 18" from the lead's start (03:23) and cites "the lead's start" with no
  source; the 03:23 comes from the build thread, not GitHub. Say where it was read.

## Edge cases and CI

Docs only (lane 1): leaving mid-request, slow network, the smallest phone and WebKit do not apply; no screen or code
changes. CI at 956f707 was not read by this review (the PASS for lane 1 is merge on green; the builder reads it).

## What ran

`gh api` reads of #225, #234, #237, Examples #90 and #91, Site #179; `git show` / `git grep` of the walk (cf78c14) and
design round (1b598b0) branches and of Examples and Site `main`; greps of Framework `history.md`, `owner-rules.md`,
`queue.md`, the step 10 spec and the audits; awk row count of `REVIEW.md`; Graphify `graphify_tests_for`.
