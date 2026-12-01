# Implementation audit 1: preview publish read-back

- Task: the one lane 3 review of pull request #47 at `8d5aac9`.
- Last commit: `8d5aac9` (the builder's; this audit adds only this file).
- Next step: none for the reviewer; the builder merges on green CI.
- Open decisions: none.

Verdict: **8d5aac9 PASS** (0 important, 2 nits). Reviewer: Fable 5.2, medium. Written 2026-12-01 19:55 UTC.

Read from `main` (`30a33b3`): `REVIEW.md`, `docs/superpowers/owner-rules.md`, the spec
`docs/superpowers/specs/2026-12-01-publish-read-back-design.md`, plan audits 1 and 2. `docs/superpowers/features.md`
names no publish journey, so no journey test is owed.

## What ran

- `bun test tests/scripts/publish-preview.test.ts` at `8d5aac9` in a fresh worktree: 45 pass, 0 fail. The 3
  `pack, on the real packages` tests did not start here (`pnpm build` fails in a worktree with no install); they are
  untouched by the diff and the CI `test` job passed on `8d5aac9`.
- The new test file against `main`'s script: fails to load on the missing exports (0 pass). The tests came first.
- One mutation (`readBack` pushes an earlier version left to `warnings` instead of `red`): 1 test fails. The check
  fails by itself.
- Live, read-only, 2026-12-01 19:55 UTC: `previewTag` gives `0.0.1-preview.33.sha-482a352` for `@automataframework/core` and
  `create-automata`, and `listed` is true for both.
- CI check runs on `8d5aac9`, read from GitHub: lint, typecheck, test, build, budgets, plan, private-names,
  commit-authors and rules succeeded; `browser` was still running when this was written.
- Graphify (`AutomataFramework/AutomataFramework`, graph at `1899fb5`): `scripts/publish-preview.ts` is imported only
  by `tests/scripts/publish-preview.test.ts`; a text search finds `.github/workflows/publish.yml` as its one runner.
  `## Reaches` lists both. No caller is left out.

## Criteria

| AC | Result | Evidence |
|---|---|---|
| AC1 | met | `waitForAll` returns `left` when empty or at the budget; two tests (clock 30 000 and 0) |
| AC2 | met | `previewTag`: URL with `%2f`, `no-cache`, `undefined` with no tag, throws naming package and status |
| AC3 | met | `readBack` messages match the spec word for word; current wins over earlier; mutation caught |
| AC4a | met | `earlierToCheck` test covers no tag, this run's version, an older version |
| AC4b | met | `finish` tests: nothing, warnings only, red with warnings |
| AC4c | met | `main` reads the tags before any upload, waits once for `[...earlier, ...current]`, prints warnings to stdout and red to stderr, sets `process.exitCode`; no branch of its own |
| AC5 | met | no `re-run` or `rerun` in the script; the `upload` comment keeps its reason |
| AC6 | met | the old "saying to re-run" test is the only test changed, named in the body |
| AC7 | met | diff touches 3 files; `publish.yml` untouched; other tests unchanged; CI lint, typecheck, test green |
| AC8 | met | repeated above |
| AC9 | met | the flake record has the `Cause:` line, names `waitForAll`, says what changed, stays open |

Standing rules: one commit, authored and committed by McThayDT, with a `Checked:` line and no trailer; the body starts
with the attribution lines and ends with "Requested by **McThayDT**"; no live-state file on the branch; no private name.

## Findings

UNIT: `docs/superpowers/flaky/2026-11-27-publish-read-back.md` (the AC9 follow-up). TAG: Nit.
REQUIREMENT: the spec's Outcome ("that version is checked again by the next run").
REASON: nothing measured shows npm moves the `preview` tag when it takes an upload rather than when it starts serving
the version. If the tag lags with the version, the next run reads the older tag and the slow version is never rechecked.
EVIDENCE: AC8 read the tag only for a version npm already served; an `npm serves` line for an earlier preview appears
on every normal run, so AC9's closing run does not show it either.
EXPECTED: one observation that the tag names a version npm does not serve yet.
FIX: at the first run that prints the warning, read `/-/package/<name>/dist-tags` while it is still unserved and write
the result into the flake record before its `Closed:` line. Files: the flake record only.

UNIT: `scripts/publish-preview.ts`, `previewTag`. TAG: Nit.
REQUIREMENT: AC2 (the error names the status that went wrong).
REASON: a 200 answer with no `json` throws "npm answered 200 for <name>.", which reads as if 200 were the fault.
EVIDENCE: `if (response.status !== 200 || !response.json) throw new Error(...)`. `fetch` always has `json`, so only a
test double reaches it.
EXPECTED: no misleading message. FIX: when the file is next touched; `scripts/publish-preview.ts` only.

Already noted by the builder, not a finding: the stale lines 16 to 19 of `publish.yml`, for a lane 3 follow-up.
