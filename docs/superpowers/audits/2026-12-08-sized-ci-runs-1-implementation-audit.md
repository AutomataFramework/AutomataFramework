Current task: implementation review of #150 (sized CI runs, pull request 1 of 3) at bfb63d2.
Last commit: this audit file, on `claude/project-thread-lr3n44` (based on `main` b837c1f).
Next step: judge pull request 2 (`ci.yml`, lane 3) when the builder thread says it is ready.
Open decisions: none.

# Implementation audit 1: sized CI runs, the selector, even pieces and the gap check (pull request 1)

bfb63d2 PASS

Reviewer: Fable 5.2, medium, a fresh thread. Reviewed 2026-12-08 15:37 UTC. Lane 2 (new shared CI scripts and a changed
check script; no workflow file, no product code). No Important finding; four nits.

Read, from `main` at b837c1f: `REVIEW.md`, the spec `docs/superpowers/specs/2026-12-08-sized-ci-runs-design.md`,
`.github/workflows/ci.yml`, `playwright.config.ts`. Read at bfb63d2: the whole diff against `main` (10 files, 987 lines
added, 17 removed), both commits (6e10721, bfb63d2), the pull request body. `main` gained one `queue.md` line since the
branch's base (45437ff); GitHub reports the pull request as mergeable and clean.

Graphify (index at b837c1f): `findGaps` is called by `scripts/check-browser-shards.ts` itself and by
`tests/scripts/check-browser-shards.test.ts`, as `## Reaches` says. Its new third argument has a default, so the old
call in `ci.yml`'s `browser-all` behaves as before, and that job passed at this head with only
`scripts/check-browser-shards.ts` checked out (the new `import type` is erased, so the missing selector file does not
matter). The three new scripts are read only by their own tests. No caller is left out.

## The criteria

| Criterion | Result | Evidence |
| --- | --- | --- |
| AC1 sized | PASS | `tests/scripts/select-browser-tests.test.ts`, "sized": all seven cases of the plan, each with its `why`, against the repo's real `package.json` files and spec files |
| AC2 any doubt runs everything | PASS | 16 file cases, one parent, an empty diff, a `src/` change that reaches nothing, a thrown error from `parents`, `changed`, `onlyChanged`, `packages` and `times` (see reading 2 for the test list) |
| AC3 the reach table cannot drift | PASS | `tests/sized-runs.test.ts`; I made it fail myself (below); see reading 1 |
| AC4, unit part | PASS | `push`, `merge_group` and `workflow_dispatch` give everything; eight new `findGaps` cases, one per failure of decision 9, plus the three empty-piece cases |
| AC6, unit part | PASS | 200 seeded weight sets hold the bound; reversed input gives the same pieces; median and equal-weight cases |
| AC8, unit part | PASS | every profile of a chosen file is chosen; a shell change brings `tablet` and `phone-webkit` pairs |
| Lint, knip, typecheck, tests | PASS | CI jobs `lint`, `typecheck`, `test` at bfb63d2 (below) |

What I ran myself at bfb63d2, in a cloud container (node 22.23.5, bun 1.4.4, Playwright 1.65.1):

- `bun test tests/scripts tests/sized-runs.test.ts tests/ci-caches.test.ts`: 404 pass, 0 fail.
- AC3 failing on purpose: a scratch file `packages/core/tests/lib/break-on-purpose.ts` holding a relative path into
  `packages/2d/` gave `packages/core/tests/lib/break-on-purpose.ts names 2d, which core does not reach`. Removed again.
- The real command, `GITHUB_EVENT_NAME=pull_request node scripts/select-browser-tests.ts --piece 1` and `--piece 2`, on
  four scratch merge commits with two parents each (never pushed). The two manifests were byte-equal every time.

| Changed in the scratch merge | Mode | Pairs chosen | Pairs per piece |
| --- | --- | --- | --- |
| `shell/tests/journeys/look.spec.ts` and `shell/tests/features/formats/toml.test.ts` | some | 2 of 85 | 1, 1, 0, 0, 0, 0 |
| `shell/tests/lib/fixture.ts` | some | 73 of 85 | 13, 12, 12, 12, 12, 12 |
| `tools/tests/features/check/start.test.ts` | none | 0 of 85 | all empty; piece 1 wrote the empty `list.json`, both wrote an empty `piece-N.json` |
| `art/src/index.ts` and `tools/tests/lib/tools.ts` | some | 6 of 85 | 1, 1, 1, 1, 1, 1 |

A run of mine that left `reports/` and `selected/` in the diff by my own mistake gave mode "all" naming those files,
which is rule 3 doing its job.

## Two readings, judged

