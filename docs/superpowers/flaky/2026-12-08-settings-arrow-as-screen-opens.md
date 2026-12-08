# `settings.spec.ts` "an arrow pressed the moment a screen opens is kept" on the tablet profile

<<<<<<< HEAD
Cause: none of the four first (not the focus race the test guards, no leaked state, no network, no randomness): the
test measured real time against frames, as `2026-12-08-menus-stick-resume-two-workers.md` did. It sent the down
arrow's key down and never its key up, so the shell saw a held arrow. A held arrow repeats once `repeatDelayMs`
(800 ms of wall time, `packages/shell/src/features/remap/repeat.ts`) has passed. The test then waited two frames; on
a cold WebKit worker those frames took longer than 800 ms, so the arrow repeated as designed and the focus moved one
part further, from "Sound" to "Controls ›". The focus code under suspicion (`focusScreen`, `settleFocus` in
`packages/shell/src/features/navigate/navigate.ts`) was not at fault: the arrow had moved exactly one step first.
=======
Cause: not traced yet. The test presses Enter on Settings, waits (microtasks only) for the Settings title, sends one
down arrow, waits two frames and expects the focus on "Sound". It got "Controls ›" instead, a part further along the
screen, so the one arrow did not move the focus exactly one step from the first part. The code under test is the
focus a new screen takes on its next frame (`packages/shell/src/features/navigate/navigate.ts`, `focusScreen` and
`settleFocus`), which is a race by design: the first of the four causes to rule out.
>>>>>>> origin/claude/project-thread-7gfv66

- Seen: CI run 48184028356, job "browser 8 of 10" (147894302842), `[tablet]`, on `main` at 393c8d3 (the merge of
  #168), 2026-12-08 23:12 UTC. The other 32 tests of its piece passed. #168 changed two notes files only
  (`docs/superpowers/queue.md`, `docs/superpowers/owner-rules.md`), and the same tree passed all ten browser pieces
  in the merge queue's own run minutes before, so the change did not cause it.
<<<<<<< HEAD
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
=======
- Seen again, the same test, profile, piece and "Controls ›": the merge queue's run for #170, this record's own pull
  request (run 48185303908, job 147898720988, 23:19 UTC), which took #170 out of the queue; and the merge queue's run
  for #169 failed its "browser 8 of 10" too (run 48185757913, job 147900336555; its log was not read). Three failures
  in four runs of this tree, so it fails more often than not since the browser tests run in 10 pieces (#167).
- `main` was already red one commit earlier, at 9e59075 (the merge of #167), on another tablet test: "browser 9 of
  10", `page.spec.ts` line 80, "criterion 1: slow files show a loading bar that only rises, then the menu" (run
  48181892198, job 147886835535). That one has no record of its own yet.
- This left `main` red at 393c8d3 (`gate` failed; five other browser pieces were cancelled at the first failure).
- Never retried to green.
- Fix: none yet. The flake-fixer runs it 20 times on the tablet profile, with two workers as CI does, and traces
  which part had the focus when the arrow came.
>>>>>>> origin/claude/project-thread-7gfv66
