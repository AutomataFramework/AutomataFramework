# Kit upstream fixes: implementation audit 1

- Current task: review of mcthaydt/claude-md-kit pull request #20 (Base 19, Apps 13, Games 11).
- Last commit: examined head 58b3fae (58b3faea20e2d5f1a3e6beb6f59e279c30e1a679), base v18 (558b682).
- Next step: the builder fixes F1 and F2; this reviewer rechecks only the fix diff.
- Open decisions: none for the owner.

**58b3fae FAIL: 2 important**

Reviewed 2026-12-08 16:35 UTC, Fable 5.2, medium. The kit repo has no `REVIEW.md`, feature map or CI, so the four
checks the coordinator named are the rubric. Graphify does not index the kit; callers were read in the file.

## What ran

| Check | Result |
|---|---|
| `bun test ./hooks/ ./tests/` at 58b3fae | 106 pass, 0 fail (3 files) |
| The pull request's `hooks/rules.test.ts` and `tests/kit.test.ts` on v18's files | 85 pass, 21 fail |
| New test: bypassFlags, four plain steps | fails on v18 (`convert_to_draft` refused) |
| New test: `--check` reports `verify` blanks | fails on v18 (exit 0, "No blank left.") |
| New test: `--check` lists checks still watching | fails on v18 (no "Still watching" line) |
| New test: nine tenths of each limit | fails on v18 in both kits (CLAUDE.md, build, release, review, staged-path, visual-check, gauntlet) |
| New test: hooks are one copy | passes at head; on v18 it fails only because the new test file was copied in alone |
| Search of the whole tree for project names and the private game name | no match |
| Commit identity | author and committer are McThayDT; `Checked:` line present |

Rows at head (used / limit, cap at nine tenths): apps CLAUDE.md 160/180 (162), release 210/235 (211), review 80/90
(81), staged-path 90/100 (90), build 93/110 (99), owner-updates 40/45 (40), visual-check 73/90 (81), gauntlet 59/66
(59), REVIEW.md 47/60 (54). Games: 161, 208, 80, 88, 99, 40, 79, 59, 39 against the same caps. All inside.

## The ten fixes

| # | Fix | Generic | Checked by | Verdict |
|---|---|---|---|---|
| 1 | Row limits raised, kit kept within nine tenths | yes | `tests/kit.test.ts`, fails on v18 | pass |
| 2 | Graphify in CI: CLAUDE.md now agrees with Sized runs | yes | read: CLAUDE.md, `release` lines 14 and 74 agree | pass |
| 3 | Diff every kit file on setup and update | yes | read | pass, see N1 |
| 4 | One prompt pins tag v18 | yes | `git tag`: v18 is 558b682, the pinned sha | pass, see N3 |
| 5 | Apps Work sessions: all on the current slice | yes | read: no other "several slices" text left in apps | pass |
| 6 | Four plain pull request steps over REST | yes | new hook test, fails on v18 | pass |
| 7 | `--check` reports `verify` blanks | yes | new hook test, fails on v18 | code passes, rule text fails: F1 |
| 8 | `--check` lists checks still watching | yes | new hook test, fails on v18 | code passes, rule text fails: F2 |
| 9 | Pulse and recap check each other | yes | read | pass, see N2 |
| 10 | Slice-end row in the queue template | yes | read: agrees with Coordinator and Slice end in `staged-path` | pass |

Fix 6, read in `apiChecks`: the new return sits after the hand-off of other repositories and after the routes with
`merge` or `ready_for_review` are refused, so it reaches only this repository's pull requests. A method the hooks
cannot read, DELETE, PATCH, reviews, update-branch, merges, refs and a longer route stay refused (tested).
Fix 7: the nine blanks in `VERIFY_BLANKS` are exactly the nine in the `verify` template, the same file in both kits.

## Edge cases

The four in `build` (leaving mid-request, a slow or failed network, the smallest phone, WebKit) cannot happen here:
the change is rule text and a command-line hook, with no screen and no network call of its own. Edges of the change
itself:

- No `verify` skill file reads as no blanks (read in `checkSetup`); a `rules.json` with no check on observe prints no
  "Still watching" line (tested).
- An unreadable method on a plain route is refused (tested).
- A file exactly on its nine tenths cap passes (staged-path 90 of 90); one over fails (the v18 run).

## Findings

UNIT: `release` skill, Setup check, last line (`core/skill-release.md`, apps and games `release/SKILL.md`).
TAG: Important.
REQUIREMENT: no rule contradicts another; acceptance criterion 7.
REASON: the line says "`--check` reports its `<...>` blanks until then", and "then" reads as "the first screen
exists". The same setup check (the rule hooks item) and step 6 of the One prompt both demand "`--check` reports no
blank left" at setup, before any screen exists. Read that way, no new project can pass its setup.
EVIDENCE: `release/SKILL.md` line 28 against line 24 and `paste/one-prompt.md` step 6. The new test shows the meaning
intended: `--check` passes once the blanks are replaced with words.
EXPECTED: the line says the blanks are replaced with words (nothing to start yet, and how a session will know there
is a screen), and that `--check` reports any blank still left.
FIX: reword that one sentence in the three files. Measure the rows after: apps `release` is at 210 of a 211 cap.

UNIT: `release` skill, The hooks (`core/skill-release.md`, apps and games `release/SKILL.md`).
TAG: Important.
REQUIREMENT: no rule contradicts another.
REASON: "after its day the coordinator switches it" has the coordinator edit `.claude/hooks/rules.json` without the
owner. Three standing rules say otherwise.
EVIDENCE: CLAUDE.md, How work goes: "Rules and hooks changes (`CLAUDE.md`, the skills, `REVIEW.md`, the hooks) need
the owner's yes each time" and "The coordinator is long-lived and does no job". CLAUDE.md, Risk: `.claude/` is lane 3
(plan audit, one review, the owner's word). `staged-path`, Writing: the coordinator writes only `progress.md`,
`history.md`, `queue.md` and `owner-rules.md`.
EXPECTED: the line names who owns the switch without breaking those rules: the coordinator puts the switch in the
queue as a hooks change in its lane, and says where the owner's yes comes from (one card, or the yes that added the
check when it saw no false block).
FIX: reword that one sentence in the three files. Measure the rows after, as above.

UNIT: `release` skill, Setup check, "The kit's text". TAG: Nit (N1).
REASON: "kit-owned file" is not defined. The kit also ships files a project fills (`queue.md`, `history.md`, lessons
in `REVIEW.md`, `verify`, `this-repo`), and a formatter can reflow `rules.json`; their lines are neither a blank fill
nor an owner-rule line. EXPECTED: name the files compared, or the ones left out.

UNIT: `paste/project-instructions.md`, the pulse line. TAG: Nit (N2).
REASON: it lists what the pulse checks (queue, pull requests, silent threads, `main`) without the recap's last run,
and the pulse's prompt is written from it. EXPECTED: add the other task's last run to that list.

UNIT: `paste/one-prompt.md`, step 3. TAG: Nit (N3).
REASON: the pin is v18 while this release is 19, so "fetch again at the commit this page names" still fetches text
without these fixes until the pin moves. The pull request says so. EXPECTED: tag v19 and move the pin right after
the merge; the tag is the owner's step.

Note: fixes 2, 3, 4, 5, 9 and 10 are wording only and no test holds them; the kit has no text checks beyond rows.
