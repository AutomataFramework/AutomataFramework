# A browser piece runs out of setup time while it fetches Playwright's system packages on a cold cache

Cause: a network dependency, not a test. When `.github/actions/setup-browsers` finds no packages entry for its key
(the runner image version plus the Playwright version), each browser piece runs `playwright install-deps chromium
webkit`, which fetches 228 packages (221 MB) from `azure.archive.ubuntu.com`. Most runners fetch them in under a
minute. Some get about 100 KB/s, so the step reaches its `timeout-minutes: 5` before a test starts.

- Seen: merge queue run 49664309373 for #215 (2026-12-15 22:33 UTC), job "browser 7 of 10" (152971176856).
  `g++-14-x86-64-linux-gnu` (13.4 MB) took from 22:36:27 to past 22:38:42 UTC; the action timed out at 22:38:42.
  The other nine pieces finished the same cold setup in 53 to 89 s.
- Seen again: `main` push run 49672474356 at 9e0813d (merge of #215), job "browser 3 of 10" (153000082867), 23:19
  to 23:24 UTC, again stalled near `g++-14-x86-64-linux-gnu` and `gcc-14-x86-64-linux-gnu`. Nine pieces passed, and
  piece 9 saved both entries in `main`'s scope (`Cache saved with key: playwright-browsers-Linux-v1-1.65.1` and
  `playwright-packages-ubuntu24-20261129.29.1-v1-1.65.1`).
- Green: #215's own runs 49656592055, 49658857821 and 49662789553 hit both caches on every piece and passed.
- When it can come back: every cold key. The packages key changes with each runner image update (about weekly), and
  a pull request or merge queue run cold on a new key sends all ten pieces to the mirror at once.
- Retried: the owner allowed one re-queue of #215 (2026-12-15 23:10 UTC), which merged. `main`'s red run was not
  rerun.
- Fix: not made here. It edits `ci.yml` or the action (lane 3); the queue row "CI: a cold browser cache sends all
  ten pieces to Ubuntu's mirror" holds it.

Recorded: 2026-12-15 23:29 UTC.
