# `shell.spec.ts` journey stays on pause after "Go to main menu"

Cause: a race condition. A new screen got its focus one frame late (`requestAnimationFrame` in `show()`), so an arrow
pressed in that frame moved the focus and then the frame put it back on the first button: on the ask screen Enter then
pressed "Stay here", not "Go to main menu". The same race made `settings.spec.ts` open Language instead of Sound
(run 46691111236) and lose a slider step (run 46693255934).

- Seen: run 46687500749, job 142785827491, `[computer]` profile, PR #27 head 7923295, 2026-12-01. That commit only
  changed one line in `docs/superpowers/owner-rules.md`.
- Green before: run 46684162200 (`ci`) on bbb5747, 2026-12-01; no product, test or lock file differs between the two.
- What: `packages/shell/tests/journeys/shell.spec.ts:33`: after `choose(page, 'Main menu')` and
  `choose(page, 'Go to main menu')`, "Waited for the screen "menu" but the game showed "pause"." 128 passed, 1 failed.
- Proven: `settings.spec.ts` "an arrow pressed the moment a screen opens is kept" presses the arrow inside that frame;
  it failed every time on 2a1944d ("Language English ›" had focus, not "Sound").
- Fix: the focus a new screen waits for is a pending flag that the next key or pad press settles before it acts.
- Never retried to green.

Closed: 2026-12-01, by PR #30 (merged 17:20 UTC as 501eb92). Since then 45 `ci` runs on `main` passed, up to
a686afa (run 46801430121), and none of the 11 failed `ci` runs on any branch since then failed in `shell.spec.ts`.
