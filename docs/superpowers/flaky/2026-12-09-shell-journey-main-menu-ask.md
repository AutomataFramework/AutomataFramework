# `shell.spec.ts` journey: no "Leave the game?" question after the first "Main menu"

Cause: not found yet. The first suspect is a race condition in how focus reaches the pause screen's buttons (the same
family as `2026-12-09-shell-journey-lose-leave.md`), but it is not proven. No network is involved, no randomness
reaches the pause screen, and no state leaks in from another test (the journey opens its own page).

- Seen: CI run 48236445021 (`ci`), job "browser 2 of 10" (148072827196), `[computer]` (Chromium), on pull request
  #177 head 0e1d041, 2026-12-09 05:33 UTC. That commit only merges `main`'s `owner-rules.md` and `queue.md` into the
  step 6 branch. Its first parent, ba3c1a8, brings S6-1e's `Screen.svelte` change (smaller title and padding).
- What: `packages/shell/tests/journeys/shell.spec.ts:25`: after `screenIs(page, 'pause')` and
  `choose(page, 'Main menu')`, `getByRole('heading', { name: 'Leave the game?' })` was not found within 5 s.
  64 passed, 1 failed in that piece.
- Green before: CI on 9720fe5 (run 48229682853, every piece green).
- Locally on 0e1d041 (Chromium, computer): 1 of 1 passed, then 20 of 20 passed (`--repeat-each=20 --workers=4`).
- Never retried to green.

Next: whoever takes it checks first whether `choose` can press Enter while focus is still on the play screen, or
before the pause screen's first button has the focus, now that `Screen.svelte` has changed.
