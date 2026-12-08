# `settings.spec.ts` "an arrow pressed the moment a screen opens is kept" on the tablet profile

Cause: not traced yet. The test presses Enter on Settings, waits (microtasks only) for the Settings title, sends one
down arrow, waits two frames and expects the focus on "Sound". It got "Controls ›" instead, a part further along the
screen, so the one arrow did not move the focus exactly one step from the first part. The code under test is the
focus a new screen takes on its next frame (`packages/shell/src/features/navigate/navigate.ts`, `focusScreen` and
`settleFocus`), which is a race by design: the first of the four causes to rule out.

- Seen: CI run 48184028356, job "browser 8 of 10" (147894302842), `[tablet]`, on `main` at 393c8d3 (the merge of
  #168), 2026-12-08 23:12 UTC. The other 32 tests of its piece passed. #168 changed two notes files only
  (`docs/superpowers/queue.md`, `docs/superpowers/owner-rules.md`), and the same tree passed all ten browser pieces
  in the merge queue's own run minutes before, so the change did not cause it.
- This left `main` red at 393c8d3 (`gate` failed; five other browser pieces were cancelled at the first failure).
- Never retried to green.
- Fix: none yet. The flake-fixer runs it 20 times on the tablet profile, with two workers as CI does, and traces
  which part had the focus when the arrow came.
