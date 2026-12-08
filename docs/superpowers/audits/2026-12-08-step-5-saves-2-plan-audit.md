# Plan audit 2: roadmap step 5, saves (Save and Load from pause)

- Current task: plan audit of Framework draft #159, the diff e3ffb9a..85c5828 only (spec, queue rows 5 and 5-t,
  `owner-rules.md`, the live-state file).
- Last commit examined: 85c5828. Audit written 2026-12-08T18:59Z.
- Next step: the planner fixes I1; this auditor rechecks only that fix.
- Open decisions: D2 to D6 are the owner's and stay open (allowed).

Auditor: Opus 5.5, medium, the same auditor as round 1. Read: the diff above; the starter template's files at
e3ffb9a (`git ls-tree packages/create-automata/template`); `REVIEW.md`'s lesson on the template; the mockup at
version 1796756219-7884 (19 boards, the three new ones: "Pause with Save and Load", "Save: pick a slot", "The
save-over question", each on small phone and computer).

**Verdict: 85c5828 FAIL: 1 important.**

## Verified (no finding)

- D1 is written as the owner answered it (card 18:55 UTC and the typed line), in the spec and in `owner-rules.md`.
- D6 follows from D1, is asked as a card with a recommendation, and only task S5-1.9a waits on it. Criterion 10's
  relaxation is bounded to the steps D6 changes, each named with why in the pull request.
- Criterion 13 covers: a screen file lists Save and Load (never the shell); Autosave never offered as a Save
  target; save-over question with "Keep it" as main and focus; a newer version's save never written over; a failed
  write keeps the old save; touch, keys and pad; criterion 7's measures on the new screens.
- Mockup first: the new screens have boards on both sizes, and the tasks wait for the owner's OK (D2).
- Budgets: saves 350, play 600, total 8250, with the arithmetic shown. Words in English and Spanish.
- Owner rules: no "Bring in a save" added anywhere; names in full words; no 2D/3D thing added.

## Findings

### I1. Important: the starter template change is half planned and contradicts the spec's own boundary

- UNIT: spec "Boundaries" (Not changed), Files row "the test game's and the starter's screen and flow files",
  "Reaches" (starter bullet).
- REQUIREMENT: criterion 13 (Load from pause opens "Your saves"); `REVIEW.md` lesson: a changed template lists every
  reader, naming `scripts/check-line-budgets.ts` and `packages/tools/tests/lib/tools.ts` (`templateGame`).
- REASON: three gaps. (a) "Not changed" still says "the starter's files (it lists no saves screen, so no reader of
  the template is reached)", while criterion 13, the Files table, Reaches, S5-1.9a and "Calls made in writing" now
  change them. (b) The starter has no saves screen today (`public/screens/` holds flow, hud, menu, pause, win), so
  its Load button has nowhere to go; the Files row adds only `save.json`. (c) Reaches names the newcomer journey,
  `automata check` and "the layout test", but not the two readers the lesson names.
- EVIDENCE: spec at 85c5828 lines 290-292 vs 202, 382-383, 434; `packages/create-automata/template/public/screens/`;
  `scripts/check-line-budgets.ts:16` (`'create-automata/template': 700`); `packages/tools/tests/lib/tools.ts:18`.
- EXPECTED: one story: the starter changes, its new screen files (save list and saves list) are named, and every
  reader of the template is listed.
- FIX: spec text only: drop the starter from "Not changed"; the Files row names both new starter screen files
  (the save list and "Your saves") and the starter's `messages/en.json` if its buttons take words there; Reaches
  adds `scripts/check-line-budgets.ts` (the template's 700 budget) and `packages/tools/tests/lib/tools.ts`
  (`templateGame`).

### Nits

- N1. Load asks nothing first "because pausing has just written the Autosave". If that pause's save failed
  (criterion 9), Load loses the run silently. Say what Load does then (ask first, or keep the notice on the Load
  screen), or say it is accepted.
- N2. The starter ships English words only (`messages/en.json`); say whether Save and Load in the starter come from
  the shell's words (English and Spanish) or the starter's own.

## Edge cases (plan only; unchanged from round 1 except:)

- The smallest phone: the pause screen with four buttons is measured sideways too, scrolling inside its panel.
  PASS (plan).
