# `page.spec.ts` criterion 11: "Hold still" does not stop the ticks

Cause: a race condition, proven. The journey read where the debug window's "Hold still" button sits as soon as the
screen turned to play. The window notes a button's place as it draws it, and play's first tick adds the update and
late times (13 lines on the menu, 20 in play), which push the buttons down by 119 pixels (y 265.5 to 384.5 on the
computer profile). When the place was read before the window drew those lines, the click landed on a line of text, the
game never held still, and the tick went on: "Expected: 6, Received: 16" every time.

- Seen: `ci` run 46901738411 on `main` at d053a6d, `browser 5 of 6` `[computer]`; merge queue run 46905946155 at
  f522b5a (#104); both "Expected: 6, Received: 16" at `page.spec.ts:561`. Run 46899347767 at 89d9d9e passed.
- Local: `--repeat-each 30` at d053a6d failed once, with the same 6 and 16; the other 29 passed.
- Proof: clicking at the place read on the menu, after play began, failed 3 of 3 with the same symptom.
- Not the cause: the mouse press and release coming in one frame. Dear ImGui queues them a frame apart, and a press
  aimed at the right place held the game every time in 340 local runs with probes in place.
- Fix: the journey waits until the debug window shows play's `time late` line before it reads the button's place, and
  waits for the button to read "Go on" instead of counting 5 frames.
- Same pattern to watch: `things.spec.ts` reads "Hold still" on the menu; it waits for "Go on" after, so a miss there
  would time out rather than pass (queue row DBG-n1).

Closed: 2026-12-02, by #108 (merged as 2a65fec); `ci` run 46918208871 on `main` at 2a65fec passed.
