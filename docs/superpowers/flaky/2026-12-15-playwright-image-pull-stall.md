# A browser piece runs out of time while its runner pulls the Playwright image

Cause: a network dependency, not a test. Each browser piece starts in the container
`mcr.microsoft.com/playwright:v1.65.1-noble` (`ci.yml`, job `browser`). GitHub pulls it in "Initialize containers",
inside the job's `timeout-minutes: 10`, and that step has no limit of its own. On one runner the pull from
`mcr.microsoft.com` stalled, so the job was cancelled before a single test started.

- Seen: `main` push run 49610208680 at c5a9657 (merge of #209), job "browser 8 of 10" (152777296986), 2026-12-15.
  "Initialize containers" ran 18:04:15 to 18:14:14 UTC; layer `6802dea8d812` took until 18:10:44 and `16013128adc1`
  never finished; the job was cancelled at its 10 minutes. The `gate` job then failed on the missing piece.
- Same commit, same day, the other nine pieces: "Initialize containers" took 19 to 27 s each.
- Green: the same commit c5a9657 passed every job, all ten browser pieces included, in its merge queue run 49608631945
  (17:56 UTC). Nothing in #209 touches the browser job. Never retried to green.
- Seen once before: #130's piece 5 on 2026-12-03 (a 7-minute pull; the owner allowed one rerun, `owner-rules.md`).
  Its queue row was dropped on 2026-12-08 (owner: "a new timeout on the pull comes back as a new row"), so this one
  comes back as a new row in `queue.md` ("CI: the Playwright image pull can stall").
- Fix: not made here. Any fix edits `ci.yml` (lane 3) and needs the owner's word; the queue row holds it.
- What changed: each piece got 15 minutes (#212, owner 2026-12-15 19:43 UTC), and #215 takes the image away: the
  browser job runs on `ubuntu-24.04` and `.github/actions/setup-browsers` restores Playwright's browsers and their
  system packages from caches, each cold download bounded inside a 5-minute step that names itself.

Recorded: 2026-12-15 19:16 UTC.
Closed: 2026-12-15 22:01 UTC by #215. Its warm run 49656592055 (6432f87) pulled no image: all ten pieces hit both
caches, ran no `playwright install` and no `apt-get`, and passed.
