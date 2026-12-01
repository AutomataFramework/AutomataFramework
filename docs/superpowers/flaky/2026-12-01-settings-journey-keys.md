# `settings.spec.ts` "every setting by keys alone" loses its place

Cause: not found yet. Both failures are in the keys run only; touch and pad passed in the same run on every profile.

- Seen: run 46691111236 (`ci`, pull request run on `setup/kit-v8`), job 142798617028, head c8b6df8, 2026-12-01.
  That commit only changed `docs/superpowers/flaky/2026-12-01-shell-journey-main-menu.md` and
  `docs/superpowers/history.md`.
- What: `packages/shell/tests/journeys/settings.spec.ts:18` "every setting by keys alone, kept after a reload".
  `[small-phone]`: at line 45, "Waited for the screen "sound" but the game showed "language"." `[tablet]`: at line 56,
  the Everything slider read 85, not 90, after two ArrowRight presses (5 s poll). `[computer]` passed. 127 passed,
  2 failed.
- A guess, not proven: a key press lands while a screen swap is still under way (the same shape as
  `2026-12-01-shell-journey-main-menu.md`): Enter on "Sound" is taken by the leaving language screen, and one
  ArrowRight is lost.
- Open: not proven fixed. Never retried to green.
