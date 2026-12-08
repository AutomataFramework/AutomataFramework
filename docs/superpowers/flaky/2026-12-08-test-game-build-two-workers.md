# `files.spec.ts` "changing the menu or the hud file changes the game, with no build" with two workers

Cause: a race in the test code, not in the test. Every worker builds the test game once (the `served` fixture in
`packages/shell/tests/lib/fixture.ts`), always from the same folder, `packages/shell/tests/fixtures/test-game/`. The
`automata()` plugin writes the game's Paraglide project into that folder's
`node_modules/.automata/project.inlang/settings.json` and compiles the words beside it. With two workers, both builds
ran at once: one worker read `settings.json` while the other was writing it, and Paraglide failed with
"SyntaxError: Unexpected end of JSON input". The first test that worker ran failed in its fixture.

- Seen: CI run 48120723868, job "browser 4 of 6" (147670356631), `[small-phone]`, on `main` 7fc4dd6, 2026-12-08,
  the first `main` push run after sized CI runs merged (`--workers=2`). 70 of its piece's tests passed. Its pull
  request runs and the merge queue run had passed: the race needs both builds to reach the words step together.
- Never retried to green.
- Fix: `buildTestGame` builds while holding a lock folder (`node_modules/.automata-build-lock` in the test game's
  folder), so the workers take turns. A lock older than 5 minutes was left by a worker that died, and is taken over.
  Checked by `packages/shell/tests/test-game-lock.test.ts`, shown failing first against a lock that did nothing.
- Not fixed here: two `npm run dev` or `npm run build` of one real game at once would race the same way. No game does
  that today; reported, not fixed (keep to the request).
