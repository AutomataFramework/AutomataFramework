# `saves.spec.ts` forty reloads: the game runs out of time in the last rounds

Cause: the test's own play time, not the shell. Rounds 20 to 39 of "hidden on the checkpoint frame or anywhere in
play, then reloaded at once, 40 times" never start a new game: each one loads the Autosave and plays on, so the test
game's 6 second level timer (`level.json` `"seconds": 6`, 360 ticks) keeps counting down across all twenty rounds.
Each round plays 1 to 30 ticks on purpose (`ticks(page, 1 + (next() % 30))`), plus whatever runs while the test opens
the saves screen, presses the card, and waits for play. On a busy machine those extra ticks are more, the 360 run out,
and the game shows "Out of time": the tick stops, so `ticks()` at line 575 waits its 15 s and fails (or, when the loss
lands first, `screenIs(page, 'play')` sees "lose"). Not step 7's window pause (criterion 11): no blur fires in the
test, and the loss is the game's own timer.

- Seen: CI run 48332316306 (`ci`), job "browser 1 of 10" (148404167041), `[computer]` (Chromium), on the step 7
  branch head 276dd52 (docs only after 6ff3432, where it passed), 2026-12-09 15:11 UTC.
  `page.waitForFunction: Timeout 15000ms exceeded` at `saves.spec.ts:575` via line 25. No report was kept for piece 1.
- Reproduced here on 276dd52: `--repeat-each 4 --workers 4` (computer) failed 1 of 4 with "Waited for the screen
  "play" but the game showed "lose"" and the page showing "Out of time".
- Measured (one worker, it passed): the time left after each Autosave load, in ticks: rounds 0 to 19 at 358 to 360
  (a new game each round); then 347, 324, 313 … 79, 74, 67 at round 39. Twenty rounds spend 293 of the 360 ticks on a
  quiet machine, leaving 67; four workers on four cores spend the rest.
- Before step 7: the test (step 5, 9e15484, 2026-12-08) and the 6 s level (2026-12-03) are both older than step 7,
  so `main` has had the same risk since step 5. Not the `saves.spec.ts:90` flake seen on main earlier today.
- Never retried to green.
- Fix: in the second half, a game with under 120 ticks (2 s) left when the round ends is started afresh in the next
  round (Back and New game from the saves screen, as the first half does) instead of loading the Autosave. Every
  round still hides, reloads and reads the Autosave; nothing the test asserts changed. After the fix, 12 of 12 passed
  (`--repeat-each 4 --workers 4`, then `--repeat-each 8 --workers 4`, computer), where it had failed 1 of 4.

Closed: 2026-12-09, by the step 7 commit that changed `saves.spec.ts` (Gauntlet lead's word, review I1 of #190).
