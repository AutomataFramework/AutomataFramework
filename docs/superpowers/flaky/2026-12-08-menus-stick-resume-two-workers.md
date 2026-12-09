# `menus.spec.ts` "a stick held while walking does not run the focus off Resume when the game pauses" with two workers

Cause: none of the four first (no race in the code, no leaked state, no network, no randomness): the test measures
real time against frames. A held direction repeats after `repeatDelayMs` (800 ms of wall time,
`packages/shell/src/features/remap/repeat.ts`), counted from when the pause screen opens. The test keeps the stick
held and waits for the screen to land plus 20 frames, then expects the focus still on Resume. With two test files
running side by side on the CI machine, WebKit's frames on the tablet profile slowed enough that those frames took
longer than 800 ms, so the stick repeated as designed and the focus moved to Settings.

- Seen: CI run 48100534758, job "browser 3 of 6" (147598485408), `[tablet]` (WebKit), on #152 head 3560509,
  2026-12-08, the first run with `--workers=2` (sized CI runs, pull request 2). 48 of its piece's tests passed. It has
  passed on every `main` run with one worker.
- Never retried to green.
- Fix, try 1 of 3 under the sized-runs design's "If two workers shake a test" (step 2): the file goes on the
  selector's `alone` list, and each piece runs its alone pairs after the others with one worker.
- Reopen if it fails again with one worker; then the test itself must stop counting frames against a wall-time wait
  (step the page's clock, or let go of the stick before the wait ends).
- Seen again with ONE worker (the reopen case above): CI run 48237942985, job "browser 9 of 10" (148077808904),
  `[tablet]` (WebKit), on #177 head f93557b, 2026-12-09 05:46 UTC: menus.spec.ts ran alone after the piece's two-worker
  pairs, and `menus.spec.ts:348` read "Settings ›" for Resume. So the alone list is not enough: the test itself must
  stop holding the stick across a wall-time wait (step 3 above). Never retried to green.
