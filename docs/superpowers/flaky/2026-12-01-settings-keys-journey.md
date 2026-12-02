# `settings.spec.ts` "every setting by keys alone" lands on the wrong screen

Cause: not found yet. Possibly the same keys-during-screen-swap race as
`2026-12-01-shell-journey-main-menu.md`; not proven.

- Seen: run 46691111236, `browser` job, PR #27 head c8b6df8, 2026-12-01, on `[small-phone]` and `[tablet]`.
- What: `packages/shell/tests/journeys/settings.spec.ts:18`: "Waited for the screen "sound" but the game showed
  "language"." 2 failed.
- Green on the same commit: run 46689128964, 2026-12-01.
- Never retried to green.
- The same failure as `2026-12-01-settings-journey-keys.md` (same run, same line, same profiles): a second record of
  one flake. Its cause was the race condition fixed and proven by PR #30 (`2026-12-01-shell-journey-main-menu.md`).

Closed: 2026-12-02, as a duplicate of `2026-12-01-settings-journey-keys.md`, by PR #30 (merged as 501eb92); no
`settings.spec.ts` failure in the 11 failed `ci` runs since that merge.
