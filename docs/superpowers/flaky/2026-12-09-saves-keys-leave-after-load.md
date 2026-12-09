# `saves.spec.ts` "13, 13a: by keys" finds no "Leave the game?" after Main menu

Cause: a race condition in the journey, not in the shell. After "Load" the journey pauses at once, with no wait for a
game step. `session.load()` sets `playSaved` to true and only a step (`advance()`) sets it back to false, so when the
busy CI machine drew no step between the load and Escape, nothing could be lost. `unsaved()` in `navigate.ts` was
false and Main menu left for the menu without asking, as designed ("nothing to lose, nothing asked"). The heading never
came. The save itself does not make "nothing to lose" true: the load does, until the first step. The same race was
seen in `shell.spec.ts:5` on the step 6 branch, where New game also sets `playSaved` to true (the three failures paused
at tick 0). That one is fixed there (S6-1e).

- Seen: push CI run 48238743289 on `main` at 69c248d, job "browser 1 of 10" (148080344512), `[computer]`, 2026-12-09
  05:51 UTC. `packages/shell/tests/journeys/saves.spec.ts:199`: `getByRole('heading', { name: 'Leave the game?' })`
  not found in 5 s, after the delete section's `pressBy(page, 'keys', 'Main menu')`. 12 passed, 1 failed, 1 skipped.
  The pad variant, which runs the same steps, passed in the same run.
- Left `main` red at 69c248d.
- Proven (Chromium, computer): the journey with the load and the pause sent in one task (no frame, so no step, between
  them) failed every time with the same "Leave the game?" not found at the same step.
- Same risk, not seen yet: `back.spec.ts` presses New game, goes back to pause, resumes and presses Escape at once,
  then expects Main menu to ask. If no step runs in either stretch, it would not ask.
- Fix: the journey waits 5 steps after the load before it pauses, as its 13b part already does; `back.spec.ts` waits
  for the first step before Escape.
- Never retried to green.

Closed: 2026-12-09, by the pull request that added the waits.
