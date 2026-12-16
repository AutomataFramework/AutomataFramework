# `touch-forgiving.spec.ts` "14: a floating stick ... goes home when let go" on the small phone: no stick at the end

Cause: the test game's round ran out before the case did. On a slow runner the case's real-time waits (0.5 s and 2.5 s
after letting go) outlast the round's clock, the lose screen comes, the on-screen controls go with play, and the last
look read no stick at all: x 0, which is 76 px from home (the stick's home is 76 px from the left).

- Seen: ci run 49772678703, browser 2 of 10, `[small-phone]`, at 9f9e718 (`touch-forgiving.spec.ts:427`, 76 not under
  2), and again in the run at 017e26e, piece 6 (`:437`), after a first fix that waited for home to settle: that was the
  wrong cause and is taken out.
- Reproduced locally (Chromium, small-phone) by slowing the CPU through CDP (`Emulation.setCPUThrottlingRate` 10) after
  play starts: the last look found no `button.pad` at all, the screen was `lose`.
- Fix: the case's copy of the test game has a 120 second round (`content/level.json`), longer than the case. The
  checks are unchanged. The product is unchanged.
- After the fix: passes slowed 10 and 14 times, and unslowed on small-phone and computer.
- Never retried to green.

Closed: 2026-12-16, by the fix in `touch-forgiving.spec.ts` (step 10c's pull request #239).
