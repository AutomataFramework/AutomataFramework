# Plan audit 4 (recheck): the fix for plan audit 3's I1

- Task: recheck only the fix for I1 of plan audit 3 (`9a6a844 FAIL: 1 important`), Framework #155.
- Commit examined: head 76a966a (fix diff 9a6a844..76a966a: the plan, `owner-rules.md`, and audit 3's cherry-pick).
- Next step: none for this auditor.
- Open decisions: none.

Auditor: Opus 5.5, medium, the same session as plan audits 1 to 3.

## Verdict

76a966a PASS

## I1, fixed (option a)

- The plan's AC9 again holds the full-run aim, worded as it was before 34bda0c ("a full run (which is what a shell
  change nearly is) gets its result in under 3 minutes ... a target with a fallback, not a promise"). It adds the
  owner's small-change sentence, dated 16:36 UTC.
- The words "a full run is not held to 3 minutes" are gone from "If the run is still over 3 minutes"; the section is
  back to its text at plan audit 2.
- The `owner-rules.md` line quotes the coordinator's question word for word, then the "Yes" and its three points: the
  small-change target, the merge queue running everything, and the 1-minute aim dropped. It adds nothing else.
- #155's body (read from GitHub at 76a966a) says "The full-run aim (AC9) is unchanged" under Lane. It also says "this
  full run misses 3 minutes by 1:58", and that the next lever is the owner's choice under the plan's fallback.
- AC10, the boundary line and the SZ-read row are unchanged since audit 3, which found them sound.
