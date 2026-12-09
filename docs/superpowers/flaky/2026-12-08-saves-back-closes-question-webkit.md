# `saves.spec.ts` "13b: pausing writes nothing…" on the tablet profile: Back left "Leave the game?" open

Cause: a race condition, and a real bug in the shell, not only in the test. `followBack`
(`packages/shell/src/features/page/back.ts`) takes its own entries out of the page's history with `history.go`, and
skips that go's popstate with a counter. `go` lands later, on its own popstate. 13b closes a question with Escape and
at once goes back a screen, so a second `go` (or, on other paths, a push for a newly opened screen) came before the
first had landed. In WebKit the later call can drop the pending traversal (the Saves builder's reading; not seen here,
as this container has no WebKit), so one popstate came for two skips. The counter was left at 1, and the player's next Back, the `page.goBack()` meant to close "Leave the game?", was skipped in its
place. The question stayed open: expected 0 dialogs, got 1.

- Seen: CI run 48188247206, job "browser 9 of 10" (147909010128), `[tablet]` (WebKit), on 8c10fa1, 2026-12-08,
  `saves.spec.ts:208`, failing at line 247. It was first noted by the Saves builder as a WebKit Back race on `main`
  since step 4's Back (S4-1).
- Never retried to green.
- Fix: one `go` at a time. While the shell's own `go` is on its way, `sync` does nothing; the skipped popstate runs
  `sync` again once it lands. Two unit tests in `packages/shell/tests/features/page/back.test.ts` use a stand-in
  history that behaves like WebKit (a `go` lands later; a push or a second `go` before it lands drops it). Both fail
  on the old code (one extra history entry) and pass on the new. 13b on the tablet profile is the WebKit journey that
  arms Back and changes steps quickly.
- Not checked here: WebKit itself (this container has only Chromium). The tablet pieces of the pull request's CI run
  are that check.

Closed: 2026-12-09, by #172: its CI run 48192964661 ran 13b on the tablet profile green (piece 8). Reopen if 13b
fails on the tablet again: that is one green WebKit run.
