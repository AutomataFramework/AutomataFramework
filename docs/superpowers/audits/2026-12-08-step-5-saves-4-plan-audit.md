# Plan audit 4: roadmap step 5, saves (owner answers on D4, D5 and D7's card)

- Current task: plan audit of Framework draft #160, the diff f9acdd0..ca9b482 only (spec, queue rows 5 and 5-t,
  `owner-rules.md`, the live-state file).
- Last commit examined: ca9b482. Audit written 2026-12-08T19:43Z.
- Next step: none; the planner posts the verdict.
- Open decisions: D3 (the Gauntlet bar) is the owner's and stays open (allowed).

Auditor: Opus 5.5, medium, the same auditor as rounds 1 to 3.

**Verdict: ca9b482 PASS.**

## Verified

- The three answers are recorded with their times in `owner-rules.md` and the spec: D7's card 19:10 UTC "Yes, save
  as they leave"; D4 19:41 UTC "Split the three parts"; D5 19:41 UTC "Yes, add delete now". Each is the answer the
  spec was already written on, so no criterion, file, budget or task changes beyond dropping the "other answer"
  and "if the owner says no" branches.
- No stray branch left: the remaining "recommended" (lines 55, 97, 107) each say "as recommended" next to an
  answer; no "struck if", "skipped if" or "waits for D4/D5/D7" remains. The Units table's S5-1 row waits on no
  owner decision and still checks criteria 1 to 13b. Only D3 is open, and only the Gauntlet waits on it.
- The mid-save edge case now keeps both sets of 20 runs (at a checkpoint, and away from one with the hidden-page
  save), matching criterion 13b.
- The 19:10 UTC owner line ("Yes, and for later spec PRs here") is written with its scope: step 5 spec pull
  requests in the thread "Plan step 5 Saves example".

## Nits

- N1. Queue row 5-t still says "a small picture from just before pausing" (part 29's words); D7 moved the moment
  to when the save is made, as the spec says. Reword when the row is next touched.
