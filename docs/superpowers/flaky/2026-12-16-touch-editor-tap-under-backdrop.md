# `touch-editor.spec.ts` "12, 13: in play the buttons fade to 30%..." on the small phone: a tap lands on the backdrop

Cause: the test game's round ran out under the case. The round is six seconds; the case waits 3.5 s of real time,
then goes through pause, settings and controls and back. On a slow runner the round ended along the way, and the
lose screen's dimmed backdrop (`.scrim`) took the last tap: Playwright reported that `.scrim` intercepts the tap, and
the tap timed out.

- Seen: ci run 49772678703, browser 2 of 10 (job 153335274397), `[small-phone]`, at 9f9e718, 2026-12-16 10:23 UTC
  (`touch-editor.spec.ts:54`); again in ci run 49780496408, browser 9 of 10 (job 153362551571), at c9f282e,
  2026-12-16 11:06 UTC (`touch-editor.spec.ts:57`), after the first fix.
- The first fix (017e26e) guessed a race with the pause screen's backdrop leaving, and waited for play and no
  backdrop before the tap. That was the wrong cause: the backdrop came back after the wait, from the lose screen.
- Reproduced locally (Chromium, small-phone, c9f282e) by slowing the CPU 10 times through CDP after play begins:
  2 of 2 failed the same way.
- Fix: the case's own copy of the test game gets a 120 s round. The wait for no backdrop stays (cheap, and true).
  The product is unchanged.
- After the fix: 2 of 2 with the CPU slowed 10 times; unslowed, touch-editor passes on small-phone and computer.
- Never retried to green.

Closed: 2026-12-16, by the fix in `touch-editor.spec.ts` (step 10c's pull request #239).
