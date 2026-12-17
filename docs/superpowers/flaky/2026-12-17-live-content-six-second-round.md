# `live-content.spec.ts`: "on an upright small phone in en, the card hides under a third of the picture"

Cause: the journey checks three file mistakes in one six-second round. On a slow runner the round can end between
listing the touch pads and measuring them. The lose screen removes the pads and HUD chips, so Playwright waits
for a control that never comes back.

- Seen: main run 49969974487, browser 9 of 10 (job 154025598803), `[computer]`, head 9c65530d, 2026-12-17 03:49 UTC.
  `locator.boundingBox` timed out after 15 s waiting for `.automata-shell .touch .pad` at index 1.
- Reproduced locally (Chromium, computer, 9c65530d) with CDP `Emulation.setCPUThrottlingRate` after play began.
  At tick 360 during the third mistake, play ended and both pads disappeared. The wait timed out on a HUD chip
  at 22× slowdown and the first pad at 24×.
- Fix: the `live` fixture gives each copy a 120-second round. The shared test game and the checks are unchanged.
- After the fix: both throttled runs passed with both pads still present. Without throttling, all 15
  `live-content.spec.ts` journeys passed on computer.
- Never retried to green.

Closed: 2026-12-17, by the fix in `live-content.spec.ts`.
