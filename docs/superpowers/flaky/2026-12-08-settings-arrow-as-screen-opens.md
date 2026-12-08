# `settings.spec.ts` "an arrow pressed the moment a screen opens is kept" on the tablet profile

Cause: none of the four first (not the focus race the test guards, no leaked state, no network, no randomness): the
test measured real time against frames, as `2026-12-08-menus-stick-resume-two-workers.md` did. It sent the down
arrow's key down and never its key up, so the shell saw a held arrow. A held arrow repeats once `repeatDelayMs`
(800 ms of wall time, `packages/shell/src/features/remap/repeat.ts`) has passed. The test then waited two frames; on
a cold WebKit worker those frames took longer than 800 ms, so the arrow repeated as designed and the focus moved one
part further, from "Sound" to "Controls ›". The focus code under suspicion (`focusScreen`, `settleFocus` in
`packages/shell/src/features/navigate/navigate.ts`) was not at fault: the arrow had moved exactly one step first.

- Seen: CI run 48184028356, job "browser 8 of 10" (147894302842), `[tablet]`, on `main` at 393c8d3 (the merge of
  #168), 2026-12-08 23:12 UTC. The other 32 tests of its piece passed. #168 changed two notes files only
  (`docs/superpowers/queue.md`, `docs/superpowers/owner-rules.md`), and the same tree passed all ten browser pieces
  in the merge queue's own run minutes before, so the change did not cause it.
- This left `main` red at 393c8d3 (`gate` failed; five other browser pieces were cancelled at the first failure).
- Never retried to green.
- Traced (Chromium, computer profile; this container has no WebKit): the test as it was, with one frame kept busy
  for 900 ms after the arrow, fails every time with the same "Controls ›" seen in CI.
- Fix: the test taps the arrow (key down, then key up) as a person does, and now keeps one frame busy for 900 ms on
  purpose, so a held arrow would fail it every run rather than now and then. With `settleFocus` turned off, the test
  still fails ("Language English ›"), so it still guards the focus race it was written for.
- Same risk, not seen yet: the next test in the file, "a pad press on the first frame after a screen opens is kept",
  holds the d-pad across two frames before letting go, so two frames slower than 800 ms would repeat it too.
  Reported, not changed here.

Closed: 2026-12-08, by the pull request that changed the test.
