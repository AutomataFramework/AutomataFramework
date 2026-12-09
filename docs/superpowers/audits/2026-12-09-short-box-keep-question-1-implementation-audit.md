- Task: review Framework #202 (fit the "Keep it?" question in short boxes), one reviewer, lane 2.
- Last commit examined: 122dac5 (PR head), base main 03d8861.
- Next step: builder fixes Finding 1; the same reviewer rechecks the fix diff only.
- Open decisions: none.

# Review: Framework #202, short-box "Keep it?" question, round 1

Reviewer: Opus 5.5, medium (standing in for Fable 5.2, at its usage limit; owner card 19:44 UTC 2026-12-09).
Read: `REVIEW.md` and `CLAUDE.md` from `main` (03d8861), the step 7 spec
(`docs/superpowers/specs/2026-12-09-step-7-languages-design.md`, criterion 8 and edge "The smallest phone"),
the PR body (criteria, `## Reaches`) and `git diff 03d8861 122dac5`.

**Verdict: 122dac5 FAIL: 1 important**

## Order (REVIEW.md)

1. **Acceptance criteria.** The PR's own criteria are met as written: the two new cases (Japanese from English in
   the framed 212 px box; "Keep English?" at a 640 by 212 page in Español) run in `languages.spec.ts` and CI is
   green at 122dac5. The body names the run that turned them red (main 03d8861, "Keep English" and "Volver a
   Español" not whole in the card), as the Lessons line on new checks asks. But the criteria leave out the sizes
   the standing Lessons line asks for: see Finding 1.
2. **`## Reaches`.** Graphify (index 69c248d) `graphify_file_neighbors` on `Dialog.svelte`: one dependent,
   `screens/Shell.svelte`, as the body says. No exported symbol changed. The journeys listed ran in the browser
   pieces (all ten green). Complete.
3. **Feature map.** No journey lost its test; the short-box case was widened, not loosened (`questionProblems` now
   also checks each part is whole inside the card, a stricter measure).
4. **Standing rules.** Lessons line 4 (shell question measured in the 212 px box at Normal and Bigger text 2,
   dyslexia letters, English and Spanish) is not met: Finding 1. Line budgets: `budgets` job green.
5. **What the criteria missed.** Measured on the preview: below.

## Findings

### Finding 1: Important

- UNIT: `packages/shell/src/features/parts/Dialog.svelte` (short-box rule) and its check in
  `packages/shell/tests/journeys/languages.spec.ts`.
- REQUIREMENT: `REVIEW.md` Lessons, line 4: "A shell screen or question (`packages/shell/src/`): measured in a real
  example's 212 px box (640 by 360), at Normal and Bigger text 2, dyslexia letters, English and Spanish; a word cut
  or broken mid-word is Important." Also the PR's goal: both answers fit in 212 px boxes.
- REASON: at Bigger text 2 the answers are still cut off at the card's bottom in a 212 px tall box, in English and
  in Spanish; the new tests only run at Normal text.
- EVIDENCE: measured on the preview (https://pr-202-automata-framework-preview.ruken-beta.workers.dev, built from
  this head) with Playwright Chromium, settings put in `automata:test-game:settings` as `keep()` does, the
  question's parts measured as `questionProblems` does (whole in the page, whole in the card):
  - 640 by 212 page (the PR's own new case), Español, "Keep English?", **text 2**: "Keep English" and "Volver a
    Español" not whole in the card. With dyslexia letters at text 2 they are off the page too.
  - 377 by 212 page (the example's box size, unframed stand-in), **text 2**: Español: "Volver a Español" off the
    page; English, "¿Seguir en Español?": the line "Si no eliges, el juego vuelve a English." and both answers not
    whole in the card, "Back to English" off the page.
  - Pass at Normal text and at Normal with dyslexia letters at 640 by 212 and 377 by 212, in both languages.
  - Shots: `/mnt/project-files/step-7-slice-end/review-202/` (`640x212-es-en-text2.png`,
    `640x212-es-en-text2-dyslexia.png`, `377x212-es-en-text2.png`, `377x212-en-es-text2.png`); script
    `measure.cjs` beside them.
  - Phones sideways are fine: 568 by 320 and 667 by 375 pass in both languages at text 0 and 2, with and without
    dyslexia letters (the short-box rule applies there too, as both are under 24em tall).
- EXPECTED: in the example's 212 px box, at Normal and Bigger text 2 and with dyslexia letters, in English and
  Spanish, the title, count, line and both answers are whole in the card and the page, no word cut.
- FIX: in short boxes, make the card's words fit at text 2 too (for example, the line `p.text` and the answers
  also step down in the short-box rule, or the line drops to one shorter row, within the mockup's Keep board
  allowance), and widen the short-box cases in `languages.spec.ts` to Normal, text 2 and dyslexia letters, in
  English and Spanish, in the framed 212 px box. Files: `Dialog.svelte`, `languages.spec.ts` (and `classes.ts` only
  if a shared class is the cleaner place). If text 2 cannot fit without a new look, that is the owner's card, with
  the scroll-and-fade fallback named.

### Nit 1

- UNIT: `Dialog.svelte`, `shortTitle`.
- REASON: `[@container(max-height:24em)]:text-[length:min(1.3em,7cqw)]` repeats `ui.smallTitle`'s value. Tailwind
  needs the literal class, so it cannot be built from `ui.smallTitle` at run time; a short comment naming
  `smallTitle` as its source would keep the two in step. The `[@container(max-height:24em)]:` prefix now appears
  eleven times in the file; a named `short:` custom variant would read better (DRY), when the file is next touched.

### Note (not a finding of this PR)

- At a 900 by 212 page (wider than any box in the matrix), "Keep English?" in Español cuts both answers at Normal
  text (`900x212-es-en-text0.png`). The card's width is capped at 25em, so the wider page gives bigger words but no
  more room. Outside the sizes `REVIEW.md` names; worth folding into Finding 1's fix if it falls out of it, else a
  queue row.

## Design (KISS, DRY, YAGNI, SOLID, separation of concerns)

The change is small and kept to the one card: one style rule in the component that owns the question's layout, no
new prop, no new part. Moving the count into the header so it can sit beside the title is the simplest way to put
them on one line. The test refactor (`askIn`) removes a copied loop body (DRY). Tall boxes keep the same spacing
(the header's `gap-8` equals the card's `gap-8` the count had before), and criterion 8's tall-box test at every
text size still passes in CI.

## Edge cases

- Leaving mid-request: not touched by this change (style only); the question's leave paths (reload 3 s in, page
  hidden, browser Back) ran in `languages.spec.ts` in CI browser pieces at 122dac5. PASS.
- Slow or failed network: not touched; the held-pack and failed-pack cases ran in `languages.spec.ts` in CI. PASS.
- The smallest phone: measured on the preview sideways at 568 by 320 and 667 by 375, text 0 and 2, dyslexia
  letters, English and Spanish: PASS. In the 212 px box at text 2: FAIL (Finding 1).
- WebKit: not available in this container; CI browser pieces 1-10 at 122dac5 ran the shell journeys on the device
  matrix profiles, all green. Text 2 in the 212 px box is not run there (Finding 1).

## CI at 122dac5

Every job ended, all success: gate, browser-all, browser 1-10 of 10, typecheck, test, budgets, lint, build,
private-names (2), plan, rules, commit-authors (2), preview.
