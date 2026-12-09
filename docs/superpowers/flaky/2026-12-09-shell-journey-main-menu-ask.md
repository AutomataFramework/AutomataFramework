# `shell.spec.ts` journey: no "Leave the game?" question after the first "Main menu"

Cause: a race condition in the test. The journey paused straight after New game without waiting for a game step. A new
game starts with `playSaved` true and only `advance()` (one game step) sets it false, so when no step ran before the
Esc, there was nothing to lose: Main menu rightly left without asking, and the question the test looked for never came.
Step 6 did not cause it: no step 6 change touches the session, the steps or the pause path, and the race is in the test.

- Seen: CI run 48236445021 (`ci`), job "browser 2 of 10" (148072827196), `[computer]` (Chromium), on pull request
  #177 head 0e1d041, 2026-12-09 05:33 UTC. No trace was kept for that piece.
- What: `packages/shell/tests/journeys/shell.spec.ts:25`: after `screenIs(page, 'pause')` and
  `choose(page, 'Main menu')`, `getByRole('heading', { name: 'Leave the game?' })` was not found within 5 s; the page
  was already on the menu.
- Green before: CI on 9720fe5 (run 48229682853, every piece green).
- Proven (Chromium, computer, 2026-12-09 ~05:50 UTC, e551b17 plus a log of the game step at the pause and the screen
  after Main menu): 20 runs, 3 failed. All 3 paused at step 0 and landed on the menu; the 17 that passed paused at
  steps 1 to 4 and stayed on pause under the question. No run showed one Enter answering both screens. Before that,
  20 runs at ba3c1a8 failed 2 times, and critic B saw it with `Screen.svelte` put back to 9720fe5 too.
- Fix: the journey waits for `state().tick > 0` before its first pause, as #176's journey does.
  After the fix: 20 of 20 passed (`--repeat-each=20`, computer).
- Never retried to green.

Closed: 2026-12-09, by the fix in `shell.spec.ts` on the step 6 branch (pull request #177).
