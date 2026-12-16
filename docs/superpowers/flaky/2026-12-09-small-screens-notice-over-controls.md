# `small-screens.spec.ts` journey 18: the notice "covers" Move and Jump in the 212 px box

Cause: a race condition in the test. The notice finds its place once a frame (`Popups.svelte`, requestAnimationFrame),
before the frame is drawn. When play opens, the on-screen controls are added to the page between two frames, and until
the next frame the notice still has the menu's place: wide, over where the controls now are. The test read the page in
that gap (`toBeVisible` and `settled` can both return inside it on a slow runner), so it saw an overlap that is never
drawn. The notice cannot be seen on the controls: by the next frame, before drawing, it steps round them.

- Seen: merge-queue run 48250298457, piece 5 of 10 (job 148118808994), `[small-phone]` (Chromium), on the queue's
  merge commit 02a3d0d (same tree as 9069bae), 2026-12-09 07:15 UTC: `play: the notice covers "Move"` and
  `play: the notice covers "Jump"` for "18: on the example's 212 px box, in en".
- Green before: the same tree on 9069bae, run 48249381045.
- Locally (Chromium, small-phone, 9069bae): 30 runs on 1 worker and 60 runs on 6 workers all passed.
- Proven (2026-12-09 ~07:25 UTC): a MutationObserver and a frame loop put in journey 18 logged what the notice
  covered at each change. At each size the first change after New game, the controls going in, had the notice over them
  (in the 212 px box 2 of 2 controls; 1 of 2 at the other sizes). The very next change, the notice's own place, cleared
  it, and every frame read after that showed 0 of 2.
- Fix: journey 18 reads the notice as it is drawn, after a frame (`frames(page, 2)` after `settled`). The product is
  unchanged, since a drawn frame never had the overlap.
- Never retried to green.

Closed: 2026-12-09, by the fix in `small-screens.spec.ts` on the step 6 branch (pull request #177).
Closed: 2026-12-16, at its cause (row 6-n, step 10a S10a-1d): `Popups.svelte` no longer places the pop-ups once a
frame; a MutationObserver and a ResizeObserver place them as the controls go in, before anything reads or draws the
page, so journey 18 reads at once with no frame wait (its `frames(page, 2)` is gone).
