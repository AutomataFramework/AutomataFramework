# `online.spec.ts` "O7 · full twelve-tick correction" with two workers

Cause: the test measures wall time. After four warmups, it times 20 calls that each correct twelve ticks and
advance one more. The slowest call took 5.00 ms against a 4 ms limit while `live-content.spec.ts` shared the
2-vCPU runner under `--workers=2`. The timing alone cannot distinguish time spent correcting from time spent
waiting for the CPU.

- Seen: CI run 50419426200, job "browser 5 of 10" (155565790754), `[computer]` (Chromium), on `main` at
  d9e23da2, 2026-12-19. It printed
  `O7 · 20 full corrections after four warmups, min / median / max in ms 0.80 1.20 5.00`.
- Never retried to green.
- Fix, try 1 of 3 under the sized-runs design's "If two workers shake a test" (step 2): the file goes on the
  selector's `alone` list, and each piece runs its alone pairs after the others with one worker. Rollback also
  copies player actions directly and keeps the entity snapshot that already owns its values.
- Reopen if it fails again with one worker. Profile the full correction on the runner and keep the 4 ms limit
  on the slowest of all 20 samples.
