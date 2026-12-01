# `publish` read-back times out

Cause: `waitForNpm` gives up before npm serves a version it already took.

- Seen: runs 45940697237 and 45966147542 on `main`, 2026-11-27.
- What: npm took the upload, but `waitForNpm` in `scripts/publish-preview.ts` did not see the version within its five-minute read-back, so the run went red; the version was on npm afterwards.
- Open: a wait that does not hang on npm's serving delay. Never retried to green.
- Watch also: `core/tests/features/audio/audio.spec.ts` "mute(true) puts the master at 0" (fixed 2026-11-27, 400 of 400 green).
