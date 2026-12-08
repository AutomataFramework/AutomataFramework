# Step 5 Saves (S5-1), pull request #162: implementation audit 2 (recheck of the fixes)

- Current task: recheck of the fixes to audit 1 on pull request #162, done.
- Last commit: this audit file only (the reviewer changes nothing else).
- Next step: the builder cherry-picks this file, deletes its live-state files, and asks one recheck in words of
  the final head before the verdict comment and the merge.
- Open decisions: none. (The `verify` skill's old pause list still needs the owner's yes; nit N5, not blocking.)

**b05e9e4 PASS**

Commit examined: b05e9e4908ea08784edb3ed58aef0ecaca962048. Read: only the fix diff 028c82c..b05e9e4 (two
commits, be6711d and b05e9e4, both authored by McThayDT) and the pull request's body. Written 2026-12-08 23:10
UTC. Nothing was run here this round; the evidence is the diff, the builder's stated red-then-green runs and CI
at this commit.

## Each finding of audit 1

- I1 fixed. Test "11:" in `saves.spec.ts` now wraps every animation frame, times it whole and keeps the time of
  a frame in which the Autosave was written; a write outside a frame is counted and fails the test
  (`outsideFrames` must be 0). The builder reports it failed with a 60 ms slowed write (median 69.6 ms against
  34), then passed. The change is in the test file only.
- I2 fixed. `## Reaches` now names the template's readers, the parts table's readers and core's `createSaves`
  callers, each with the run that covered it. The preview link line is there and the last line is "Requested by
  **McThayDT**".
- I3 fixed. `askFirst` in `navigate.ts` remembers which button of the screen asked and, on any answer but yes,
  gives it the focus back once the screen is drawn again. With no button focused (touch) it does nothing. The
  journeys now assert it for save-over (the card), load (the card), leave (Main menu) and delete (the bin).
- I4 fixed. The `ways` loop in `saves.spec.ts` now plays five ticks, answers "Load Save 1?" and "Leave the
  game?" by touch, keys and pad (Escape or B on the leave question), then loads by Load and leaves by Leave,
  with no event or mouse shortcut left in that part.
- I5 fixed. `history.md` "Approved screens" holds the line for #162 at 0f09b76 with the owner's "Approved" of
  22:56 UTC and the pictures' link, naming the sign's place.

## Scope of the fix

Only `navigate.ts` (three one-line shortenings beside the fix, to stay in budget; same behaviour),
`saves.spec.ts` and `history.md` changed. No check was weakened; the changed journey steps are stricter. Nits N1
to N7 of audit 1 stand as notes for when their files are next touched.

## Edge cases

- Leaving mid-request: unchanged by the fix (no network; the hidden-page save is one synchronous step).
- Slow or failed network: unchanged by the fix; none is used.
- Smallest phone: the fix draws nothing new; the small-phone journeys passed in CI.
- WebKit: CI jobs "browser 1 of 10" to "browser 10 of 10" and "browser-all" (the tablet profile runs WebKit),
  all green at b05e9e4.

## CI at b05e9e4 (run 48183064615)

gate success; browser-all success; browser 1 of 10 to 10 of 10 success (ten jobs); test success; budgets
success; typecheck success; build success; lint success; rules success; plan success; private-names success;
commit-authors success; preview success (run 48183064596). The later private-names and commit-authors runs
(48183064740, 48183135033) also passed. No job failed or was cancelled.
