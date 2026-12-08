Task: implementation review of kit v18, Framework #140 (lane 3). Last commit: a427fa1 judged. Next step: builder cherry-picks this file, reviewer rechecks the new head. Open decisions: none.

# Kit v18 implementation audit, round 1: Framework #140

Verdict: **a427fa1 PASS** (1 nit). Reviewer: fresh session, Fable 5.2, medium.
Examined: `REVIEW.md` from `main`, the pull request body (criteria, `## Edge cases`, `## Reaches`) and the diff
`origin/main...a427fa1004356498e43de348f02b49c2d819ab8c`.
Source: `mcthaydt/claude-md-kit`, cloned here, tags `v15` and `v18` (558b682, the tip of its default branch).

Audit all of your work for completeness, consistency, cohesion, and harmony, both within itself and relative to the spec
and relative to the codebase. Assume nothing. Verify everything. Investigate any incomplete implementations or incomplete
integrations. Do your best work.

## What was checked

- Kit carried faithfully: for each kit file, the added and removed lines of the kit's `git diff v15 v18 -- apps/<file>`
  were compared by program with those of this pull request's diff. `.claude/hooks/rules.mjs`, `.claude/hooks/rules.test.ts`,
  the `build` and `staged-path` skills and `REVIEW.md` are identical to the kit's change. `.claude/kit-version.json` is the
  kit's file at `v18` byte for byte (Base 18, Apps 12; it said 8 and 8 before). The `review` skill
  carries the kit's new "Edge cases and CI" line, plus this repo's own Looks apart line folded into the
  walk-file line (wording kept, one "and" dropped); measured at a427fa1 the file is 80 rows at 120 columns, its limit.
- No kit file under `apps/` changed between v15 and v18 other than those; the rest of the kit's diff is `core/`, `games/`,
  `hooks/`, `paste/`, `README.md` and `versions.json`, none of which a repo carries.
- Sonnet: `git grep -il sonnet` at a427fa1 finds only `owner-rules.md` lines 9, 49 and the new line 84, `history.md` line 33, the plan audit, two archived
  2026-11-29 docs, and the fixtures in `tests/scripts/check-commit-authors.test.ts` (a Sonnet co-author line must be
  refused) and `tests/scripts/fresh-agent-report.test.ts` (sample report data).
  No role, Settings line, skill, hook or workflow default names Sonnet.
- Fresh-agent default: `.github/workflows/fresh-agent.yml` line 30, `claude-model` default, is `claude-opus-5-5` (was
  `claude-sonnet-5-5`). It is the only model id in `.github`, `scripts` and `.claude`. The `--max-budget-usd 2` stop on
  line 107 is unchanged. The workflow runs by hand only (`workflow_dispatch`).
- Owner rule: `docs/superpowers/owner-rules.md` gains exactly one line, dated 2026-12-08 12:20 UTC, quoting "we don't use
  sonnet anymore, we use opus instead" and saying that where a model is needed and Settings names none it is Opus 5.5.
  Every existing line is unchanged. It agrees with Settings in `CLAUDE.md` ("a role not listed is Opus 5.5").
- `docs/superpowers/history.md` gains one Setup line for the update, naming tag `v18` and commit 558b682, which match the kit.
- Commits `origin/main..a427fa1`: every one authored by McThayDT, each with a `Checked:` line, no co-author or session
  line (the `commit-authors` job is green).
- Ran here at a427fa1: `bun test ./.claude/hooks/rules.test.ts`, 68 pass, 0 fail, 506 expects (the kit's new REST create
  and edit cases among them). The `rules` CI job runs the hook, rules-length and permissions tests together.
- `## Reaches`: `rules.mjs` is named only by `.claude/settings.json`, `launch.mjs`, its own test, the `release` skill and
  CI; no product code imports it and no exported product symbol changes. The skills and `REVIEW.md` are read by
  sessions only. Agreed with the body.
- Standing rules in `REVIEW.md`: the diff touches no screen, journey, package or picture, so none of them is in play.
  No private game name is added.

## Edge cases

No product file changes (hooks, skills, rules text, docs), so each case is one line on why it cannot happen, as `build`
allows, with the CI job that ran the product unchanged.

- Leaving mid-request: PASS. No request, page or save is touched by this diff.
- Slow or failed network: PASS. No network call in the product is touched.
- The smallest phone: PASS. No screen or layout is touched.
- WebKit: PASS. No browser code is touched; the six `browser n of 6` jobs and `browser-all` ran and are green.

## CI at a427fa1

Every job had ended when read (runs 48059692660, 48059692869 and 48059692760):

- gate: success
- browser-all: success
- browser 1 of 6: success
- browser 2 of 6: success
- browser 3 of 6: success
- browser 4 of 6: success
- browser 5 of 6: success
- browser 6 of 6: success
- budgets: success
- typecheck: success
- build: success
- lint: success
- test: success
- private-names: success
- rules: success
- commit-authors: success
- plan: success
- preview: success
- commit-authors (second run): success
- private-names (second run): success

## Findings

No Important finding.

**N1. Nit.** UNIT: `tests/scripts/fresh-agent-report.test.ts` lines 26 and 29. REQUIREMENT: the owner's 2026-12-08 12:20 UTC
line. REASON: the sample report still names `claude-sonnet-5-5`; it is test data, not a role or a default, and the body
names it as left on purpose. EVIDENCE: `git grep -in sonnet a427fa1 -- tests`. EXPECTED: the sample names a model the
project uses. FIX: swap the sample id to `claude-opus-5-5` when that file is next touched; that file only.
