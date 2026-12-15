# `debug-window.spec.ts` "21: folded in the example's 212 px box, the bar is clear of the chip, the pause button and the controls" on the small-phone profile

Cause: the test looked too early, so the product was not at fault. The folded `?debug` bar follows the page one
frame at a time (`requestAnimationFrame` in `packages/shell/src/features/debug-frame/frame.ts`) until it is opened or
moved. On the menu, with no controls on the page, it sits at its first spot, under the top-left chip, at
(11.9, 56.1), 140 by 44. When play starts, the on-screen controls appear and then take their final place: the stick
first lands at y 107 and then rises to (44, 71), 104 by 104, once their box has its size. That move changes the
layout only, not the page's parts, so the bar moves away on the next frame. The test measured the bar once, right
after the play screen showed. On a busy CI machine that could fall before that frame, with the bar still at its menu
spot, over the stick.

- Seen: CI run 48380961613 (`ci`), job "browser 7 of 10" (148578708711), `[small-phone]`, on the step 8 slice
  branch at abf88be, 2026-12-09 19:07 UTC: `the bar meets a control {"x":44,"y":70.953125,"width":104,"height":104}`
  (`debug-window.spec.ts:88`). The same test passed in the other runs on that branch.
- Never retried to green.
- Traced (Chromium, small-phone, this container): the bar's box on the menu, (11.9, 56.1, 140 by 44), meets exactly
  that stick box. The controls' boxes, read the moment they are added, put the stick at y 107, below the bar. With the
  bar held at its first spot (`clearSpot` returning `spots[0]`), the fixed test fails with that same pair of boxes.
  So the check still catches a bar that stays on a control.
- Fix: the test waits, polling for up to 5 s, until the bar is clear of the chip, the pause button and every control.
  It no longer measures once in the frame before the bar follows. `--repeat-each 10` on small-phone and computer: 40
  passed.

Closed: 2026-12-09, by the step 8 pull request (#193) that changed `debug-window.spec.ts`.
