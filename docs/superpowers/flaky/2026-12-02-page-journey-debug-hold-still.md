# `page.spec.ts` criterion 11: the debug window's "Hold still" does not hold

Cause: a race condition, suspected and not proven. The test clicks "Hold still" in the jsimgui window with one quick
mouse down and up, waits five frames, then expects the tick to stand still; in CI the game went on ticking (6 to 15 in
ten frames), so the click was not taken. A down and an up that both land between two imgui frames can be missed.

- Seen: `browser 5 of 6`, run 46908246140 (job 143556384623), `[computer]`, PR #106 at 4b6d2a8, 2026-12-02:
  "Expected: 6, Received: 15" at `page.spec.ts:561`. The PR changes menu focus and pad reading, not the debug window.
- Seen again on #106 at 1dad61b (run 46909351264, job 143560335786, "Expected: 6, Received: 16"), and on `main` at
  d053a6d before #106 existed (job 143532996812, "Expected: 6, Received: 16"); another run on d053a6d passed it. So it
  is not #106's change.
- Green: the same test alone in a cloud container on the same commit, 1 passed. Never retried to green in CI.
- Look first: whether imgui needs the mouse held down across one of its frames (press, wait a frame, let go).
