# Plan audit 3 (recheck): the 3-minute target after the owner's 16:36 UTC answer

- Task: recheck commit 34bda0c, which edits the plan's AC9, AC10, one boundary and "If the run is still over 3
  minutes", plus `owner-rules.md` and the SZ-read queue row. Framework #155, branch `claude/sized-ci-runs-1796748663`.
- Commit examined: head 9a6a844 (34bda0c is the only commit after plan audit 2 that touches these lines).
- Next step: the builder fixes I1; this auditor rechecks only that fix.
- Open decisions: none, if the fix below is taken; else one owner card (option b).

Auditor: Opus 5.5, medium, the same session as plan audits 1 and 2.

## Verdict

9a6a844 FAIL: 1 important

## The owner's answer, as read

- 16:35:49 UTC, owner: "I don't think that's possible" (about the kit's 1-minute aim).
- 16:35:53 UTC, coordinator: "Agreed, a full run of all 520 browser tests won't fit in 1 minute. The aim only fits a
  small change that reaches a handful of tests. I'll keep 'under 3 minutes for a small change' as our real target,
  still run everything in the merge queue, and drop the 1-minute aim from the plan. Does that work for you?"
- 16:36:10 UTC, owner: "Yes".

So the owner said yes to three things: under 3 minutes is the target for a small change; the merge queue still runs
everything; the 1-minute aim is dropped. The question was about 1 minute. It did not ask whether a full run, or a
shell change like #145, may now miss 3 minutes.

## Important

**I1. The edit records an exemption the owner was not asked about.**
UNIT: the plan's AC9 and "If the run is still over 3 minutes"; `docs/superpowers/owner-rules.md` (new last line).
TAG: Important. REQUIREMENT: the spec's criterion 7, approved by the owner at 14:44 UTC ("a shell-only change like #145
gets its result in under 3 minutes"); CLAUDE.md "never ... weaken a criterion" and "Report honestly"; owner-rules.md
holds the owner's instructions.
REASON: 34bda0c says "`main`, the merge queue and a change that reaches nearly everything run in full and are not held
to it", in the plan (AC9, the fallback section) and in `owner-rules.md` as the owner's 16:36 UTC rule. The owner's yes
covered dropping the 1-minute aim and naming the small-change target. It did not cover taking the 3-minute aim off a
full run or a shell change. That aim came from criterion 7, which the owner approved. Before 34bda0c the plan's AC9 kept
that aim as "a target with a fallback". Now the plan drops it, and the owner-rules line credits the owner with
dropping it.
EVIDENCE: `git show 34bda0c`, AC9 hunk ("A full run (`main`, the merge queue, and a change that reaches nearly
everything) is measured but not held to it") and the `owner-rules.md` line. #155's body: "A full run is 1:58 over 3
minutes. By the owner's answer (16:36 UTC) a full run is not held to the 3-minute target".
EXPECTED: the files say only what the owner answered, and the full-run aim stays as it was before 34bda0c. That costs
the build nothing: AC9 still passes when the run is over 3 minutes, as long as the body reports by how much and the
next lever is left to the owner.
FIX, either:
(a) recommended, notes only. In AC9, keep the new small-change sentence. Put back "a full run (which is what a shell
change nearly is) is measured against 3 minutes, a target with a fallback". In the fallback section, drop "a full run is
not held to 3 minutes". In the `owner-rules.md` line, record only the quoted question and the "Yes", and its three
points, without "a change that reaches nearly everything ... not held to it". In #155's body, change "By the owner's
answer a full run is not held to the 3-minute target" to say that the full run misses the 3-minute aim by 1:58 and that
the next lever is the owner's choice. Files: the plan, `owner-rules.md`, #155's body.
(b) Ask the owner one card: "A full run takes 4:58. Is under 3 minutes for a full run (like #145's shell change)
dropped too?" Keep the 34bda0c wording only if the answer is yes.

## Checked and sound

- The 1-minute median is dropped in the boundary line, with the reason and the owner's date. That matches the answer.
- AC10 and the SZ-read row now read the "some" and "none" runs against 3 minutes, with each run's mode, and they still
  report the numbers as they are. That matches "under 3 minutes for a small change". No read-back is removed: the next
  10 `main` runs are still read.
- The merge queue and `main` still run everything (rule 1, unchanged). That matches "still run everything in the merge
  queue".
- No build step, check or test changes in 34bda0c. `owner-rules.md` gains one dated line and the queue row changes in
  place.
