Task: lane 2 review of Framework PR #49 (flaky "content: MCP" schema test), round 1.
Commit: 3e04daf (reviewed 2026-12-01 20:17 UTC).
Next: builder adds the `Closed:` line; same reviewer rechecks only that diff.
Open decisions: none.

# Verdict: 3e04daf FAIL: 1 important

## What ran (Bun 1.4.4, cloud container, at 3e04daf)
- `bun test --randomize --seed=3 load.test.ts plays.test.ts` (no isolation): 1 fail, plays.test.ts:87 received `["goal"]`. Same with `--isolate`: 16 pass. Cause confirmed: leaked state through core's shared `schemas`.
- `bun test --randomize --seed=3` (whole suite): 2 fail ("content: MCP" and one isolation test). AC1 holds.
- `bun test` (default order): 1 fail, the isolation pair. AC2 holds.
- `pnpm test`: 296 pass, 0 fail, 49 files. `bun test --isolate --randomize` seeds 3, 1, 7, 42: 296 pass each. AC3 holds.
- `pnpm lint`, `pnpm typecheck`, `pnpm knip`: clean. No existing test changed. AC4 holds.
- `bun test ./.claude/hooks/`: 60 pass.
- Test entry points: ci.yml `test` job runs `pnpm test` (isolated now); `browser` runs Playwright; the hooks job runs `bun test ./.claude/hooks/` unchanged. No package has its own test script. No workflow file in the diff.
- Graphify (index 1899fb5): `defineKind` callers are controls.ts:53, load.test.ts:25, formats.ts defineShellKinds:165. No exported symbol changes in this diff.
- CI on 3e04daf: all checks green except `browser`, still running when read.

## Findings

UNIT: docs/superpowers/flaky/2026-12-01-content-schema-required.md
TAG: Important
REQUIREMENT: AC5 ("gets `Cause:` and `Closed:`") and `build` ("a `Closed:` line ends the record once it is fixed").
REASON: the record has no `Closed:` line, so the flake still counts as open.
EVIDENCE: `grep -n -i closed` on the file returns nothing; the sibling record 2026-12-01-shell-journey-main-menu.md has one.
EXPECTED: a `- Closed:` line naming this pull request or branch.
FIX: add that one line; touch only this file.

UNIT: PR body, `## Reaches`
TAG: Nit
REASON: lists load.test.ts and controls.test.ts for kinds.ts; Graphify also shows controls.ts and shell's defineShellKinds calling `defineKind`. No exported symbol changed, so nothing is required here.

UNIT: .github/workflows/ci.yml:236
TAG: Nit
REASON: the hooks job runs `bun test ./.claude/hooks/` without `--isolate`. It passes and shares no core state today; changing it is a lane 3 workflow edit, so it is only noted.

UNIT: packages/core/src/features/content/kinds.ts
TAG: Pre-existing
REASON: `schemas` is a module-level mutable registry; the PR body already reports it for the owner to queue.
