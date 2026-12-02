# `loop.spec.ts` "the Time chip counts down" reads an empty chip as 0

Cause: a race condition, suspected and not proven. The journey read the Time chip as soon as the game showed "play";
on a busy CI machine the chip had no number yet, so `first` was 0 and the countdown (3) can never be under it.

- Seen: CI run 46798890139, job "browser 3 of 6", `[small-phone]`, on #68 head 958a989, 2026-12-02: "expect(received)
  .toBeLessThan(expected) Expected: < 0 Received: 3". Every other journey in the piece passed (42).
- Green: locally the same journey passed in every run of the shell journeys on this branch. Never retried to green.
- Fix: wait until the chip shows a digit (`toHaveText(/\d/)`) before reading the first value.
- Reopen if the chip is read empty again.

Closed: 2026-12-02, by #68 (merged as a686afa); `ci` run 46801430121 on `main` at a686afa passed, with the wait
in `packages/shell/tests/journeys/loop.spec.ts:28`.
