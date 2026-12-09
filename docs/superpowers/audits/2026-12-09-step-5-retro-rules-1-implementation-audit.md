# Step 5 retro rule changes: implementation audit 1 (Framework #174)

- Current task: the one review of Framework #174 (lane 3), reviewer Fable 5.2, medium, fresh; built nothing in step 5.
- Last commit: judged head eb2f19a (base `main` 86f838c); this file written 2026-12-09 02:24 UTC (`date`).
- Next step: the builder fixes I1 and I2 and messages this reviewer, which reads only the fix diff.
- Open decisions: the owner's yes on the rule changes (a card is open); the plan audit (Opus 5.5) runs beside this.

**eb2f19a FAIL: 2 important**

Read from `main` (86f838c): `REVIEW.md`, `CLAUDE.md`, `owner-rules.md`, the `review` skill. Then the pull request's
body, its criteria, `## Reaches` and the whole diff `origin/main...eb2f19a` (11 files, 572 added, 12 removed).
Graphify: not asked; the diff holds no code and no exported symbol. The feature map is untouched and no journey changes.

## What was checked, and how

| Check | Result |
|---|---|
| `bun test ./.claude/hooks/kit-match.test.ts ./.claude/hooks/rules-length.test.ts` at eb2f19a | 40 pass, 0 fail (run here, Bun 1.4.4) |
| `differences.json` adds and drops against the changed lines of `staged-path` and `REVIEW.md` | the same text, line for line; the kit-match "still needed" test passes |
| `verify` pause line against the shell | Save and Load are on the pause screen and each opens a screen, so each carries "›" (`saves.spec.ts` 677 to 678; `Button.svelte` `opens`; picture `audits-step-5-saves-example/computer-05-pause.png`); owner card 02:06 UTC is in `owner-rules.md` |
| Spec lines 149 and 626 (the saving sign) | match `SavingSign.svelte` lines 7 and 11 and `history.md` "Approved screens" (owner, 22:56 UTC); no other line of the spec still says "the game's box" or "the same everywhere" |
| Spec criterion 14 | follows D6; no "second New game" left in the spec |
| Queue statuses against GitHub | #158 to #162, #170, #172 merge commits and times match; #169 closed unmerged; #171, #173, #174 open (3, the limit) |
| Commits | 5, each by McThayDT, each with a `Checked:` line, no co-author or session line |
| Body | attribution lines first, preview link line, criteria, `## Reaches`, last line "Requested by **McThayDT**" |
| The live-state file | deleted before the review (eb2f19a) |

## CI at eb2f19a (every job ended)

gate, browser-all, browser 1 to 10 of 10, lint, test, typecheck, budgets, build, commit-authors (twice), preview,
private-names (twice), rules, plan: all success. None red, so no log to read.

## Edge cases

- Leaving mid-request: no code or screen changes; CI `browser 1 to 10 of 10` ran the journeys at eb2f19a, success. PASS.
- Slow or failed network: the same; nothing in the diff is reached by a request. PASS.
- The smallest phone: no picture changes; CI's small-phone profile ran in the browser pieces, success. PASS.
- WebKit: no WebKit here (a cloud container); CI's browser pieces ran it at eb2f19a, success. PASS.

## Findings

### I1

- UNIT: `docs/superpowers/audits/2026-12-09-step-5-saves-retrospective.md`, and the body's "02:2x UTC".
- TAG: Important.
- REQUIREMENT: `CLAUDE.md`, Report honestly: "Hashes, sizes and times are measured, never typed."
- REASON: the retrospective states times later than the commit that holds it.
- EVIDENCE: commit a0124c5 (the retrospective) has committer time 02:16:00 UTC; the file says it was written
  "02:12 to 02:40 UTC", that the slice was "still open at 02:40 UTC 12-09: about 8 h 40 so far", and its table has
  "SE-5 this retrospective, 02:08 to 02:40". The body says statuses were "read from GitHub at 02:2x UTC", after the
  last commit (eb2f19a, 02:16:05). `date` read 02:24 UTC while this audit was written.
- EXPECTED: every time in the file is one that was read (`date`, GitHub or a commit), and none is in the future of
  its own commit.
- FIX: correct those four times from `date` and the commits, and the "8 h 40" that follows from them. Files: the
  retrospective and the pull request body only.

### I2

- UNIT: `.claude/skills/staged-path/SKILL.md`, Slice end (and its `differences.json` entry).
- TAG: Important.
- REQUIREMENT: `CLAUDE.md`, Settings ("Change a number or a model here and nowhere else"): "Work sessions at once:
  5 at most, all on the current slice".
- REASON: the new line lets the next slice be planned while the current one wraps up, and `CLAUDE.md` still says
  every work session is on the current slice; the two rules files now disagree.
- EVIDENCE: `staged-path` line 30 at eb2f19a: "The next slice is planned meanwhile; its build waits."; `CLAUDE.md`
  line "Work sessions at once: 5 at most, all on the current slice, and at most 3 writing code". A pulse or a fresh
  session reading `CLAUDE.md` would call a step 6 planning thread a broken rule. The new line also does not say
  what the build waits for.
- EXPECTED: one story in both files, as the owner said (02:08 UTC: "one-thing-at-a-time refers to the slice"):
  one slice is built at a time; the next may be planned at slice end.
- FIX: either word the `CLAUDE.md` Settings line to allow the next slice's planning at slice end (with its
  `differences.json` entry, inside the 160-row limit, under the same owner yes), or say in the Slice end line that
  this planning is the one exception to that Settings line; and name what the build waits for (the retrospective's
  pull request being open, as the Retrospective line says). Files: `staged-path`, `CLAUDE.md` if chosen,
  `differences.json`, the body's rule list.

### N1

- UNIT: `REVIEW.md` lesson 3 of the new lines, and queue row 5-j. TAG: Nit.
- REASON: "(#152, #170 went red on `main`)": #152 was closed unmerged; its flake was seen on its own head
  (`flaky/2026-12-08-menus-stick-resume-two-workers.md` line 10, #152 head 3560509).
- EXPECTED: "seen on #152 and #170". FIX: those two lines (and the `differences.json` copy).

### N2

- UNIT: `docs/superpowers/history.md`, Lessons, the CI lesson. TAG: Nit.
- REASON: "turned `main` red four times": the retrospective's own Flakes row counts four red runs of which two were
  on pull request heads (#162 f9f5040, #172 1821cda).
- EXPECTED: "four red runs, on `main` and on pull requests". FIX: that line.

### N3

- UNIT: `staged-path` Retrospective line, `review` line 29, `gauntlet` line 13 (all untouched). TAG: Nit.
- REASON: they still speak of an order ("The last stage of every slice", "the first step of every slice's end",
  "in the order `staged-path` gives") that the new Slice end line no longer gives; the retrospective now starts
  before the owner's walk.
- EXPECTED: fixed when those files are next touched, or upstream with O6.

## Notes, not findings

- `staged-path` is at 90 of 90 rows and `REVIEW.md` at 60 of 60; the retrospective says so.
- The reviewer replays were done by reading the prompt, not by running a reviewer; the retrospective says so plainly.
- The Gauntlet did not run in step 5; the retrospective reports it as a rule not followed.
- A session hook refused `git grep` from a second worktree of this repo in `/tmp` ("The rule hooks of /tmp/fw174
  were not run for this call"); the same reads were then made from the checkout itself. Reported, not worked around.
