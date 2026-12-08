Task: plan audit of kit v18, Framework #140 (lane 3). Last commit: b5731c5 judged. Next step: builder fixes I1, same auditor rechecks. Open decisions: none.

# Kit v18 plan audit, round 1: Framework #140

Verdict: **b5731c5 FAIL: 1 important** (1 nit, 1 note). Auditor: fresh session, Opus 5.5, medium.
Examined: the `## Plan`, acceptance criteria and `## Reaches` in the pull request body, and the diff `origin/main...b5731c5`
(first head dbd562e, then 61fdc61, a clean merge of `main`, then b5731c5, which adds one `owner-rules.md` line).
Source: `mcthaydt/claude-md-kit` tag `v18` (558b682), the newest tag; no commit on the kit's default branch after it.

Audit all of your work for completeness, consistency, cohesion, and harmony, both within itself and relative to the spec
and relative to the codebase. Assume nothing. Verify everything. Investigate any incomplete implementations or incomplete
integrations. Do your best work.

## What was checked

- Kit source: `git diff v15 v18` touches `apps/.claude/hooks/rules.mjs`, `rules.test.ts`, `kit-version.json`, the
  `build`, `review` and `staged-path` skills and `apps/REVIEW.md`; the rest is `core/`, `games/`, `hooks/`, `paste/`,
  `README.md` and `versions.json` (pinned-commit wording in the One prompt, not repo files). `apps/CLAUDE.md` unchanged.
  The plan's claim that no other apps file changed holds.
- Kit diff against the PR diff, every added and removed line compared per file (zero-context patches): `rules.mjs`,
  `rules.test.ts`, `build`, `staged-path` and `REVIEW.md` are identical to the kit's. `review` carries the kit's new
  "Edge cases and CI" line, plus the Looks apart line folded into the walk-file line (wording kept, one "and" dropped),
  as the plan says. `kit-version.json` is `{"base": 18, "apps": 12}`, the kit's file at `v18` byte for byte.
- `bun test` of `rules.test.ts`, `rules-length.test.ts` and `permissions.test.ts` at dbd562e: 85 pass, 0 fail (the
  later heads change no hook, skill or test file).
- Sonnet: `git grep -i sonnet` at b5731c5 finds only `owner-rules.md` lines 9 and 49 (the switch) and the new 12:20 line,
  `history.md` line 33, two archived 2026-11-29 docs, and the fixtures in `tests/scripts/check-commit-authors.test.ts`
  and `fresh-agent-report.test.ts`. `fresh-agent.yml`'s default `claude-model` is now `claude-opus-5-5`. No role,
  Settings line or workflow default names Sonnet.
- Owner rules: the new line quotes the owner's 12:20:14 UTC message in the builder thread ("basically, we don't use
  sonnet anymore, we use opus instead"), dated, one line, as CLAUDE.md asks. It agrees with CLAUDE.md Settings ("a role
  not listed is Opus 5.5") and with the 2026-12-02 03:46 line. No owner rule is broken by the plan.

## Findings

**I1. Important.** UNIT: the pull request body (`## Plan`, acceptance criteria). REQUIREMENT: the brief is the body's
criteria; "Report honestly" and "Before reporting a status, read it again". REASON: the body still says
"`docs/superpowers/owner-rules.md` untouched" (ticked), and the Plan does not name the owner-rules line, but b5731c5 adds
one (`owner-rules.md` +1). EVIDENCE: `git diff --stat origin/main...b5731c5` lists `docs/superpowers/owner-rules.md | 1 +`;
the body read at 12:22 UTC still carries the untouched criterion. EXPECTED: the Plan names the added owner-rules line
and why (the owner's 12:20 UTC words), and the criterion reads that `owner-rules.md` gains exactly that one dated line
and nothing else changes. FIX: edit the pull request body only.

**N1. Nit.** UNIT: `fresh-agent.yml` ceiling. REASON: Opus 5.5 costs more per token than the old Sonnet default, so a
run reaches the unchanged $2 `--max-budget-usd` stop sooner. The $2 a run and the owner's $25 a month (owner-rules
line 20) still bound spend, so no rule breaks; the next fresh-agent batch should read its reports for runs cut short by
the ceiling. FIX: none now; a line in the body's Plan saying so is enough.

**Note.** The owner-rules line says "scheduled task"; scheduled tasks live outside the repo, and the plan already
states they name no Sonnet. Nothing to change.

## Reaches

Plan's `## Reaches` checked: `rules.mjs` has no product importers; it runs through `.claude/settings.json` and
`launch.mjs`; its tests are the hook tests above. `fresh-agent.yml` is `workflow_dispatch` only. Agreed.
