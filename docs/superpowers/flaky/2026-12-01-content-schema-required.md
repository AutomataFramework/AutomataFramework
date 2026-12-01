# `plays.test.ts` "content: MCP" gets the level's own schema instead of the envelope

Cause: not proven yet. `content.ts` picks `schemas['kind:level']` when the game has registered it, else
`schemas['envelope']`. `schemas` is one shared registry in `@automataframework/core`, so whether `kind:level` is there
when this test runs depends on what loaded before it. The test expects the envelope's `required`
(`format`, `id`, `kind`); the failing run got a list with `goal` in it, the shape a game's level kind adds.

- Seen: merge-queue run 46732342965 (`ci`), job 142946977997 (`test`), queue branch for PR #48 on main 59bc3b8,
  2026-12-01. PR #48 only adds one row to `docs/superpowers/queue.md`.
- Green before: merge-queue run 46730643118 (`ci`), `test` passed on main 30a33b3 plus PR #46, which also only
  added one row to `docs/superpowers/queue.md`. No product, test or lock file differs between the two.
- What: `packages/tools/tests/features/commands/plays.test.ts:87`, `expect(files[0].schema.required)
  .toEqual(['format', 'id', 'kind'])` received a list with `goal`. 293 passed, 1 failed.
- Fix: open. Decide which schema `list_content` should give for a game's own kind, then make the test set up that
  registry state itself instead of relying on test order.
- Never retried to green.
