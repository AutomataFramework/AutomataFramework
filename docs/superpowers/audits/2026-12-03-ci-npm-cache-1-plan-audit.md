Current task: plan audit of `docs/superpowers/specs/2026-12-03-ci-npm-cache-design.md`, #138 at 582b915.
Last commit: this audit file, on `claude/project-thread-c2khal` (based on `main` 2792b7e).
Next step: recheck the spec's fix for I1 when the builder thread sends it.
Open decisions: none.

# Plan audit 1: CI stops depending on npm's registry being quick

582b915 FAIL: 1 important

Auditor: Opus 5.5, medium, a fresh thread. Audited 2026-12-08 11:11 UTC. Lane 3 (CI workflow files).

Read: the spec at 582b915 (the only file the pull request changes against 2792b7e); `/mnt/project-files/ci-npm-timeout/facts.md`;
`docs/superpowers/owner-rules.md`; `docs/superpowers/history.md` (Standing permissions); the two newcomer flaky records
(`2026-12-02-newcomer-journey-silent-stall.md`, `2026-12-03-newcomer-npm-idle-timeout.md`); `.github/workflows/ci.yml`,
`preview.yml`, `publish.yml`; `packages/tools/tests/lib/run-within.ts` and `run-within.test.ts`;
`packages/tools/tests/journeys/newcomer.spec.ts`; the `build` skill; `REVIEW.md` (no lesson matches); the root
`package.json`; `pnpm/action-setup` `src/install-pnpm/run.ts` at ea17c68 (raw file); `@actions/cache`
`src/internal/cacheUtils.ts` (actions/toolkit `main`); `git ls-remote https://github.com/actions/cache refs/tags/v6.1.0`.

