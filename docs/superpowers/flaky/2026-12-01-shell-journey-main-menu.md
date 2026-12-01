# `shell.spec.ts` journey stays on pause after "Go to main menu"

Cause: not found yet. A guess, not proven: the keys reach the shell while the `{#key}` screen swap from pause to the
ask screen is still under way, so Enter lands on a button that is going away.

- Seen: run 46687500749, job 142785827491, `[computer]` profile, PR #27 head 7923295, 2026-12-01. That commit only
  changed one line in `docs/superpowers/owner-rules.md`.
- Green before: run 46684162200 (`ci`) on bbb5747, 2026-12-01; no product, test or lock file differs between the two.
- What: `packages/shell/tests/journeys/shell.spec.ts:33`: after `choose(page, 'Main menu')` and
  `choose(page, 'Go to main menu')`, "Waited for the screen "menu" but the game showed "pause"." 128 passed, 1 failed.
- Open: not proven fixed. Never retried to green.
