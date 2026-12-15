51386e1 PASS
Task: plan audit of docs/superpowers/specs/2026-12-15-verdicts-from-audit-files-design.md (spec and "## Plan").
Last commit: 51386e1 (the fix commit rechecked, branch claude/project-thread-9gect2).
Next step: none for the auditor; the plan goes on to its builder (unit K).
Open decisions: none; the residual risk (I1) is now said in words in Design 2 for the owner to read.

# Plan audit 1: verdicts from audit files

Auditor: Opus 5.5, medium. Commit examined: `58c803a` on `claude/project-thread-8quke9`. Read against Framework
`.claude/hooks/rules.mjs`, `rules.json`, `kit-match.mjs`, `.claude/kit/differences.json`, `rules-length.test.ts`
and the `review`, `release`, `staged-path` skills at that commit, plus the three skills and hook files in Examples,
Editors and Site at their checked-out `main`. Graphify was not needed for a plan audit: every symbol the plan names
(`gateChecks`, `readPr`, `covers`, `trusted`, `newestVerdict`, `rulesProblems`) was read in the file itself.

Audit all of your work for completeness, consistency, cohesion, and harmony, both within itself and relative to the
spec and relative to the codebase. Assume nothing. Verify everything.

## What holds

- The core idea is sound and small: one new function beside `trusted`, one merged list, `covers()`, `VERDICT` and
  `notesPaths` untouched. A verdict file only on `main` cannot pass a new pull request (P10 plus the `files` list).
- Head naming is unchanged: the reviewer's audit commit is notes-only (`notesPaths` holds
  `docs/superpowers/audits/*.md`, read in `rules.json`), so it is covered; a code commit after it is not
  (`covers()`, rules.mjs lines 217-232).
- Unknown-is-fork (P9) fails closed and keeps every existing test's stand-in on the comment path (criterion 11).
- An unreadable head (`git show` / `git log` returning null) drops the file verdict: fails closed.
- Row budgets (P5): measured with the `rules-length.test.ts` formula. All four repos sit at review 80/80, release
  200/200, staged-path 90/90. The new lines measure 348 chars / 3 rows (verdict line), 328 / 3 (recheck), 304 / 3
  (release gate line) and ~164 / 2 (staged-path row), the same rows as the lines they replace. Budgets hold.
- P6 (keep the v18 pin) is the KISS choice: moving the pin drags in v19/v20's CLAUDE.md Settings, a separate piece
  of work. Agreed.
- P7 is needed and correctly scoped: `rulesProblems` refuses any nested unlisted key (`if (path || ...)`, line 119)
  and checks listed extras with a top-level `key in kit` / `key in repo` (line 125); both need the dotted lookup.
  The three tests named are the right ones.
- All four repos carry `planAudit` and `previewLink` (read in each `rules.mjs`), so E/D/S doing criterion 10 is right.

## Findings

### I1. Important: "no looser than today" is not true in practice, and the file path is wider than reviewers

