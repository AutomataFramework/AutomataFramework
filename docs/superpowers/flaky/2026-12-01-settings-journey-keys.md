# `settings.spec.ts` "every setting by keys alone" loses its place

Cause: not found yet. Both failures are in the keys run only; touch and pad passed in the same run on every profile.

- Seen: run 46691111236 (`ci`, pull request run on `setup/kit-v8`), job 142798617028, head c8b6df8, 2026-12-01.
  That commit only changed `docs/superpowers/flaky/2026-12-01-shell-journey-main-menu.md` and
  `docs/superpowers/history.md`.
- What: `packages/shell/tests/journeys/settings.spec.ts:18` "every setting by keys alone, kept after a reload".
  `[small-phone]`: at line 45, "Waited for the screen "sound" but the game showed "language"." `[tablet]`: at line 56,
  the Everything slider read 85, not 90, after two ArrowRight presses (5 s poll). `[computer]` passed. 127 passed,
  2 failed.
- Seen again: merge queue run 46695538686 (`gh-readonly-queue/main/pr-29-2a1944d`), job 142814468624, 2026-12-01:
  `[computer]`, line 37, the "Idioma" heading never showed after pressing "Español" by keys. 128 passed, 1 failed.
  That queue entry was a docs-only pull request (#29). The queue entry for #28 (run 46693255934) also failed its
  browser job on the same journey (`[small-phone]`, job 142806251740).
- A guess, not proven: a key press lands while a screen swap is still under way (the same shape as
  `2026-12-01-shell-journey-main-menu.md`): Enter on "Sound" is taken by the leaving language screen, and one
  ArrowRight is lost.
- Never retried to green.
- Cause found (2026-12-01, PR #30): the race condition guessed above. A new screen took its focus one frame late, so a
  key pressed in that frame was undone. `settings.spec.ts` "an arrow pressed the moment a screen opens is kept"
  presses a key inside that frame and failed every time before the fix (`2026-12-01-shell-journey-main-menu.md`).
- Every failure here (46691111236, 46695538686, 46693255934) ran before #30 merged.

Closed: 2026-12-02, by PR #30 (merged 2026-12-01 17:20 UTC as 501eb92). Since then 45 `ci` runs on `main` passed, up
to a686afa (run 46801430121), and none of the 11 failed `ci` runs on any branch since then failed in `settings.spec.ts`.
