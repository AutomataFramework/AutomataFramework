# Plan audit 3: roadmap step 5, saves (D2 answered, D7 autosave at checkpoints)

- Current task: plan audit of Framework draft #159, the diff a3ea7db..df99f12 only (spec, queue rows 5 and 5-t,
  `owner-rules.md`, the live-state file).
- Last commit examined: df99f12. Audit written 2026-12-08T19:06Z.
- Next step: the planner fixes I1 and I2; this auditor rechecks only that fix.
- Open decisions: D3 to D5 and D7's hidden-page card are the owner's and stay open (allowed).

Auditor: Opus 5.5, medium, the same auditor as rounds 1 and 2.

**Verdict: df99f12 FAIL: 2 important.**

## Verified (no finding)

- D2 and D7 are written as the owner said them (19:01 and 19:02 UTC), in the spec and in `owner-rules.md`.
- Criterion 5: Autosave always first, with a `savesInOrder` unit case where a Save is newer. Layout sketch matches.
- Criterion 13b: `checkpoint()` is a context mark, not state, with a hash test; many calls are one save; a winning
  or losing step saves nothing; pause writes nothing (journey reads storage); the leave/load question with "Keep
  playing" as main; the sign measured against the HUD and on-screen buttons in play. Words in en and es.
- Boundaries: step 14 keeps level checkpoints, coming back at one and their sound; only the call comes forward.
- Mockup: "The load question" and "The leave question" boards exist (version 1796756667-f8ad, as the planner says).
- Budgets: play 650, total 8300, arithmetic shown. Builder time raised to 10 h with the reason.

## Findings

### I1. Important: text that still has pausing make a save, against D7

- UNIT: criterion 8, the edge cases, task S5-1.10, "Calls made in writing".
- REQUIREMENT: D7 / criterion 13b ("Pausing writes nothing"); the spec must be one story, since its criteria are
  the stop condition.
- REASON: four places still assume a pause saves:
  - criterion 8 (line 199): the journey sees the sign "gone by 600 ms after pause"; no save happens on pause now.
  - "Calls made in writing" (line 590): "Loading from pause asks nothing first, because pausing has just written
    the Autosave", which contradicts 13b's question.
  - edge case "a slow or failed network" (line 318): "goes offline after the page loads, pauses, opens 'Your
    saves' and loads the save"; with no checkpoint or Save by hand there is no new save to load. Edge case
    "leaves mid-save" (lines 310-313) rests on the hidden-page autosave, which waits on D7's open card; it does
    not say what the test does if the owner answers no.
  - S5-1.10 (line 570): `verify` drives "new game, pause, reload, Continue"; a pause alone no longer gives Continue
    a new save.
- EVIDENCE: spec at df99f12, the lines above.
- EXPECTED: each says what makes the save (a checkpoint, a Save by hand, or the hidden page if D7's card is yes).
- FIX: spec text only, those four places: criterion 8 times from the save (a checkpoint or a Save by hand); delete
  or rewrite line 590; the offline case reaches a checkpoint before going offline; the mid-save case says it
  hides the page right after a checkpoint (or Save by hand) if D7's card is answered no; S5-1.10 drives new game,
  a checkpoint, reload, Continue.

### I2. Important: criterion 13b is not in S5-1's stop condition

- UNIT: the Units table, S5-1 row.
- REQUIREMENT: CLAUDE.md "acceptance criteria are its stop condition".
- REASON: the S5-1 row's Output and Check columns say "criteria 1 to 13a"; 13b (checkpoints and the leave
  question) is not in them, so S5-1 could be called done without it.
- EVIDENCE: spec at df99f12, the Units table, S5-1 row.
- EXPECTED: "criteria 1 to 13b" in both columns, and "D7's card only for the hidden-page save" in Waits on.
- FIX: that one row.

### Nits

- N1. "Settled by the owner, not reopened" now reads "a picture of the game as it was saved", but the owner's part
  29 answer said "from just before pausing". The change follows D7; say so in that line ("as D7 moves it").
- N2. Mockup board "The saving sign, in play (from step 14)": after D7 it is step 5; retitle it.
