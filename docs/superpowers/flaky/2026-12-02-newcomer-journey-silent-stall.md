# `newcomer.spec.ts` on the tablet stalls silently until the CI piece is cancelled

Cause: a network dependency, most likely, not proven. The journey runs real commands (`pnpm build`, `pnpm pack`, two
`npm install`s that reach the registry, `npm run check`, `npm run build`, `npm run link`), each through
`execFileSync` with no limit. npm waits 5 minutes on a stalled download before it tries again (`fetch-timeout=300000`,
`fetch-retries=2`, read from `npm config get`). A blocking call also holds Playwright's event loop, so the test's own
limit could not fire, and that limit (600 s) was longer than the whole browser job (`timeout-minutes: 10`). The
cancelled job uploads no report, so which command stalled is not known.

- Seen: merge-group run 46877626551 for #97 (queue text only) at 1fe05c5, job "browser 5 of 6" (143447947988), on an
  Azure runner (southcentralus). Test 9, `[tablet] shell.spec.ts:5`, passed at 12:07:27; test 10,
  `[tablet] newcomer.spec.ts:135`, printed nothing until the job hit its 10 minutes and was cancelled at 12:15:41.
- Green: the same tests at dfa7538 (the same code; #97 changes only a note) in push run 46873437668, piece 5 on an AWS
  runner: `[tablet] newcomer` 33.4 s, `[computer] newcomer` 24.8 s, the piece 3.0 minutes. Never retried to green.
  First time seen: no other cancelled or failed browser piece in the last 60 `ci` runs timed out.
- Fix: every command in the journey runs through `packages/tools/tests/lib/run-within.ts`, with a 90 s limit, and
  fails naming the command and the last lines it printed. npm drops a stalled download after 30 s and tries again on
  a fresh connection (npm's own retry of a request, not a rerun of the test). The journey's limit is 180 s, so both of
  its runs can time out inside one 10-minute piece with time left to report. `run-within.test.ts` checks each of
  these, the fit against `ci.yml`'s `timeout-minutes` included.
- If it stalls again, the failure now names the command: look there first. If it is an `npm install`, the next step is
  to stop the journey reaching the registry (a warm npm cache in CI), which is a CI workflow change of its own.

Recorded: 2026-12-02T12:34:26Z.

Closed: 2026-12-02, by #98 (merged as 0796f7e; `main` push run 46885766858 green).
