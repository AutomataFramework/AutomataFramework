8b00242 PASS

- Current task: review of unit F, Framework #210 (the merge gate reads verdicts from audit files), at 8b00242.
- Last commit: 8b00242 (the commit read; this file is the only thing this reviewer commits), 2026-12-15 19:15 UTC.
- Next step: the builder cherry-picks this commit, waits for the checks on the new head, marks ready and queues the merge.
- Open decisions: none.

# Verdicts from audit files, unit F: implementation audit 1

Reviewer: Fable 5.2, medium, fresh. Read: `REVIEW.md` from `main` (c5a9657), the spec
`docs/superpowers/specs/2026-12-15-verdicts-from-audit-files-design.md` (#208), the body of #210, the whole diff
`origin/main...8b00242` (11 files, 447 added, 23 removed), and the kit's own change (`mcthaydt/claude-md-kit`,
`9668a80` against its first parent). 0 Important, 5 Nits, 0 Pre-existing.

## What ran

All of it in a scratch checkout of 8b00242, in a cloud container.

- `bun test ./.claude/hooks/` on the untouched commit: 131 pass, 0 fail, 747 checks (rules, kit-match, rules-length,
  permissions).
- Each guard taken out of `rules.mjs` by hand, one at a time, and the new tests run again. Every guard but one has a
  test that goes red without it:

| Taken out | Went red |
|---|---|
| File reading altogether (`fileVerdicts` returns nothing, as on `main`) | 1, 3, 4, 5, 5 (P8), 10 |
| The fork guard | 7 (and `kit-match`, which sees the changed line) |
| "Unknown is a fork" (`!== false` made `=== true`) | 7, on the missing-field line; no existing test moved |
| The author's name and email | 8 |
| The audit-only commit (`changed.every`) | I1, on the notes-file rider |
| The merge-commit guard (`changed.length > 0`) | I1, the clean merge of `main` |
| The `<main>..<head>` range | 6, on the listed file |
| "A FAIL in either source refuses" | 5 |
| FAIL first on an equal time | 5 (P8) |
| Line 1 (read line 2 instead) | 9, and six more |
| `kit-match` back to top-level extra keys | P7, and `rules.json matches the kit` |
| The `verdictPaths` filter on the file list | nothing (N1) |

- Five probes of my own, written into the test file in the scratch checkout and thrown away: a head git cannot read
  gives no verdict (refused); a round 1 file FAIL on A dated later than a round 2 file PASS on B, with the fix between
  (let through, as the FAIL no longer covers the head); a cherry-pick with another committer and the author kept (let
  through, as Design 6 needs); a comment FAIL the head still covers with a file PASS (refused), and the same comment
  once a fix makes it stale (let through); a blank first line, then the verdict (let through, N2).
- Graphify (index at c5a9657): `readPr` is called by `gateChecks` and `previewLinkEdit`; `rulesProblems` by `checkRepo`
  and `kit-match.test.ts`; `gateChecks` by `bashChecks`, `apiChecks` and `mcpChecks`. All are under `## Reaches`.

## Acceptance criteria

| # | Result | Evidence |
|---|---|---|
| 1 | PASS | Test 1: `gh pr ready`, `gh pr merge`, the REST shape and `ccr/auto_merge`; red with file reading off |
| 2 | PASS | Test 2: refused, names the head and "audit file" |
| 3 | PASS | Test 3: an audit-only commit and a clean merge of `main` |
| 4 | PASS | Test 4: refused at B, let through at C |
| 5 | PASS | Tests 5 and 5 (P8). The two sources are sorted apart and joined only by "any FAIL, else any PASS"; no time crosses from one to the other (`rules.mjs` `newestVerdict`) |
| 6 | PASS | Test 6, listed or not; held by the `<main>..<head>` range |
| 7 | PASS | Test 7: `true`, missing, REST with no head repo, REST with another repo |
| 8 | PASS | Test 8: another name, and the right name with another email |
| 9 | PASS | Test 9: a heading then the verdict, a deleted file, a file outside `verdictPaths`. See N2 for a blank first line |
| 10 | PASS | Test 10: lane 2 and lane 1, ready and merge; a FAIL refuses with `planAudit`. Framework's `newestVerdict` gives the kit's answer: none when neither source has one, FAIL when either does, else PASS |
| 11 | PASS | `rules.test.ts` is one added block of 162 lines; no existing line changed. 131 pass |
| 12 | PASS | The five lines in `review`, `release` and `staged-path` are the spec's words and the kit's, letter for letter. A search of `.claude/skills`, `CLAUDE.md` and `REVIEW.md` for "pass line", "verdict comment" and "posts" finds only "Nobody posts it". `rules-length` passes |
| 13 | Not yet | It is this file's own trip: cherry-picked, no comment, no card. The builder reports it |
| P7 | PASS | The three `kit-match` cases; red on the old line |

The port against the kit: `readPr`, `fileVerdicts`, the two refusals and `rules.json` are the kit's lines unchanged. The
151 test lines are the kit's unchanged, plus test 10. The one fitted place is `newestVerdict`, checked above. The kit
pin (`.claude/kit/`, `kit-version.json`) is untouched (P6). `differences.json` lists every new line under the spec's
reason and the P1 entries are edited (N3 of the plan audit); `kit-match` passes and went red on every line I changed.

