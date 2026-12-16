# `debug-window.spec.ts` 22: "the Speed line, set to 10 times on the menu, runs 180 ticks" on the small phone

Cause: the test read ticks a second over 0.3 s of real time, while the test game's round is only 360 ticks. On a slow
device the watch began late in the round (play was already some 200 ticks in), so the round ended inside the watch
and the ticks stopped while the clock ran on.

- Seen: PR #239 run 49775810064, piece 6 of 10 (job 153346106906), `[small-phone]`, head 017e26e, 2026-12-16
  10:39 UTC: `Math.abs(rate - 600)` was 142.6, wanted at most 120 (`debug-window.spec.ts:253`).
- Reproduced locally (Chromium, small-phone) with the CPU slowed 6 times through CDP after the speed is set: 3 of 3
  failed (rates 396 to 423). Frame by frame, the loop ran exactly 60 ticks per 100 ms frame up to tick 360, then none.
- Fix: the watch starts on the loop's first stepped frame, counts each frame at 10 times its time (up to the loop's
  100 ms), and stops before a frame could reach tick 360; the ticks must match that count within 2.
- After the fix: 8 of 8 with the CPU slowed 6 times; unslowed, small-phone and computer pass.
- Never retried to green.

Closed: 2026-12-16, by the fix in `debug-window.spec.ts` (pull request #239).
