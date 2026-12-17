# `debug-window.spec.ts` 22: "the Speed line, set on the menu, runs the round at 25%" on the small phone

Cause: the test sets the speed by a press on a slider that lands anywhere from 22% to 28% (it checks so), then
wanted 15 ticks a second (25% of 60) within 3. At 28% the right rate is 16.8, so a tick or two of normal jitter
over the 2 s watch took it past the band.

- Seen: pull request #249 run 49939206494, piece 9 of 10 (job 153922603429), `[small-phone]`, head 00f3a43,
  2026-12-17 00:15 UTC: `Math.abs(rate - 15)` was 3.06, wanted at most 3 (`debug-window.spec.ts:211`).
- Not reproduced locally; the band's centre is wrong by up to 1.8 for any landing but 25%.
- Fix: the rate wanted is 60 times the speed the debug line shows, still within 3. What the test checks is unchanged.
- After the fix: 6 of 6 (three each on small-phone and computer).
- Never retried to green.

Closed: 2026-12-17, by the fix in `debug-window.spec.ts` (pull request #249).
