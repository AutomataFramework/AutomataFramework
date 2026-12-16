# `test-game-lock.test.ts` "buildTestGame waits while another worker holds the lock, then builds" in a full unit run

What: the test makes the build lock folder itself (`mkdirSync(lockPath)`, line 48) to play "another worker". It failed
with `EEXIST: file already exists, mkdir '.../packages/shell/tests/fixtures/test-game/node_modules/.automata-build-lock'`:
the lock was really held at that moment, most likely by another test file building the test game in the same
`bun test --isolate` run (`packages/shell/tests/build.test.ts` and `tests/lib/fixture.ts` also call `buildTestGame`).
The lock folder was gone when looked at a minute later. A race between test files on one shared lock, not a product
fault.

- Seen: local `bun test --isolate` on Framework `claude/project-thread-bni398` at 6ca3e4c (step 10a, PR #242),
  2026-12-16 about 18:10 UTC: 1430 pass, 1 fail (this one). The same suite passed whole at 4105dff (1428 pass) and
  f12eff5 (1425 pass) the same afternoon, and CI's `test` job passed at 6ca3e4c.
- Never retried to green.
- The test file is untouched since #182 (2026-12-09); step 10a does not touch the build lock.
- Fix (not done here; a row for the flake fixer): the test should use a lock path of its own, or wait for the real
  lock to be free before taking it, so another file's build cannot collide with its "another worker".
