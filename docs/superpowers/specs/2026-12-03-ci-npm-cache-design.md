# CI stops depending on npm's registry being quick

Lane 3 (CI workflow files). Queue row "CI: npm downloads from `registry.npmjs.org` go idle and fail a job
(`EIDLETIMEOUT`)". Spec and plan written by the plan thread on Fable 5.2, medium, from `main` at 2792b7e. The plan
audit (Opus 5.5, medium) and the one review (Fable 5.2, medium) are fresh threads; the builder is the thread "Stop CI
timing out on npm" (Opus 5.5, medium). The owner's word for the merges is the standing permission "Merging" in
`history.md` (2026-11-27, lane 3 included, once the reviews pass and CI is green).

## The problem, measured

Three runs on 2026-12-03 failed with `EIDLETIMEOUT`, "Idle timeout reached for host `registry.npmjs.org:443`":

| Run | Where | What reached the registry |
|---|---|---|
| 47025023001, `main` push at 2ee104d | job `lint` | `pnpm/action-setup`'s self-installer |
| 47026662174, #136 at be5326c | `browser 1 of 6` | `newcomer.spec.ts`, `npm install` of the packed tarballs |
| 47036634954, #137 at 0580c3b | `browser 1 of 6` | the same step |

- The lint job sat in "Running self-installer..." from 03:06:32 to 03:12:24 UTC, 5 minutes 52 seconds, before npm
  gave up (job 143975746766's log). Nothing bounds that wait today.
- `pnpm/action-setup` at the pinned commit (`src/install-pnpm/run.ts`, read 2026-12-08) deletes its folder on every
  run, runs `npm ci` for a bootstrap pnpm 11, then `pnpm self-update` to the `packageManager` version (10.34.9). That
  is two registry downloads in each of 10 jobs per `ci` run, plus 1 in `preview.yml`. Because it deletes its folder
  first, a cache around it cannot help: the step itself has to go.
- The journey's two `npm install`s fetch the tarballs' third-party dependencies and `vite` from the registry on every
  run; nothing keeps npm's cache between runs. The journey runs on three profiles (small phone, tablet, computer), so
  up to three of the six pieces run it.
- `pnpm install --frozen-lockfile` is not part of the problem: with the pnpm store restored it took 1 to 2 seconds in
  run 47036634954.

## Outcome

On a run whose caches are warm, no `ci` or `preview` job asks the registry for pnpm, and the newcomer journey installs
with npm switched to offline, so a slow registry cannot fail them. On a cold cache (a new pnpm version, a changed
dependency list, or an evicted cache) the download still happens once, bounded so a stall fails in about two minutes
and names npm.

Patterns: Cache-Aside (look in the cache, on a miss fetch and fill it) for both caches; Single Writer for the journey
cache (only a piece that ran the journey and passed may fill it); Fail Fast for the offline switch on a hit.

## Decisions the facts asked for

1. **pnpm: our own small setup step, cached by version.** A composite action, `.github/actions/setup-pnpm/action.yml`,
   replaces `pnpm/action-setup` in `ci.yml` (10 jobs) and `preview.yml` (1 job). It reads the exact version from
   `packageManager` in `package.json`, restores `~/setup-pnpm` under the key `pnpm-<runner.os>-<where>-<version>`, and
   on a miss runs one `npm install --prefix ~/setup-pnpm pnpm@<version>` and saves it at once. It then adds
   `$HOME/setup-pnpm/node_modules/.bin` (written with `$HOME`, not `~`) to the path and checks `pnpm --version` equals
   the wanted version. `<where>` is an input of the action, `host` by default and `playwright` in the browser job:
   `actions/cache` stores a path relative to the workspace, and the home folder sits elsewhere in the container
   (`/github/home`) than on a host, so an entry saved by one unpacks in the wrong place on the other (plan audit 1,
   I1). The two kinds of job never share an entry. Other sources were weighed: Corepack also downloads from the
   registry, and caching around `pnpm/action-setup` cannot work (above).
2. **The journey's npm cache has its own folder.** The browser job's test step sets `npm_config_cache` to
   `.npm-journey` under the job's home folder, as an absolute path, and the cache steps name the same folder. Only npm
   run by the browser tests writes there, and the newcomer journey is the only browser test that runs npm, so "the
   folder exists" means "the journey ran in this piece". The pnpm install in decision 1 uses npm's usual folder.
3. **Save race: split restore and save, one rule for saving.** `actions/cache/restore` runs in every piece.
   `actions/cache/save` runs only when the key was missed, the test step passed, and npm filled the folder. A small
   `run` step after the tests decides the last one and sets an output: npm's index folder (`_cacache/index-v5`) under
   the journey folder exists and is not empty (`hashFiles` cannot see outside the workspace). A piece that
   did not run the journey has no such folder and saves nothing, so it can never put an empty cache under the key. Two or
   three pieces that ran the journey hold the same content; the first save wins and the rest only warn.
4. **Key, no fallback keys.** `npm-journey-<runner.os>-v1-<hash>`, the hash over `packages/*/package.json` and
   `packages/create-automata/template/package.json` (everything that decides what the journey installs). No
   `restore-keys`: a partial restore would make the folder exist in every piece and break decision 3. The key carries
   a short number, `v1`, before the hash. If an entry ever turns out wrong (a hit that fails with `ENOTCACHED`), the
   recovery is a pull request that raises that number; nobody needs to delete a cache by hand.
5. **Offline on a hit, not prefer-offline.** The test step sets `npm_config_offline` to whether the restore hit its
   exact key. On a hit, any package the cache lacks fails the journey at once with npm's `ENOTCACHED` and the package's
   name, instead of quietly going back to the registry. On a miss the folder is empty and npm installs as today.
   `prefer-offline` was weighed and left out: it hides a cache that has stopped covering the journey.
6. **The Playwright image pull stays its own row.** It is a different host (`mcr.microsoft.com`), was seen once, and
   happens before any step runs, so no cache step can reach it; a fix means another registry or no container, which
   needs its own measurements. This plan does not touch the browser job's image.

## Acceptance criteria

Pull request 1 changes only files under `.github/`. Its checks are its own CI runs, read from their logs and listed in
the pull request body with run and job ids.

- AC1. **No `pnpm/action-setup` in `ci.yml` or `preview.yml`.** Each of the 11 jobs uses `./.github/actions/setup-pnpm`
  after its checkout and before `actions/setup-node`.
- AC2. **pnpm from the cache.** In a run with a warm pnpm cache, every setup step logs a cache hit, runs no npm
  command, and prints `10.34.9` from `pnpm --version`; the body names one host job (`lint`) and one browser piece,
  each with its hit and its own key (`host`, `playwright`). `actions/setup-node`'s `cache: pnpm` still restores the
  store and `pnpm install --frozen-lockfile` still passes in all 11 jobs.
- AC3. **A cold pnpm install is bounded.** The miss path sets `fetch-timeout` 30000 and `fetch-retry-maxtimeout` 10000
  (the values `run-within.ts` uses), and each of the 11 workflow steps that use the action has `timeout-minutes: 3`
  (a step inside a composite action cannot carry one). The wrong version on the path fails the step by itself
  (`pnpm --version` compared with `packageManager`).
- AC4. **The journey cache fills once, from the right pieces.** In the first run with a new key, each piece logs a
  miss; pieces that ran the journey save; pieces that did not log that the folder is absent and save nothing.
- AC5. **A warm journey is offline.** In the next run on the same key, all six pieces log a hit, the test step's
  environment shows `npm_config_offline: true`, and `newcomer.spec.ts` passes on all three profiles.
- AC6. **`main` gets its own.** After the merge, the push run on `main` fills both caches in `main`'s scope, and the
  next pull request's first run hits both. The builder reads both runs and adds them to the body's evidence.
- AC7. **Pinned.** Every new `uses:` names a 40-character commit with its version in a comment:
  `actions/cache/restore` and `actions/cache/save` at 55cc8345863c7cc4c66a329aec7e433d2d1c52a9 (v6.1.0, read with
  `git ls-remote` on 2026-12-08). The builder reads that version's README for the inputs and outputs before using it.
- AC8. **Nothing else moves.** Job names, `needs`, `APPLIES`, the matrix, the image, every `timeout-minutes` already
  there, `publish.yml`, `fresh-agent.yml` and `commit-authors.yml` are unchanged. No test, script or product file is
  in pull request 1 (`build`: a CI workflow change lands alone, first).
- AC9. **The pin test (pull request 2, lane 1).** `tests/ci-caches.test.ts` fails if `ci.yml` or `preview.yml` names
  `pnpm/action-setup`; if the browser job lacks the restore step, the save step with all three conditions, or the two
  npm settings on its test step; if the journey key lists `restore-keys`; or if any `uses:` in `.github/` that is not
  a local path lacks a 40-character commit. It passes at once, so the builder shows it can fail: each condition is
  broken on purpose once, the failure pasted in the body, and the file put back.
- AC10. **The flake record.** In pull request 2, `docs/superpowers/flaky/2026-12-03-newcomer-npm-idle-timeout.md` says
  what changed and ends with a `Closed:` line naming pull request 1 and the AC5 run.
- AC11. `pnpm lint`, `pnpm knip`, `pnpm typecheck` and `pnpm test` pass on both pull requests.

## Boundaries

- A cold cache still reaches the registry: once per pnpm version, and once per change to the hashed `package.json`
  files, in the pull request's own scope and again on `main` after the merge. An idle registry in exactly that run
  still fails it, quickly. This plan does not claim otherwise.
- A warm journey installs the dependency versions npm chose when the cache was filled, until a hashed file changes.
  The `fresh-agent` workflow, not this journey, is what meets today's registry.
- `publish.yml` keeps `pnpm/action-setup` and no cache: it holds `id-token: write` and its header rules out caches.
- pnpm is installed by npm with the registry's own integrity check, as `pnpm self-update` does today; the committed
  bootstrap lockfile of `pnpm/action-setup` is no longer in the path. The version check in AC3 is the guard.
- No new secret, spend, service or dependency in `package.json`. `actions/cache` is GitHub's own action; the caches
  count toward the repo's free 10 GB and are dropped after 7 unused days.
- No retries, no wider job timeouts, no skipped test.
- Open product decisions: none.

## Risks the builder checks in its first run

- The browser job runs in a container whose home is `/github/home`; the journey folder must be the same path for
  npm and for the cache steps. The first run prints `npm config get cache` beside the restore step's path.
- pnpm reads `npm_config_*` too. The journey's own `pnpm build` and `pnpm pack` install nothing, so `offline` should
  not touch them; AC5's run proves it. If it does, the two settings move from the step into `run-within.ts`'s npm-only
  settings in pull request 2, and pull request 1 ships with the cache steps alone.
- `knip` may read the composite action's commands; if it flags one, the builder fixes the command, not knip's list.

## Audit

Plan audit 1 (`582b915 FAIL: 1 important`): I1 answered by the `<where>` part of the pnpm key (decision 1) and AC2's
two named hits, with the compression risk dropped as decision 1 now covers it; N1 by AC3, N2 by decision 3, N3 by
decision 4, N4 by decision 1, N5 by the first paragraph.

## Reaches (Graphify, index at 2792b7e)

- `.github/workflows/ci.yml`: read by `packages/tools/tests/lib/run-within.test.ts` (the browser job's
  `timeout-minutes`, unchanged). `.github/workflows/preview.yml`: read by no test.
- `packages/tools/tests/lib/run-within.ts` (neighbours: `newcomer.spec.ts`, `run-within.test.ts`): not changed; it
  passes the step's environment through to npm, which is how the two settings arrive.
- Journeys: `newcomer.spec.ts` on small phone, tablet and computer. Screens: none.
- No lesson in `REVIEW.md` has a trigger this diff matches (no template file changes; the key only reads one).

## Plan

| # | Unit | Waits on | Files | Output | Check |
|---|---|---|---|---|---|
| 1 | The pnpm setup action | the plan audit | `.github/actions/setup-pnpm/action.yml` | the action | used by unit 2 |
| 2 | Use it in 11 jobs | 1 | `ci.yml`, `preview.yml` | draft pull request 1 | AC1 to AC3: one cold run, one warm |
| 3 | The journey cache in the browser job | 2, same file | `ci.yml` | a push to pull request 1 | AC4 then AC5, on two runs |
| 4 | Review, merge, read `main` | 3 | none | merged pull request 1 | AC6, AC7, AC8, AC11 |
| 5 | Pin test and flake record | 4 merged | `tests/ci-caches.test.ts`, the flaky record | pull request 2 | AC9 to AC11 |

One session builds all five, in order. The second run each of AC2 and AC5 needs comes from the next push on the same
pull request (unit 3's push serves as unit 2's warm run), never from a rerun.

Budget: pull request 1 about 2 hours including four CI runs; pull request 2 about 45 minutes. Past twice that, the
builder reassesses and reports.

## Second problems, reported and not fixed here

- `preview.yml` runs `npx --yes wrangler@4.168.0` twice per run, and `fresh-agent.yml` runs two `npm install`s: both
  reach the registry and can idle the same way. No failure seen yet.
- Queue row "the browser job's Playwright image pull is slow" is marked lane 1, but any fix edits `ci.yml`: lane 3.
