# `shell.spec.ts` journey stays on pause after the lose round's "Main menu", "Leave"

Cause: not found yet. Race condition is first on the list: the step pauses by `send('pause')` from the page, with no
wait for the pause screen, then reaches "Main menu" and "Leave" by arrows, so a screen's focus that comes a frame
late (`focusDue` in `navigate.ts`, or the question's own in `Dialog.svelte`) can land between `choose` reading the
focus and pressing Enter. Not shown by a test yet.

- Seen: CI run 48212724912 (`ci`), job "browser 4 of 10" (147992931785), `[computer]` (Chromium), on pull request
  #173 head c09e2d8, 2026-12-09 02:27 UTC. That commit only adds two lines to `docs/superpowers/history.md`; the
  piece ran it next to `newcomer.spec.ts` (49 s, the heaviest journey), 2 workers.
- What: `packages/shell/tests/journeys/shell.spec.ts:71`: after `send('pause')`, `choose(page, 'Main menu')` and
  `choose(page, 'Leave')`, "Waited for the screen "menu" but the game showed "pause"." 29 passed, 1 failed, 4 skipped.
  The run kept no trace or report for that piece.
- Green before: CI on #173 head 4771372 (the same product and test files) and on `main` 86f838c.
- Locally on c09e2d8: 30 of 30 passed (`--repeat-each=30 --workers=4`, computer); 12 workers on 4 cores only timed
  out in setup, so it told nothing.
- Never retried to green.
