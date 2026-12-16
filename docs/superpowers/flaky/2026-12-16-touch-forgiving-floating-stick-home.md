# `touch-forgiving.spec.ts` "14: a floating stick ... goes home when let go" on the small phone: home read 76 px off

Cause, as far as the evidence goes: a race condition in the test. The journey read the stick's home once, right after
the game started. On a slow runner the first frames can still fit the controls to the safe box (step 10c draws them
from the box's size), so the home it read was not where the stick stands. Everything before letting go passed (the
stick came to the thumb, the square walked), and after letting go the stick was 76 px from that home in x.

- Seen: ci run 49772678703, browser 2 of 10 (job 153335274397), `[small-phone]`, on step 10c's shared branch at
  9f9e718, 2026-12-16 10:23 UTC (`touch-forgiving.spec.ts:427`, 76 not under 2).
- Locally (Chromium, small-phone, test unchanged): 3 of 3 passed. Not reproduced.
- Fix: home is read once the stick is drawn and has stood still over four frames (`expect.poll`). The check after
  letting go is unchanged. The product is unchanged.
- After the fix: touch-editor and touch-forgiving 14 of 14 on small-phone and computer.
- Never retried to green. If it comes back, the stick's way home (`letGo`, step 10c) is the next suspect.

Closed: 2026-12-16, by the fix in `touch-forgiving.spec.ts` (step 10c's pull request #239).
