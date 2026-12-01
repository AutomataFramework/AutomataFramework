# `plays.test.ts` "content: MCP" gets the level's own schema instead of the envelope

Cause: leaked state. `bun test` ran every test file in one process with one module registry, so `schemas` in
`@automataframework/core` was shared by all of them. `packages/core/tests/features/content/load.test.ts` calls
`defineKind('level', looseObject({ goal }))`, and whenever Bun ran that file before
`packages/tools/tests/features/commands/plays.test.ts`, `list_content` found `kind:level` and returned its schema
(`required: ["goal"]`) instead of the envelope's. The file order is not fixed, so the result changed between runs.
Shown on 59bc3b8: `bun test --randomize --seed=3 packages/core/tests/features/content/load.test.ts
packages/tools/tests/features/commands/plays.test.ts` fails the same way (received `["goal"]`), every time; with
`--isolate` it passes. Not a race, the network or the code's own randomness. The product is right: a game's process
holds only the kinds that game defines.

- Seen: merge-queue run 46732342965 (`ci`), job 142946977997 (`test`), queue branch for PR #48 on main 59bc3b8,
  2026-12-01. PR #48 only adds one row to `docs/superpowers/queue.md`.
- Green before: merge-queue run 46730643118 (`ci`), `test` passed on main 30a33b3 plus PR #46, which also only
  added one row to `docs/superpowers/queue.md`. No product, test or lock file differs between the two.
- What: `packages/tools/tests/features/commands/plays.test.ts:87`, `expect(files[0].schema.required)
  .toEqual(['format', 'id', 'kind'])` received a list with `goal`. 293 passed, 1 failed.
- Fix: `pnpm test` runs `bun test --isolate`, so each test file starts from fresh modules. `list_content` keeps giving
  a game's own kind its schema and anything else the envelope. `packages/core/tests/features/content/isolation-a.test.ts`
  and `isolation-b.test.ts` each register a kind and fail if they see the other's, so a run without isolation fails
  every time instead of now and then.
- Never retried to green.
- Closed: 2026-12-01, by PR #49 (`pnpm test` runs `bun test --isolate`; the isolation pair fails any run that shares modules).
