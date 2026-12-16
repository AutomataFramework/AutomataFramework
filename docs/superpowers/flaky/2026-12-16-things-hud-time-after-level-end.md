# `things.spec.ts` C4: "the HUD shows each value the frame it changes" on the small phone

Cause: the test counted frames, while the level counts real seconds. The journey watched the HUD for 110 frames and
then took two looks two seconds apart, all inside a six-second level. On a slow device (the small phone drawing the
whole screen) 110 frames take longer than the level has left, so the level ended under the test and the chips were
gone: the second look read the time chip as nothing (`NaN`).

- Seen: PR #239 run 49775810064, piece 3 of 10 (job 153346106965), `[small-phone]`, head 017e26e, 2026-12-16
  10:39 UTC: `expect(Number(two.chips['Time'])).toBeLessThan(...)`, received `NaN` (`things.spec.ts:222`).
- Reproduced locally (Chromium, small-phone, 017e26e) by slowing the CPU 14 times through CDP
  `Emulation.setCPUThrottlingRate` after play begins: the 110 frames took 7.2 s and 8.0 s, and the run failed 2 of 2
  (the frame watch itself saw the chips go, from frame 83 and frame 97).
- Fix: the frame watch stops after 110 frames or once the level has four seconds left, whichever comes first, so the
  level is still on for the two looks. What it checks is unchanged.
- After the fix: 2 of 2 passed with the CPU slowed 14 times, and 1 of 1 on small-phone and computer unslowed.
- Never retried to green.

Closed: 2026-12-16, by the fix in `things.spec.ts` (pull request #239).
