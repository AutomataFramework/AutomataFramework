e683008 FAIL: 2 important

- Current task: plan audit 3 of step 6 Sound, the recheck after main d9a29b1 (step 5's retrospective, #174) was merged into Framework #175.
- Last commit: read e683008 on `claude/project-thread-hfhym6` (merge of main d9a29b1), 2026-12-09T02:5xZ.
- Next step: the planner fixes J1 and J2; this auditor rechecks only that change.
- Open decisions: none.

# Plan audit 3: step 6, Sound (after the merge of main d9a29b1)

Auditor: Opus 5.5, medium, the same thread as audits 1 and 2.

## The merge itself: clean

- `git diff 99775a7 e683008` touches no step 6 file: the spec and audits 1 and 2 are byte for byte as at 99775a7.
- `git diff origin/main e683008 --stat`: only the spec, `queue.md` (+ rows 6, 6-t, 6-q, 6-w to 6-r), `owner-rules.md`
  (+3 lines) and the two audit files.
- `owner-rules.md`: main's four 2026-12-09 lines are kept word for word; the step 6 lines (02:13 mockup, 02:22 split,
  02:22 bar) sit in time order; this branch's 02:08 line is dropped because main's 02:06/02:08 line holds it. Right.

## What main brought that the spec does not yet follow

### J1. The slice end order changed in `staged-path`; the spec and row 6-r still use the old order

- UNIT: the Units table (SE-5 "Waits on: SE-4"), "Step 7 starts when SE-5's pull request is open", queue row 6-r
  (waits on 6-o).
- TAG: Important.
- REQUIREMENT: `staged-path` at d9a29b1 (#174): "Every slice closes with an end-to-end walk and one design round side
  by side, the screens page once, the owner's walk, and the retrospective, begun once both have audits. The next slice
  is planned meanwhile ... The next slice's build starts once that pull request is open".
- REASON: the spec has the retrospective wait for the owner's walk, which the new rule removes (step 5's retro cut 2:
  "the retrospective as soon as both have audits"); and it says step 7 "starts", where only step 7's build waits.
- EVIDENCE: `git diff 86f838c origin/main -- .claude/skills/staged-path/SKILL.md`; spec Units table SE-5 row and
  the line after it; `queue.md` row 6-r at e683008.
- EXPECTED: SE-5 and row 6-r wait on SE-1 and SE-2 having their audits (6-w and 6-d); "step 7's build starts when
  SE-5's pull request is open, or nothing was learned; step 7 is planned meanwhile".
- FIX: the spec's Units table SE-5 row and the sentence under it; `queue.md` row 6-r's wait and its last sentence.

### J2. The 212 px game box: 4-m now carries E2, and `REVIEW.md` asks every shell screen to be measured there

- UNIT: criteria 9, 18 and 20; Edge cases "The smallest phone"; the folded row 4-m.
- TAG: Important.
- REQUIREMENT: `REVIEW.md` lesson added by #174: "A shell screen or question (`packages/shell/src/`): measured at 640
  by 360 inside the Examples' 212 px game box too, and a word broken mid-word is a cut word (Important)"; `staged-path`
  Handoff: the plan carries the lessons whose trigger its work matches; queue row 4-m at d9a29b1 now also holds design
  round E2 (with the can't-keep-saves notice on, the pause screen inside the example's 212 px box shows the title, the
  notice and only a sliver of Resume).
- REASON: S6-1 changes shell screens (the Sound screen's fifth row, the pop-ups' place, the paired menu buttons), so
  the lesson's trigger matches; the spec measures at the three profiles and the 667 by 375 sideways phone only, and
  criterion 20 and the self-review count 4-m as covered without E2. The one reviewer of S6-1 would call this Important.
- EVIDENCE: `REVIEW.md` and `queue.md` row 4-m at origin/main d9a29b1; spec criteria 9, 18, 20 and "Edge cases" at
  e683008 (no 640 by 360 or 212 px measure).
- EXPECTED: criteria 9, 18 and 20 are also measured at 640 by 360 inside a 212 px game box (the Sound screen's five
  rows, the notice clear of title, buttons and Back, every menu/pause/win button in view), with "a word broken
  mid-word is a cut word"; criterion 20 (or 18) covers E2: with the can't-keep-saves notice on, the pause screen's
  title and every button show whole in that box.
- FIX: the spec's criteria 9, 18 and 20, the "smallest phone" edge case and the self-review's 4-m line; S6-1e's
  `small-screens.spec.ts` and S6-1c's `sound.spec.ts` gain the 640 by 360, 212 px case. Spec only; no part's files
  change owner.

## Not a finding

- The new `REVIEW.md` lesson on keys held across frames: the spec's Global constraints already say a browser test taps.
- The new lesson that a new check names the change that turned it red: a build-time rule for the builders and the
  reviewer; nothing in the spec contradicts it.
- `verify`'s pause line now lists Save and Load: S6-1.10's `verify` drive of pause reads the skill as it is.
- `history.md` lesson L1 (ask all open choices together): step 6's D1 to D3 are answered.

## Edge cases

As audit 2, except "the smallest phone", which now also needs the 212 px box (J2).

## Verdict

e683008 FAIL: 2 important (J1, J2). Both are spec and `queue.md` edits.