UNIT: spec, Design 2 and `prFlow.verdictPaths`. TAG: Important. REQUIREMENT: the brief ("the gate must stay as strict
as today"; "could a builder forge a verdict?"); Report honestly.
REASON: every session commits as McThayDT (CLAUDE.md Identity), so "last change authored by `rules.author`" tells a
reviewer's commit from a builder's not at all. A builder can write `<head> PASS` on line 1 of an audit file and the
gate lets it through. Today the hook is just as blind (the only listed reviewer is `mcthaydt`, the login every
session's token uses), but the comment route had a second barrier, the session safety check, which is exactly what
this work removes. The spec should say so instead of "no looser than today". Two cheap tightenings are missing:
(a) `docs/superpowers/audits/*.md` also matches files no reviewer writes: Gauntlet lead files
(`2026-12-09-step-6-sound-gauntlet.md`), retrospectives, e2e walks, design rounds (all in that folder today);
(b) nothing stops a commit that changes code and the audit file together from carrying the verdict.
EVIDENCE: `rules.json` `prFlow.reviewers: ["mcthaydt"]`; CLAUDE.md "Every commit is authored by McThayDT"; folder
listing of `docs/superpowers/audits/` at 58c803a.
EXPECTED: the spec names the residual risk in one plain line (the hook cannot tell a reviewer's commit from a
builder's; the guard is the brief and the reviewer's own file), and the gate only reads files reviewers write, from
commits that hold nothing else.
FIX: (1) Design 2: replace "so this is no looser than today" with the residual-risk line. (2) Kit default
`verdictPaths`: `docs/superpowers/audits/*-plan-audit.md` and `docs/superpowers/audits/*-implementation-audit.md`.
(3) `fileVerdicts`: the file's last commit in `<mainRef>..<head>` must change only `verdictPaths` files
(`git diff-tree --no-commit-id --name-only -r <that commit>`), else the file gives no verdict. (4) One test each in
unit K step 1 (a gauntlet file with a PASS line: refused; a commit changing `src/` and the audit file together:
refused). Files: the spec only.

### I2. Important: a writer-chosen time can beat a person's comment, so time does not fail closed

UNIT: spec Design 3, plan P8 and "The hook change" step 3; criterion 5. TAG: Important. REQUIREMENT: the brief
("fails closed on time").
REASON: a file verdict's time is the committer date, which whoever commits sets freely (`GIT_COMMITTER_DATE`; the
plan's own test helper does this). A file PASS dated tomorrow outranks the owner's FAIL comment posted today, on the
same covered head. Comment times come from GitHub and cannot be chosen. Mixing the two clocks in one newest-first sort
lets the untrusted clock decide.
EVIDENCE: Design 3 ("one list ... the newest verdict ... decides"); plan step K1 test 5 builds dates by hand.
EXPECTED: no file date can outrank a person's FAIL.
FIX: decide per source, never across clocks: take the newest covering comment verdict (GitHub time) and the newest
covering file verdict (committer time, among files only); the gate passes only if neither of the two is a FAIL and
at least one is a PASS. Rewrite criterion 5 to: a file FAIL refuses even with a newer comment PASS; a comment FAIL
refuses even with a newer-dated file PASS; a future-dated file PASS does not beat a comment FAIL. The owner overruling
a reviewer's FAIL with no code change then needs the reviewer to rewrite line 1, which fails closed. P8's cross-offset
sort stays only for files among themselves. Files: the spec only.

### I3. Important: Design 6 has reviewers push to another session's branch, which their session rules forbid

UNIT: spec Design 6, unit F step 5. TAG: Important. REQUIREMENT: each cloud session's git rules ("Develop on branch
`claude/project-thread-…`; push to no other branch without explicit permission"); CLAUDE.md "Permission to act ...
is asked by name". REASON: every reviewer session is given that rule. Pushing to the builder's branch either breaks
it or stalls the reviewer; the coordinator's word is not the owner's permission. The plan treats the cherry-pick as
the fallback "if the push is refused", but the problem is not a refusal, it is the rule. Memory notes it is
technically possible (58c803a), which is not the same as allowed.
EVIDENCE: this audit session's own branch rule (it commits on `claude/project-thread-t8cf0v` for this reason).
EXPECTED: the default path never needs a reviewer to push outside its own branch, or the owner's explicit permission
for exactly that is recorded under "Standing permissions".
FIX: make the cherry-pick the default in Design 6 and unit F step 5 (reviewer commits on its own branch; builder runs
`git -c user.name=McThayDT -c user.email=107786093+mcthaydt@users.noreply.github.com cherry-pick <sha>`, author kept
so the file counts, and the commit is audit-only so I1(3) holds). Keep the direct push only as an option the owner
may grant by name later. Files: the spec only.

### Nits

- N1. `release` line 31 still says the hooks refuse "a passing review naming the head, from a login in
  `prFlow.reviewers`". After this change a file verdict needs no login; the line now misleads. Reword inside its rows
  (it is already 200/200; measure before and after) or name it as a known gap in the port body.
- N2. CLAUDE.md "A reviewer keeps the four lines atop its audit file" versus line 1 being the verdict. The plan's P1
  reading (verdict on line 1, the four lines right under it) works; note it for the next CLAUDE.md change.
- N3. `differences.json` (P6): the existing P1 `rules.mjs` entry lists the `newestVerdict` lines as adds. When the
  port changes them, those adds must leave the P1 entry, or `kit-match` reports "listed added line matches nothing".
  Say "edit the P1 entry" in unit F step 3, not only "under the one reason".
- N4. Each verdict commit on the pull request's branch is a new head: CI's earlier results go stale (`release`
  line 85) and a fresh run starts. Expected and short under sized runs, but the unit durations and the builder brief
  should expect one more CI wait per verdict.
- N5. Not verified here: P3, P4 and the kit's own row counts (`mcthaydt/McThayDT-Website`, `mcthaydt/claude-md-kit`
  are outside this session's repositories). The unit K builder confirms them before step 1.

## Edge cases

- Leaving mid-request: a reviewer that stops before committing leaves no file; the gate refuses. Checked by reading
  the plan and `gateChecks` (no verdict -> refuse). PASS (plan level).
- Slow or failed network: `readPr` null refuses; unreadable head drops the file verdict. Checked by reading
  `gateChecks` and the planned `fileVerdicts`. PASS (plan level).
- Smallest phone, WebKit: no screen changes; nothing to run. Not applicable.

## Verdict

`58c803a FAIL: 3 important` (I1 forgery scope and honest claim, I2 time across clocks, I3 reviewer push to another
branch). Nits N1-N5 for the planner to fold in where cheap.

## Recheck at 51386e1

Old line 1: `58c803a FAIL: 3 important`. Read only the fix diff `git diff 83b62f6 51386e1` (spec file only) on
`claude/project-thread-9gect2`, 2026-12-15 11:45 UTC.

- I1 fixed. Design 2 states the open risk plainly (one author for every session; the guards left are the brief, the
  reviewer's file and an owner FAIL comment no file can outvote). `verdictPaths` is now `*-plan-audit.md` and
  `*-implementation-audit.md` (Design 1, hook step 5). `fileVerdicts` counts a file only when its last commit in
  `<mainRef>..<head>` changes `verdictPaths` files and nothing else; an empty `diff-tree` list (a merge) counts for
  nothing. Uses the existing `lines` helper. Tests added (gauntlet file, code-plus-audit commit both ways, merge).
- I2 fixed. Design 3, P8 and hook step 3: comment and file sources each give their own newest covering verdict, never
  compared across clocks; FAIL in either refuses, else PASS in either passes. Criterion 5 and test 5 rewritten,
  including the future-dated file PASS against a comment FAIL. Comment sort untouched, so the existing planAudit and
  prFlow tests keep their meaning (criterion 11).
- I3 fixed. Design 6 and unit F step 5: reviewer commits on its own branch, builder cherry-picks with McThayDT as
  committer and checks `%an | %cn`; a direct push only with the owner's named grant. Review verdict line says so.
- Nits: N1 done (release line 31 measured here at 1187 characters, 10 rows; the new wording is 24 shorter, rows
  kept). N2 noted, CLAUDE.md untouched. N3 written into unit F step 3. N4 and N5 in the Units notes.
- Rows: new verdict line 345 characters, release gate line 317, both 3 rows as before. Budgets still hold.

Nothing new found in the fix diff. `51386e1 PASS`.
