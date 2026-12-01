# `settings.spec.ts` "every setting by keys alone" lands on the wrong screen

Cause: not found yet. Possibly the same keys-during-screen-swap race as
`2026-12-01-shell-journey-main-menu.md`; not proven.

- Seen: run 46691111236, `browser` job, PR #27 head c8b6df8, 2026-12-01, on `[small-phone]` and `[tablet]`.
- What: `packages/shell/tests/journeys/settings.spec.ts:18`: "Waited for the screen "sound" but the game showed
  "language"." 2 failed.
- Green on the same commit: run 46689128964, 2026-12-01.
- Open: not proven fixed. Never retried to green.
