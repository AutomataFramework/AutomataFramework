# `splash.spec.ts` "18: the splash moves on by itself" stops the clock in the past

Cause: a race condition. `holdClock` read the page's `Date.now()` and paused the clock 1 ms after it; the page's time
went on while the call travelled back, so on a busy CI machine the pause was already in the past and Playwright refused
it ("clock.pauseAt: Cannot fast-forward to the past").

- Seen: CI run 47025991475, job "browser 6 of 6", `[computer]`, on #136 head 7f59f13, 2026-12-03. The other four splash
  journeys in the piece passed. Locally every splash journey passed.
- Never retried to green.
- Fix: pause 100 ms ahead instead of 1 ms; "moves on by itself at 4 s, not before" now checks at 3.3 s, so the
  100 ms has room.
- Reopen if a splash journey's `pauseAt` is refused again.
- Closed: fixed in be5326c, green on main at 366f6e3.