Graphify (index at 2792b7e, the spec's base): `run-within.ts` has two neighbours, `newcomer.spec.ts` and
`run-within.test.ts`; `ci.yml` has no code neighbours (`run-within.test.ts` reads it as text, found by grep). That
matches the spec's `## Reaches`.

## What was verified and holds

- The three failures and the job ids match the facts file and the newer flaky record.
- `pnpm/action-setup` at ea17c68 does `rm(dest, { recursive: true, force: true })`, then `npm ci` for a bootstrap pnpm,
  then `pnpm self-update` to the `packageManager` version. The spec's reason to replace it, not cache around it, holds.
- `actions/cache` v6.1.0 is 55cc8345863c7cc4c66a329aec7e433d2d1c52a9 (read with `git ls-remote` today).
- `packageManager` is `pnpm@10.34.9`. `publish.yml` is the only other user of `pnpm/action-setup`, and the spec keeps it
  out of scope with a reason. Every `uses:` in `.github/` today names a 40-character commit, so AC9's pin rule passes
  on the current files.
- The packages' `package.json`s use only `workspace:*` (no `catalog:`), so the journey key's hash over
  `packages/*/package.json` and the starter template's `package.json` covers every version npm is asked for.
- Decision 3 (split restore and save, save only on a miss, a passed test step and an existing folder) closes the
  save race the facts named. Decision 4 (no `restore-keys`) is needed for it, and the spec says why.
- Decision 5 (`offline` on a hit) fails fast with the missing package's name; `nopt` reads an empty or `false`
  `npm_config_offline` as false, so a miss installs as today.
- `run-within.test.ts` takes the first `timeout-minutes:` after `\n  browser:`, which stays the job's own 10, since a
  step-level `timeout-minutes: 3` comes after it. AC8 keeps that value.
- Two pull requests is what `build` asks: "CI workflow files change only in a pull request that changes no product
  code and no tests", and the workflow change lands first.
- Merge permission: `history.md` Standing permissions, "Merging (the owner, decision card 2026-11-27 04:32 UTC)",
  covers lane 3 once the required reviews pass and CI is green.
- The Playwright image pull staying its own row agrees with the owner's 2026-12-03 01:44 UTC line.

## Findings

### I1. The pnpm cache key is shared by host jobs and the browser job's container, and the two unpack it in different places

- UNIT: decision 1, `.github/actions/setup-pnpm/action.yml` (its cache key). TAG: Important.
- REQUIREMENT: Outcome ("on a run whose caches are warm, no `ci` or `preview` job asks the registry for pnpm"), AC2
  (every setup step logs a hit and prints `10.34.9`).
- REASON: `actions/cache` stores paths relative to `GITHUB_WORKSPACE` and keys the entry's version on the path
  strings as written plus the compression method, not on where they resolve. Host jobs and the browser container
  resolve `~/setup-pnpm` to different places relative to different workspaces, under one key.
- EVIDENCE: `cacheUtils.ts` `resolvePaths`: `path.relative(workspace, file)` ("Paths are made relative so the tar
  entries are all relative to the root of the workspace"); `getCacheVersion` hashes `paths` (the patterns) plus the
  compression method plus a salt. On a host job the workspace is `/home/runner/work/AutomataFramework/AutomataFramework`
  and home `/home/runner`, so the entry holds `../../../setup-pnpm`. In the browser container the workspace is
  `/__w/AutomataFramework/AutomataFramework` and home `/github/home` (facts file), so it holds
  `../../../github/home/setup-pnpm`. Whichever saves first owns `pnpm-Linux-10.34.9`:
  - a host entry unpacks in the container to `/setup-pnpm`, which user 1001 cannot write, so the restore fails and
    every browser piece misses and goes to the registry on every run (AC2 fails for 6 of the 11 jobs);
  - a container entry unpacks on a host to `/home/runner/github/home/setup-pnpm` with `cache-hit` true, so
    `$HOME/setup-pnpm/node_modules/.bin` is empty, the version check fails, and lint, typecheck, test, build and
    preview go red on every run until the entry is evicted.
  The two share a version only when both have `zstd` (the image's tools are not read in the spec); the spec's third
  risk names compression only for the journey cache, which only the container uses.
- EXPECTED: a container job and a host job never restore each other's pnpm entry, and AC2 shows a hit in both kinds.
- FIX: in the spec only: decision 1's key gets a segment that differs between the container and the host (for
  example an input the browser job sets, giving `pnpm-<runner.os>-playwright-<version>`, or the container image's
  digest); AC2 names one host job and one browser piece hitting their own entry; the third risk moves to decision 1.
  Files: `docs/superpowers/specs/2026-12-03-ci-npm-cache-design.md`.

### N1. Where `timeout-minutes: 3` goes

- UNIT: AC3. TAG: Nit. Steps inside a composite action take no `timeout-minutes`; it goes on each of the 11 workflow
  steps that use `./.github/actions/setup-pnpm`. Say so, and let AC9's test check it.

### N2. "The folder exists" cannot be read with `hashFiles`

- UNIT: decision 3. TAG: Nit. `hashFiles` only sees files under the workspace, and `.npm-journey` is under the home
  folder. The save condition needs a `run` step that sets an output; saying so saves the builder a failed run. Checking
  that npm's index folder in it is not empty, rather than only that the folder exists, also keeps a stray `npm` call
  from saving an empty cache.

### N3. A bad journey entry has no way back named

- UNIT: Boundaries. TAG: Nit. With `offline` on a hit, an entry that stops covering the journey fails every run until a
  hashed file changes. Name the way back: delete the entry by key
  (`gh api -X DELETE "repos/AutomataFramework/AutomataFramework/actions/caches?key=<key>"`) or bump a salt in the key.

### N4. Paths written with `~`

- UNIT: decision 1. TAG: Nit. `~` is not expanded in `$GITHUB_PATH`; write `$HOME/setup-pnpm/node_modules/.bin`
  there. (`actions/cache` does expand `~` in `path`.)

### N5. The merge permission to cite

- UNIT: the header. TAG: Nit. The lane 3 merge permission on record is `history.md` Standing permissions ("Merging",
  2026-11-27 04:32 UTC, lane 3 included); the 2026-12-01 17:21 UTC line is about not asking by card. Cite the first.

## Verdict

582b915 FAIL: 1 important (I1). The Nits are noted; only I1 blocks. I recheck only the change that answers I1.
