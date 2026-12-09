# `settings.spec.ts` "every setting by keys alone, kept after a reload" on the tablet profile

Cause: a race in the product, which the test hit now and then. After "Keep it?" is answered by keys or a pad,
`change()` in `packages/shell/src/features/languages/languages.ts` puts the focus back on the language's row a frame
late (`requestAnimationFrame`). The test answered "Seguir en Español" with Enter, then at once looked for "English":
the focus was nowhere (the question had gone), so its down arrow moved the focus to the first row, "English", and
the test pressed Enter. When the late frame came between that arrow and Enter, it moved the focus back to
"Español ✓", so Enter pressed the language already on and nothing was asked. The test then walked 16 arrows looking
for "Keep English" and stopped on "‹ Volver", still in Spanish. A player who presses an arrow in that frame loses
the move the same way.

- Seen: CI run 48351717813 (`ci`), job "browser 5 of 10" (148474043847), `[tablet]`, on `main` at 739dec9 (the merge
  of #194), 2026-12-09 16:44 UTC: `"Keep English" could not be reached by keys; the focus was on "‹ Volver"`
  (`settings.spec.ts:107`). 115 passed, 1 failed, 20 skipped. `gate` failed, so `main` was red.
- Green before: CI run 48342523619 on ba090cb (the merge of #190, step 7). #194 changed notes files only, so the
  change did not cause it.
- Never retried to green.
- Traced (Chromium, computer profile; this container has no WebKit): the new test in `languages.spec.ts`, "an arrow
  pressed in the frame after "Keep it?" is answered keeps its focus", answers by keys and presses the down arrow in
  the same task, before any frame. Without the fix it fails every run: the arrow reaches "English", then the focus
  is "Español ✓".
- Fix: the late focus stands aside when the focus has moved since the answer (it is no longer on the page itself),
  as the dialog's own late focus does (#172). The new test and every `languages.spec.ts` and `settings.spec.ts`
  test pass on the computer profile.

Closed: 2026-12-09, by the pull request that changed `languages.ts`.
