Current task: lane 3 review of the "looks apart" rule (AutomataFramework#74, AutomataFrameworkExamples#50).
Last commit: none of mine on either PR (read-only; this audit only).
Next step: builder merges `main` into Framework #74 (now holding #70's Time-chip fix) and watches CI go green.
Open decisions: none.

# Timed preview screenshots, implementation audit 1

Reviewer: Fable 5.2, medium. Written 2026-12-02 02:33 UTC.

- AutomataFramework#74 at **cf51c40**: **PASS**, 0 Important, 2 Nits.
- AutomataFrameworkExamples#50 at **4017cbc**: **PASS**, 0 Important, 1 Nit.

Audit all of your work for completeness, consistency, cohesion, and harmony, both within itself and relative to the spec
and relative to the codebase. Assume nothing. Verify everything. Investigate any incomplete implementations or
incomplete integrations. Do your best work.

## What was read

- `REVIEW.md`, `docs/superpowers/features.md` and both skills from `main` (Framework ea753d7, Examples 1b25b6e).
- Both PR bodies (criteria, `## Reaches`, checks run) and the full diffs `origin/main...<head>`.
- Graphify: `packages/shell/tests/lib/fixture.ts` (Framework, index 44dce83) is imported by 9 journey specs plus
  `test-game.ts`; `harness/screen.ts` (Examples, index 1b25b6e) is imported only by `harness/cases/1a/first-four.ts`.
  Both PRs only add exports (`looksApart`, `Look`); no existing symbol changes, so `## Reaches` is complete in both.
- Framework #70 (Time chip fix, ad78440) is merged to `main` as ea753d7, so the expected red on #74 has cleared upstream.

## 1. The rule matches the owner's words

Owner, 2026-12-02 02:25 UTC: "in general we should have screenshots taken for previews done e2e a few seconds apart".

- `visual-check` "Looks apart" (both repos, same text bar the last word): every review, walk or check of a running
  preview looks at play twice in real time, ~0.5 s and 3 s+ later, reads every on-screen number at both, and a value
  that should change but reads the same is Important; both pictures go in the audit. That is the owner's rule, made
  checkable. It does not clash with the existing still-frame rule (set moments for pixel comparison): the new text says
  still frames prove the look, not that the game runs. PASS.
- `review` end-to-end walk gets one pointer line (review stays at 79 of 80 rows per the PR; the rules job is green on
  Examples). PASS.
- `owner-rules.md`: one dated line with the quote, the reading and the origin (#70). PASS.
- The rule says "Important", which matches the review skill's tags. PASS.

## 2. The helper truly detects a frozen screen

**Framework `looksApart(page, name, { first, apart })`:** waits on real time (`Date.now()` loop around
`waitForTimeout`, so an early wake cannot shorten the gap), reads every `.hud .chip[aria-label]` as label to `<b>` text
(matches `Hud.svelte`: `aria-label` is the translated label, the value sits in `<b>`), takes a full screenshot and
attaches it as `<name>-1` / `<name>-2`. The second look is timed from the first look's `at`, not from when its
screenshot finished, so the gap is at least `apart`.
`live.spec.ts`: the test game's Time chip is `Math.max(0, Math.ceil(ticksLeft / 60))` from 360 ticks (ad78440). At
~0.5 s it reads 6, at ~3.5 s it reads 3; the test asks for a drop of 2 or more and for the two pictures to differ. On the
old code the chip stays at 6 and the test fails ("Time went from 6 to 6"), as the PR body records; a stuck screen would
also fail the picture check. Detects a frozen timer and a frozen picture. PASS.

**Examples `looksApart(page, read, { first, apart, between })`:** same timing loop; `read` is the game's own state
(`play(frame)` gives x, y, count) and `between` runs after look 1 inside the gap. `ruken/seen-apart` holds ArrowLeft
400 ms between looks and asserts: gap 3 s+, x went down, count held, pictures differ. A frozen loop leaves x the same and
fails; the builder's negative run (Shift instead of ArrowLeft) failed with "152 and then 152". The focus click on the
game happens before look 1, so even if a mouse tap adds one (per `ruken/touch-drags-and-taps`), count still holds
between looks. CI at 4017cbc ran it: `✓ ruken/seen-apart in 4.0 s` (job 143169134853). PASS.

## 3. Flakiness

- Framework: the drop of 2 needs at least 2.0 s of game time inside 3.0 s+ of real time, so up to ~1 s of lost game
  time (frame-gap cap while a screenshot stalls rAF) is absorbed. The game cannot run out (6 s) before look 2 (~3.5 s).
  No retries, no fixed sleeps standing in for a condition. Low risk.
- Examples: input-driven, no timing threshold beyond the 3 s gap; green in CI on first run.
- Neither helper installs or depends on a paused clock; Framework's doc comment warns against using it with one.

## Findings

1. UNIT: `packages/shell/tests/journeys/live.spec.ts` (Framework). TAG: Nit. REQUIREMENT: none broken. REASON: it
   overlaps the Time-chip test #70 added to `loop.spec.ts`; both now guard the same bug. EVIDENCE: `loop.spec.ts`
   "the Time chip counts down while the game plays" (ad78440). EXPECTED: one guard, or the loop test kept as the
   unit-level one and live.spec as the looks-apart journey (fine as is). FIX: none needed now.
2. UNIT: Framework `live.spec.ts` run evidence. TAG: Nit. REQUIREMENT: CLAUDE.md merge rule (green CI). REASON: no CI
   run exists at cf51c40 (`actions/runs?branch=claude/project-thread-tl40ai` is empty), and I could not run it locally
   (see Not run). EXPECTED: CI green after `main` is merged in. FIX: builder merges `main`, CI decides; a clean merge
   of `main` keeps this PASS.
3. UNIT: both `visual-check` skills. TAG: Nit. REQUIREMENT: memory, "generic rules go upstream". REASON: the rule lives
   only in Framework and Examples; the kit (claude-md-kit) and Editors/Site do not have it. EXPECTED: upstream once
   both merge. FIX: a queue row, not this PR.

## Not run

- I did not run `live.spec.ts` locally: a scratch worktree merge of `main` into cf51c40 was refused by the rule hooks
  ("The rule hooks of <scratch worktree> were not run for this call"), so I stopped there and removed the worktree.
  Evidence for Framework is the diff, the #70 fix's arithmetic and the builder's recorded fail-then-pass run.