1. **AC3 leaves out `*.test.ts` and create-automata's `template/`: accepted.** With nothing left out the check gives
   11 lines over 8 files: `shell/tests/features/theme/default.test.ts` (names tools), create-automata's `create.test.ts`
   and `cli.test.ts`, and five template files. The table decides one thing: which packages' browser specs run when a
   package's code changes. A unit test is not a browser spec and runs whole in `bun test` on every change that is not
   notes only, so what it names cannot make a sized run skip a test that could break. The template is copied out, not
   run by create-automata; create-automata has no `.spec.ts` (43 spec files, none there); a template change runs
   everything by rule 4; and the tools specs that build from the template are chosen for any core, 2d or shell change.
   Any helper or spec added to create-automata outside `template/` is still scanned. The plan's table is unchanged.
2. **A test list that cannot be read fails the piece instead of running everything: accepted.** With no list there is
   nothing to run, and "everything" would be an empty set. Failing is the safe side of rule 2, and a test pins it.

## Findings

No Important finding.

- UNIT: `scripts/select-browser-tests.ts`, `select`. TAG: Nit. REQUIREMENT: "any doubt runs everything". REASON: rule 8
  is applied to the whole run, as the plan words it, so a `src/` change that reaches no spec is quiet when another
  changed file chose something. EVIDENCE: lines 198 to 199 test `chosen.size === 0` once, after every file. It cannot
  happen today (every package is reached by one with specs). EXPECTED: a reach file whose own pairs are empty runs
  everything. FIX: in the reach branch, push a doubt when `found` is empty; that file and its test only.
- UNIT: `scripts/check-browser-shards.ts`. TAG: Nit. REQUIREMENT: decision 9. REASON: nothing checks that there is one
  manifest per piece; with no `--manifest` at all it checks the old way. EVIDENCE: `findGaps` reads `manifests[0]` and
  compares the rest to it. EXPECTED: pull request 2 names the six manifest files one by one (a missing file then
  throws), not a pattern that can match none. FIX: in pull request 2's `ci.yml`; I will read for it there.
- UNIT: `scripts/select-browser-tests.ts`, `pack`. TAG: Nit. REASON: a recorded time that is not a number is skipped for
  the median but still used as the weight, which would put every pair in piece 1. Every test still runs. FIX: use the
  fallback unless the value is a number; that file only.
- UNIT: the pull request body, "One reading to judge". TAG: Nit. REASON: it says the whole scan "named 11 files"; it
  gives 11 lines over 8 files. FIX: the body's wording, when next edited.

## Changed existing tests

- `tests/ci-caches.test.ts`: finds the browser test step by `npm_config_offline:` instead of by its command, and adds
  that the step starts with `- run: pnpm test:browser `. The two cache lines it asserts are the same. Named in the
  body with its reason; not weakened.
- `tests/scripts/check-browser-shards.test.ts`: the seven old cases are untouched; eight added.

## Edge cases

- Leaving mid-request: no screen changes. Ran: the unit tests for an empty piece and for mode "none" (a piece with
  nothing to do leaves a full set of files). PASS.
- Slow or failed network: the selector uses git and files only. Ran: "with no times every pair weighs the same" and "a
  thrown error reading times runs everything". PASS.
- The smallest phone: `small-phone` pairs come with every chosen file (AC8's test); CI's six browser pieces ran every
  `small-phone` test at this head. PASS.
- WebKit: this container has none. CI jobs `browser 1 of 6` to `browser 6 of 6` and `browser-all` at bfb63d2 ran the
  `tablet` and `phone-webkit` tests (the run is still the whole suite; `ci.yml` is unchanged). PASS.

## CI at bfb63d2

Every job ended; all green on the first attempt, so there was no failing log to read.

| Run | Job | Result |
| --- | --- | --- |
| ci 48094350870 | plan | success |
| ci 48094350870 | rules | success |
| ci 48094350870 | private-names | success |
| ci 48094350870 | commit-authors | success |
| ci 48094350870 | lint | success |
| ci 48094350870 | typecheck | success |
| ci 48094350870 | test | success |
| ci 48094350870 | build | success |
| ci 48094350870 | budgets | success |
| ci 48094350870 | browser 1 of 6 | success |
| ci 48094350870 | browser 2 of 6 | success |
| ci 48094350870 | browser 3 of 6 | success |
| ci 48094350870 | browser 4 of 6 | success |
| ci 48094350870 | browser 5 of 6 | success |
| ci 48094350870 | browser 6 of 6 | success |
| ci 48094350870 | browser-all | success |
| ci 48094350870 | gate | success |
| preview 48094351169 | preview | success |
| commit-authors 48094351424 | commit-authors | success |
| commit-authors 48094351424 | private-names | success |

## Standing rules

Both commits are authored by McThayDT, carry a `Checked:` line and no co-author or session line. The body ends with
"Requested by **McThayDT**" and has `## Reaches`. The live-state file is gone at bfb63d2. No private name, no new
dependency, no Graphify in the scripts. `REVIEW.md`'s one lesson (a changed template) does not apply: the template is
read, not changed.
