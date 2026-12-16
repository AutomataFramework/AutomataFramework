# `small-screens.spec.ts` journey 20 (E2): "Settings is all in view once reached" on the tablet (WebKit)

Cause: a race condition in the test. After each ArrowDown the journey waited for `settled` (no CSS or web animation
running) and then read every button's box once. Moving the focus scrolls the pause screen's list to the reached button,
but nothing tells the test when that scroll and the layout under it are done: `settled` only sees
`document.getAnimations()`. On a busy WebKit runner the one read could come before the reached button stood whole in
the list, so a button the player does see whole read as not in view.

- Seen: merge-queue run 49693212092, piece 4 of 10 (job 153072033838), `[tablet]` (WebKit), on the queue's merge
  commit 9bce0a4 (main 292c656 plus #222), 2026-12-16 01:33 UTC: `Settings is all in view once reached`
  (`small-screens.spec.ts:486`, seen was false) for "20 (E2): in the example's 212 px box, in en". The same test in
  es passed in the same job.
- The other result: #222 changes core content loading only, nothing the pause screen draws. Its PR run at
  97d6ce0 (ci 49692060561) was green; it was a sized run, and whether it chose this journey was not checked.
- Locally (WebKit 27.2, tablet, 292c656, test unchanged): 30 runs on 4 workers and 47 runs on 10 workers all passed
  this step (the 13 other runs on 10 workers stopped in setup on the test game's build lock, before the step). Not
  reproduced; the read once after `settled` is the only part of the step that waits on nothing.
- Fix: the step asks until the reached button is whole in view (`expect.poll`, 5 s), instead of reading once. Keys
  are still tapped, one press at a time. The product is unchanged.
- The check still fails by itself: with the arrow's focus set to `preventScroll: true` in `Shell.svelte` (so the list
  never scrolls), the polled step went red in en and es ("Settings is all in view once reached", "Ajustes ...") on
  the tablet. Put back before committing.
- After the fix: 30 of 30 on the tablet (4 workers), and 4 of 4 on small-phone and computer.
- Never retried to green.

Closed: 2026-12-16, by the fix in `small-screens.spec.ts` (pull request #224).
