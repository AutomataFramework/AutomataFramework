# `touch-editor.spec.ts` "12, 13: in play the buttons fade to 30%..." on the small phone: a tap lands on the backdrop

Cause: a race condition in the test. After `back`, `back`, `resume` the journey tapped the picture at once. The pause
screen's dimmed backdrop (`.scrim`) leaves with a short animation, and on a busy runner it was still there: Playwright
reported that `.scrim` intercepts the tap, and the tap timed out.

- Seen: ci run 49772678703, browser 2 of 10 (job 153335274397), `[small-phone]`, on step 10c's shared branch at
  9f9e718, 2026-12-16 10:23 UTC (`touch-editor.spec.ts:54`).
- Locally (Chromium, small-phone, test unchanged): 3 of 3 passed. Not reproduced.
- Fix: before the tap the step waits for the play screen and for no backdrop (`.scrim` count 0). The product is
  unchanged.
- After the fix: touch-editor and touch-forgiving 14 of 14 on small-phone and computer.
- Never retried to green.

Closed: 2026-12-16, by the fix in `touch-editor.spec.ts` (step 10c's pull request #239).