What the brief asked to press on:

- **A verdict riding in with code.** A commit with code and the audit, naming its parent, is refused by `covers()`; a
  commit with a notes file and the audit is refused only by the audit-only guard, and I1 holds it.
- **The two sources never compared by time.** Held by test 5 (a file PASS a year ahead does not beat a comment FAIL).
- **An unknown fork status counts as a fork.** Held by test 7's missing-field line.
- **Every existing hook test left as it was.** Yes: additions only.

## Edge cases

- Leaving mid-request: test 9 (a deleted audit file) and the run with file reading off; no file means refused. PASS.
- Slow or failed network: my probe with a head git cannot read (refused), and the existing "could not read the pull
  request" tests in the 131. PASS.
- The smallest phone: no screen, copy or layout changes; CI's `browser 1 of 10` to `browser 10 of 10` at 8b00242,
  all success. PASS.
- WebKit: this container has none; the same ten browser jobs and `browser-all` in run 49620654009, success. PASS.

## CI at 8b00242

Every job ended, all success. Run 49620654009: `plan`, `rules`, `private-names`, `commit-authors`, `test`, `lint`,
`build`, `budgets`, `typecheck`, `browser 1 of 10` to `browser 10 of 10`, `browser-all`, `gate`. Run 49620654101:
`private-names`, `commit-authors`. Run 49620654121: `preview`. The body's preview link line is there. The three
commits are authored and committed by McThayDT, each with a `Checked:` line; the live-state file is gone.

## Findings

All five are Nits. N1 to N3 are the kit's own code or tests, so by the owner's rule of 2026-12-08 16:20 UTC they go
upstream to `mcthaydt/claude-md-kit`, not into this port.

UNIT: `.claude/hooks/rules.mjs`, `fileVerdicts`. TAG: Nit. REQUIREMENT: "A check is a test that fails by itself".
REASON: the `.filter((f) => matchesAny(f, paths))` on the file list has no test. EVIDENCE: taken out, all 83 tests in
`rules.test.ts` pass. It cannot open a hole: a file outside `verdictPaths` is itself in its last commit's file list, so
`changed.every(...)` always refuses it; the filter only saves three git calls a file. EXPECTED: one guard, or a test
for each. FIX: in the kit, drop the filter or say in its comment that the audit-only guard is what holds it.

UNIT: `.claude/hooks/rules.mjs`, `fileVerdicts` and `sh`. TAG: Nit. REQUIREMENT: criterion 9, "a verdict on line 2:
ignored"; `review`, "nothing else comes first". REASON: `sh` trims what `git show` prints, so blank lines before the
verdict are dropped and a verdict on line 2 under an empty line 1 counts. A comment that starts with a blank line does
not count, so the two sources differ. EVIDENCE: my probe, an audit file `"\n<sha> PASS"`, went ready. Why not
Important: only white space is forgiven, the first words in the file are still the verdict, and no verdict under a
heading or under an older verdict can count (test 9 holds that). EXPECTED: line 1 means line 1. FIX: in the kit, read
the file untrimmed or refuse a text that starts with white space, with a test; `rules.mjs` and `rules.test.ts` only.

UNIT: `.claude/hooks/rules.test.ts`, I1. TAG: Nit. REQUIREMENT: the spec's unit K list, "refused again when the
verdict names the commit itself". REASON: no test builds that case, here or in the kit (a commit cannot easily name
its own sha). EVIDENCE: the test names only the parent. The guard that would refuse it (`changed.every`) is held by
the notes-file rider. EXPECTED: the spec's list and the tests agree. FIX: strike the phrase in the next spec touch, or
say why in the test's comment.

UNIT: `.claude/skills/review/SKILL.md`. TAG: Nit. REQUIREMENT: cohesion of the skill. REASON: "The same reviewer
rechecks" now rewrites line 1 of the same file, while the Files line still says "`<cycle>` counts rounds, so two
audits never share a name". Both ways pass the hook (my round 1 and round 2 probe), but a reader may not know which to
do. EVIDENCE: lines 17 and 19 of the skill. EXPECTED: one way said once. FIX: in the kit, a few words on the Files
line; it has no spare row, so the words must fit the rows it has.

UNIT: `docs/superpowers/owner-rules.md`. TAG: Nit. REQUIREMENT: "one dated line each", in order. REASON: the 11:46 UTC
line sits before the 11:37 UTC line. EVIDENCE: the last four lines of the file. EXPECTED: by time. FIX: the
coordinator moves one line when it next writes the file.

## Notes, not findings

- The forge risk is the owner's own choice (11:46 UTC, now in `owner-rules.md`): the hook cannot tell this commit from
  one the builder wrote. Nothing in this port widens it past what the spec says.
- One hook refusal on my side, reported and not worked around: `git -C <scratch worktree> checkout origin/main -- …`
  was refused with "The rule hooks of /tmp/review-210 were not run for this call". I made the changes for the
  take-one-guard-out runs by editing the scratch files instead, and removed the worktree after.
