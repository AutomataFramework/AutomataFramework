- Current task: plan audit recheck of #130 (KIT-a and KIT-p hooks), plan file `docs/superpowers/plans/2026-12-03-kit-hooks-plan.md` at 6e480ae.
- Last commit: 39f0d69 (main, read 2026-12-03 01:18 UTC)
- Next step: none for this auditor; the builder brings the code to this plan, then the one review.
- Open decisions: none.

# Plan audit: KIT-a and KIT-p hooks (#130), cycle 2

6e480ae PASS

Auditor: Opus 5.5, medium, the same auditor as cycle 1. Source of truth: the plan file at 6e480ae (the pull request
body still holds the cycle 1 plan, per the coordinator). The plan states it was written on Fable 5.2, medium.
Rechecked only what changed against cycle 1's findings (`2026-12-03-kit-hooks-1-plan-audit.md`, `24b6b9b FAIL: 4
important`). Code on the branch (5d6fbd3, cycle 1 plan) is not judged here; that is the one review's job.

## Cycle 1 findings

| Finding | Status | Evidence |
|---|---|---|
| I1 release has no room | Fixed | Applied the four swaps of step 7 to `.claude/skills/release/SKILL.md` on `main` with the test's own `rows()`: each old text matches exactly once, line 31 goes from 1173 to 1194 characters (10 rows), the file stays at 200 of 200. The dropped picture clause is still said on another line ("The hooks refuse a merge whose changed pictures have no recorded approval", present). `main` 066c22a..39f0d69 touches no hook, skill, workflow or script file, so the measure holds on 39f0d69. |
| I2 edits blocked | Fixed | Step 1: on edit the check refuses only when the GitHub body has the line and the new body drops it; no line yet is never refused; unreadable is refused, as `gateChecks` does. Criteria 1 to 3 and the three test cases of step 5 cover it. `## Reaches` names `readPr` gaining its second caller. |
| I3 failed preview blocks merges | Fixed | "The new contract" names it, the fork case and what a session does. Step 6 rewrites the `preview.yml` header sentence (comment only, criterion 11). Step 7 puts the rule in `release`. |
| I4 Examples and Site | Fixed | "Scope" line; step 8 queues KIT-ex and KIT-site, lane 3, under the owner's yes. Editors is correctly out (not in row KIT-p). |
| N1 marker drift | Fixed | Step 5 and criterion 9: a test imports `bodyMarker`. The import is safe: `scripts/preview.ts` runs its commands only under `if (import.meta.main)` (L149). |
| N2 pasted link | Fixed | The ready-and-merge refusal text says to remove a pasted link and push again (criterion 5). |
| N3 switch evidence | Fixed | KIT-switch row names its evidence (every Framework pull request since the merge, read from GitHub, tabled in its own body) and its date rule. |
| P1 REST body edits | Queued | Step 8, its own row, not fixed here, as asked. |

## New findings

**N4 (Nit). The edit refusal says "copy that line".** Step 2's edit text tells a session to copy the existing line
into the new body, while `release` and the merge text say "never write the line by hand". Copying the job's own line
back is the intended act, not writing one, but a reader may see the two as clashing. Suggested wording: "keep the
line the preview job wrote (copy it unchanged from the pull request's body)". Only the refusal string in `rules.mjs`
and its test change; no criterion moves.

**Note, not a finding.** The plan file sits under `docs/superpowers/plans/`, which `planAudit.paths` names, so #130 is
itself a pull request `planAudit` watches. That is consistent: its newest trusted verdict must be a PASS on the head,
which the lane 3 review needs anyway. Step 7's release swaps leave 6 characters of slack on line 31 before it
becomes an 11th row; any later word added there needs a trim.

## Verdict

6e480ae PASS: every Important finding from cycle 1 is fixed in the plan, with one Nit.
