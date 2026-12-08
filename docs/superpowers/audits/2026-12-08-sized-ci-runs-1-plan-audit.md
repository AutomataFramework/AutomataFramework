# Plan audit 1: CI runs only what a change touches

- Task: plan audit of `docs/superpowers/specs/2026-12-08-sized-ci-runs-design.md`, Framework #146.
- Commit examined: ed5109f (plan written at d5f0275, from `main` at 5e18964).
- Next step: the planner fixes I1 to I5; this auditor rechecks only the fix.
- Open decisions: I3 needs the owner's yes (or the skill lines leave this work).

Auditor: Opus 5.5, medium (read back from this session). Lane 3 (CI workflow file and a skill).

## Verdict

ed5109f FAIL: 5 important

The approach is sound: two graphs (Playwright's import graph and the workspace `package.json` edges), no Graphify,
every unknown falls to "everything", `main` and the merge queue always full, Safari's engine comes with its files, the
preview workflow is untouched. The packing bound in AC6 holds for longest-first into the lightest piece. The findings
are gaps that would make the feature silently do nothing, or drop a check, or contradict the plan itself.

## What was checked, against what

- Spec `/mnt/project-files/ci-sizing/spec.md`; kit `release` skill, Fast CI, Making CI fast and Sized runs; `this-repo`
  Sized runs; CLAUDE.md rules on Graphify, rules files and checks.
- At ed5109f: `.github/workflows/ci.yml`, `commit-authors.yml`, `preview.yml`, `playwright.config.ts`,
  `scripts/check-browser-shards.ts`, `tests/ci-caches.test.ts`, `packages/*/package.json`,
  `packages/shell/tests/lib/{fixture,test-game}.ts`, `packages/tools/tests/journeys/newcomer.spec.ts`,
  `packages/tools/tests/lib/{tools,built-game}.ts`, the list of every spec and helper under `packages/*/tests/`.
- Planner model: the file and the planner's thread state Fable 5.2, medium; this session could not read the planner
  session's model field. Not a finding; the coordinator can read it back.

## Important

**I1. The changed-file diff cannot work on CI's default checkout.**
UNIT: decision 1, unit 4. TAG: Important. REQUIREMENT: AC1 [1]; the plan's Outcome.
REASON: `git diff --name-only HEAD^1 HEAD` and `--only-changed=HEAD^1` need the merge commit's first parent, but the
`browser` job's `actions/checkout` has no `fetch-depth`, so it fetches depth 1 and `HEAD^1` does not exist.
EVIDENCE: `ci.yml` at ed5109f, `browser` job, `- uses: actions/checkout@3d3c42e…` with no `with:`. Rule 2 then turns
the git error into "everything" on every pull request: every check stays green and nothing is ever sized. No AC can see
it before merge (the lane 3 pull request's own runs are full by rule 3).
EXPECTED: the plan says the `browser` checkout uses `fetch-depth: 2` (and lists that in AC11 as the one checkout change),
and an AC names the first ordinary pull request after the merge whose manifest says `some` or a non-error `why`, read
by the builder in unit 5, not left to AC10.
FIX: the design file only (decision 1, AC11, unit 5's check).

**I2. "Tools reaches every package" contradicts AC1 for art.**
UNIT: decision 3 rule 5, AC1, AC3. TAG: Important. REQUIREMENT: the plan's own AC1 ("an art `src/` file gives only
art's spec").
REASON: rule 5 adds "the table: tools reaches every package", so an art change also picks every tools spec. Nothing in
tools reaches art: `packages/tools/package.json` lists only core, and the newcomer journey packs
`['core', '2d', 'shell', 'tools', 'create-automata']` (`newcomer.spec.ts:18`), no art.
EXPECTED: the table says exactly what tools reaches: core, 2d, shell and create-automata (template and source), with
the line it rests on for each, and AC3 checks that table.
FIX: the design file only (rule 5 and the "What the tests really reach" list).

**I3. The skill edit has no owner's yes.**
UNIT: unit 4, `.claude/skills/this-repo/SKILL.md`. TAG: Important. REQUIREMENT: CLAUDE.md, "Rules and hooks changes
(CLAUDE.md, the skills, `REVIEW.md`, the hooks) need the owner's yes each time"; the owner's 14:44 UTC yes covers "this
one lane 3 change to Framework's `ci.yml`" (plan, top).
REASON: the plan says the skill change will be told to the owner "once"; telling is not a yes.
EVIDENCE: plan header paragraph 2 and unit 4's Files column.
EXPECTED: either a decision card to the owner for the `this-repo` Sized runs lines before pull request 2 merges, named
in unit 5's check, or the skill lines move out of this work into their own rules change.
FIX: the design file only (header and units 4 and 5).

**I4. Dropping `ready_for_review` drops the last private-names check of the pull request's words.**
UNIT: decision 8. TAG: Important. REQUIREMENT: release, "Never check less: ... required checks only stay or grow".
REASON: `private-names` in `ci.yml` reads `PR_TITLE` and `PR_BODY`. Today a body edited after the last push (verdict
quotes, the preview line, notes) is read again when the pull request is marked ready. Without that trigger it is never
read again: `commit-authors.yml` re-runs on `edited` but does not run `check-private-names.ts`, and the merge queue run
has no pull request body.
EVIDENCE: `ci.yml` `private-names` env; `commit-authors.yml` `on.pull_request.types: [opened, reopened, synchronize,
edited]`.
EXPECTED: the plan keeps a check of the words that runs on `edited` or `ready_for_review` and does not start the browser
pieces (for example the private-names step added to `commit-authors.yml`'s job, or a small workflow of its own), and
says so in AC5 and AC11 (which today lists `commit-authors.yml` as unchanged).
FIX: the design file only (decision 8, AC5, AC11).

**I5. An empty piece leaves `browser-all` without its report.**
UNIT: decisions 4 and 9. TAG: Important. REQUIREMENT: AC4 [3] (the gate is honest) and decision 4 ("some pieces have
nothing to do and end after setup").
REASON: a piece with no pairs writes no `reports/piece-N.json`, so its upload (`if-no-files-found: error`) or
`node scripts/check-browser-shards.ts … reports/piece-N.json` fails, and every small run goes red. Mode "none" makes
all six empty.
EXPECTED: decision 9 says what an empty piece writes (its manifest and an empty report) and how the check reads it;
AC4 gains one `check-browser-shards` case for an empty piece and one for six empty pieces in mode "none".
FIX: the design file only (decisions 4 and 9, AC4).

## Nits

- N1. "core's world test bundles with rolldown (`tests/lib/bundle.ts`)": the file is the root `tests/lib/bundle.ts`.
  Rule 3 already sends a change to it to "everything", so only the wording is off.
- N2. Decision 9, "the listed tests are not exactly the manifest's pairs": say whether piece 1's `--list` step gets the
  same `--test-list` or the check filters the full list by the manifest. Either works; the builder should not guess.
- N3. Decision 5's fallback (one Playwright call per project) gives a piece several JSON reports, which the current
  `PLAYWRIGHT_JSON_OUTPUT_FILE` and `check-browser-shards` input do not take; name how they merge if the fallback is used.
- N4. Decision 6: the times go from `plan` to the pieces as a job output, which GitHub caps at 1 MB per job. Fine at
  today's few hundred pairs; one line saying so stops a later surprise.

## Checked and sound

- Rule order: `push`/`merge_group` first, errors second, files outside `packages/` third, so CI files, lockfile,
  `playwright.config.ts`, root `tests/` and `scripts/` all run everything (AC2). `packages/shell/compiled/`, fixtures and
  `package.json` fall under rule 4.
- 2d change runs shell journeys: correct, `packages/shell/package.json` lists `@automataframework/2d`.
- Safari: `tablet` is `devices['iPad (gen 7)']` (WebKit) and `phone-webkit` is WebKit; AC8 picks every project of a
  chosen file, and the merge queue is always full.
- Two workers: `served` is worker-scoped, `buildTestGame` uses `mkdtempSync`, `serve` listens on port 0, newcomer uses
  its own `mkdtempSync`; the plan's flake fallback is ordered and bounded.
- Times: only `main` saves; a miss gives equal weights, never fewer tests. Caches saved on `main` are readable from pull
  request and merge queue refs.
- `tests/ci-caches.test.ts:69` finds the step by `- run: pnpm test:browser --shard=`; the plan names the change to it.
- No Graphify in CI, matching CLAUDE.md; the conflict with the kit's Sized runs is reported as a second problem.
