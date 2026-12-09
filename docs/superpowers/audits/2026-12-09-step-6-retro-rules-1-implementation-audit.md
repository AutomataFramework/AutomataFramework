# Step 6 retro rule change: implementation audit 1 (Framework #189)

- Current task: the one review of Framework #189 (lane 3), reviewer Fable 5.2, medium, fresh; built nothing in step 6.
- Last commit: judged head f760383 (base `main` df27703); this file written 2026-12-09 11:17 UTC (`date`).
- Next step: none for this reviewer unless the head moves; the builder cherry-picks this file and asks for a recheck
  of the new head in words.
- Open decisions: the owner's yes on the `REVIEW.md` change (a card is open); the plan audit (Opus 5.5) runs beside this.

**f760383 PASS**

Read from `main` (df27703): `REVIEW.md`, `CLAUDE.md`, the `review` skill, `staged-path` (Slice end, Retrospective).
Then the pull request's body, its criteria, `## Reaches` and the whole diff `origin/main...f760383` (7 files, 512
added, 20 removed). Graphify: not asked; the diff holds no code and no exported symbol, so there is no caller to
check. The feature map is untouched and no journey changes. No test, golden or `verify` step is changed or deleted.

## What was checked, and how

| Check | Result |
|---|---|
| `bun test ./.claude/hooks/kit-match.test.ts ./.claude/hooks/rules-length.test.ts` at f760383 | 40 pass, 0 fail (run here, Bun 1.4.4) |
| `differences.json` against the two changed rows of `REVIEW.md` | the same text, line for line; `REVIEW.md` stays at 60 rows |
| The reworded lesson's form | trigger (`packages/shell/src/`), what to look for (a real example's 212 px box, Normal and Bigger text 2, a word cut or broken), the failure behind it (steps 5 and 6): all there, in two rows |
| Merge commits and times against GitHub | #175 8a43f40 02:57; #177 46812cb 07:39; #183 200acf0 06:10; #186 df27703 10:33; #187 223dc1b 09:39; Examples #75 a0ccc7a 09:16; Site #170 4154ec5 09:49; #189 created 11:04:48: all as the retrospective and the queue say |
| Verdict lines against GitHub | cc9132a PASS (#175), a4e5a6e PASS (#177, 07:34), 2d34a18 PASS (#186, 10:28), 5c27476 PASS (Examples #75), c62c1fb PASS (Site #170): as row 6 says |
| Durations | 8 h 14 (efc7d5d 02:18:57 to 10:33:18); #186 1 h 34 (08:59:40 to 10:33:18); 19 minutes for #175 (02:38:10 to 02:57:23); F2's 1 h 17 (09:16:40 to 10:33:18); the merge queue's 26 minutes: each follows from the times read |
| Times against their own commit | "read from GitHub 11:08 UTC" and commit f760383 at 11:08:40; none in the future of its commit (step 5's I1 does not repeat) |
| Plan audit verdicts | efc7d5d FAIL 3, 51f378c PASS, e683008 FAIL 2 in plan audits 1 to 3 on `main`; cc9132a PASS on #175 |
| The owner's 07:11 UTC words | the project chat holds the message at 07:11:29 UTC, word for word: "Do not wait for me to approve things like that"; `history.md` and `owner-rules.md` quote it exactly and add no scope it does not have (a reviewer's own PASS line and the merge it allows) |
| The walk's audit | 876a9a9 is 8f7179f's file unchanged (`git diff` empty); 208 lines with `\| PASS \|`, no FAIL line; it names the three commits it walked |
| The design round | 3ee38f0 holds F1, F2, P1 and P2 as the retrospective and rows 6-d, 6-p and 6-x say |
| Budgets | `bun scripts/check-line-budgets.ts`: `shell/touch` 457 of 460, `shell/pieces` 1228 of 1228, as the retrospective says |
| Flaky records with no `Closed` line | two (loading bar on tablet, test-game build with two workers), as the retrospective says; all five dated 2026-12-09 are closed |
| The new queue rows | 6-f, 6-i, 6-p, 6-n, 6-x each have a fix, a check, a lane and a wait; rows 6-s and 6-o exist for the waits they name; the Site's held small-phone row exists in the Site's `queue.md` |
| Open pull requests | #188, #189, #190: 3, the limit |
| Commits | 3, each McThayDT as author and committer, each with a `Checked:` line, no co-author or session line |
| Body | attribution lines first, the preview link line, lane, criteria, `## Reaches`, last line "Requested by **McThayDT**" |
| The live-state file | gone at f760383; the four lines are atop the retrospective |

## CI at f760383 (every job ended)

gate, browser-all, browser 1 to 10 of 10, lint, test, typecheck, budgets, build, preview, rules, plan,
commit-authors (three times), private-names (twice): all success. One more `private-names` job (run 48288398015,
11:08:53 to 11:09:09) was cancelled: its log ends in the runner's clean-up with no failed step, and the run that
replaced it (48288449459, started 11:09:13 at the same head) is green. None red.

## Edge cases

- Leaving mid-request: no code or screen changes; CI `browser 1 to 10 of 10` ran the journeys at f760383, success. PASS.
- Slow or failed network: the same; nothing in the diff is reached by a request. PASS.
- The smallest phone: no picture changes; CI's small-phone profile ran in the browser pieces, success. PASS.
- WebKit: no WebKit here (a cloud container); CI's browser pieces ran it at f760383, success. PASS.

## Findings

No Important finding.

### N1

- UNIT: `docs/superpowers/audits/2026-12-09-step-6-sound-retrospective.md` (its first lines) and queue row 6-r. TAG: Nit.
- REQUIREMENT: `CLAUDE.md` Settings: "Retrospective: Opus 5.5, medium".
- REASON: the retrospective ran on Fable 5.2, medium (its own first line says so), row 6-r in the same diff still
  says "a fresh thread (Opus 5.5, medium)", and nowhere is the difference from Settings named. Step 5's ran on Opus.
- EXPECTED: the retrospective says it as a rule not followed, with who chose the model and why, as step 5's did for
  the Gauntlet. FIX: one line in the retrospective and row 6-r's status. Nothing can be run again for it.

### N2

- UNIT: the retrospective, "What slowed step 6", item 2. TAG: Nit.
- REASON: "A pass line waited 56 minutes (06:14 to 07:10)" counts from 1eed291, which is the commit of the audit that
  said FAIL (baaba9f FAIL: 2 important). When the reviewer gave its PASS is not read from anywhere; the item itself
  says the recheck is inside the gap. The 56 minutes is an upper bound, not a measure of the wait.
- EXPECTED: "at most 56 minutes". FIX: that line and the "56 minutes" it feeds.

### N3

- UNIT: `REVIEW.md`, the reworded lesson (and its `differences.json` copy). TAG: Nit.
- REASON: "Steps 5 and 6: F1, F2, E2 and P1 hid there" reads as if F1 and F2 were step 6's too; step 6's own F1 (the
  top bar, in the Site's 310 px frame) and F2 (the pin) did not hide in the 212 px box. And row 6-p says P1 also shows
  with the dyslexia-friendly letters and in Spanish at Bigger text 1, which "Normal and Bigger text 2" alone does not
  reach; the `history.md` lesson for the critic's brief does name the letters and both languages.
- EXPECTED: "Step 5's F1 and F2, step 6's E2 and P1", and the letters named if two rows can hold them. FIX: when the
  lesson is next touched (the file is at 60 of 60 rows).

### N4

- UNIT: `docs/superpowers/owner-rules.md`, the new line. TAG: Nit.
- REASON: the 07:11 UTC line sits after the 08:35 UTC line, and the file says each line is written in the turn it is
  given; this one was owed for four hours. The line itself is exact.
- EXPECTED: in time order, or left as is; no reader is misled.

## Notes, not findings

- The reviewer replays were done by reading the prompt, not by running a reviewer; the retrospective and the body
  say so plainly.
- The retrospective's "07:15" (the merge queue took #177 out) and "about 15 minutes" (the lead's stall) are the
  coordinator's word and are marked so, or follow from the 07:18 comment on #177; they were not read again here.
- The pull request is lane 3 for the `REVIEW.md` change alone: this PASS is the review only. The merge still needs
  the plan audit's PASS and the owner's yes on the card.
