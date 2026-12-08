# `page.spec.ts` "criterion 1: slow files show a loading bar that only rises, then the menu" on the tablet

Cause: timing against wall time. The test held each sound file 1200 ms and then looked at the bar every 100 ms,
expecting at least two looks before the bar reached 100 or went away. On the tablet profile (WebKit), with two
test files running side by side in CI, the bar took long enough to show that the held sounds had nearly all come
in: the test saw the bar once, so `seen.length` was 1.

- Seen: CI job "browser 1 of 6" (147852773321), `[tablet]`, on pull request #162 (step 5 Saves) head f9f5040,
  2026-12-08. 79 of its piece's tests passed. Nothing in the pull request touches loading; the same test passed on
  the branch's earlier runs.
- Never retried to green.
- Fix, try 1 of 3: the sounds are held until the test has looked at the bar three times (5 s at most), so the
  looks no longer race the files. Checked on computer and small phone, three runs each, all pass.
- Seen again on `main` at 9e59075 (the merge of #167), before try 1 merged: CI run 48181892198, job "browser 9 of
  10" (147886835535), `[tablet]`, the first test on a fresh worker under the 10-piece filling. Never retried.
- Try 1, tidied (review nits on #169): the 5 s cap is gone. Its clock started before `page.goto`, so a slow first
  load used it up before the bar showed, and its timer was never cleared. The sounds are now let go right after the
  looks end, however they end, so a page whose bar vanished early still finishes loading.
- Reopen if it fails again; the next step is to step the loading by hand from the test.
