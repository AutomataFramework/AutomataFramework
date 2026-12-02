Task: lane 3 review of the flaky-records hook fix (`- Closed:` list items count as closed), four repos.
Last commit: 40416cb (Framework branch claude/project-thread-2achx0); this audit sits on top of it.
Next step: builder adds the plain `Closed:` case to the new test in all four repos; this reviewer rechecks the fix diff.
Open decisions: none.

# Flaky-records hook fix: implementation audit 1

Reviewer: Fable 5.2, medium. Lane 3 (`.claude/hooks/`), owner approved the change 2026-12-02.

Commits examined (the same two-file patch in each, compared byte for byte through the PR files API):

| Repo | Head | CI at head | Verdict |
| --- | --- | --- | --- |
| AutomataFrameworkExamples #53 | f1e289f | all green | FAIL: 1 important |
| AutomataFrameworkEditors #24 | ffb98eb | all green | FAIL: 1 important |
| AutomataFrameworkSite #154 | 504a591 | all green | FAIL: 1 important |
| AutomataFramework claude/project-thread-2achx0 (no PR yet) | 40416cb | not run (no PR) | FAIL: 1 important |

Audit all of your work for completeness, consistency, cohesion, and harmony, both within itself and relative to the
spec and relative to the codebase. Assume nothing. Verify everything. Investigate any incomplete implementations or
incomplete integrations. Do your best work.

## What ran (Framework checkout at 40416cb, bun 1.4.4)

- `bun test ./.claude/hooks/rules.test.ts -t flakyCap`: 2 pass.
- Mutation A, old regex `/^Closed:/m` restored: the new test fails on `- Closed: fixed in abc` (refused, expected not).
  The test fails by itself on the bug it targets.
- Mutation B, regex that only accepts list items `/^[ \t]*[-*+][ \t]+Closed:/m` (drops the plain form):
  `bun test ./.claude/hooks/` passes, 78 of 78. Nothing catches the loss of the plain `Closed:` form.
- Over-match probe of the new regex in node: true for `Closed: x`, `- Closed: x`, `* Closed: x`, `+ Closed: x`,
  `  - Closed: x`, tab-indented `Closed: x`; false for `Not closed: x`, `- Not closed: x`, `Not Closed: x`,
  ``then a `Closed:` line``, `closed: x`, `-Closed: x`, `Reopened, was Closed: x`, `> Closed: x`, `1. Closed: x`,
  `**Closed:** x`. No over-match: the match is anchored at line start, case-sensitive, and only whitespace and one
  bullet may come before `Closed:`.
- Framework `docs/superpowers/flaky/` on this branch: every closing line is a plain `Closed:` line, so all
  eight records with one count as closed under the new regex; the one mid-line mention (publish-read-back.md:13) does not.
- Reaches: `commitChecks` is file-local in `.claude/hooks/rules.mjs` (not exported); its only test file is
  `.claude/hooks/rules.test.ts`. Nothing missing from `## Reaches`.

## Findings

UNIT: `.claude/hooks/rules.test.ts`, new flakyCap test (all four repos). TAG: Important.
REQUIREMENT: the PR's criterion "A plain `Closed: ...` line still closes a record (existing test)" and CLAUDE.md
"A check is a test that fails by itself".
REASON: no test fails when the plain `Closed:` form stops closing a record.
EVIDENCE: Mutation B above, 78 of 78 pass. The existing test (`flakyCap: more open flakes than the cap...`) runs
`g('add', 'docs')` before its second assertion, so a staged `docs/superpowers/flaky/` file exempts the commit and it
passes whatever the count is.
EXPECTED: removing the plain form from the regex makes a test fail.
FIX: add `'Closed: fixed in abc'` as the first entry of the `for (const closed of [...])` list in the new test (it
stages only `src/`, so it depends on the count). Only `.claude/hooks/rules.test.ts`, in each of the four repos.

UNIT: `.claude/hooks/rules.mjs` flakyCap regex. TAG: Nit.
REASON: `1. Closed:` and `**Closed:**` still count as open. No record uses them today and the brief names only
`-`, `*` and `+` items, so this is a note, not a gap.

UNIT: existing flakyCap test's second assertion. TAG: Pre-existing.
REASON: it passes through the flaky-folder exemption, not through the count (see the Important finding). The fix
above covers the behaviour; the old assertion can stay as the exemption's test.

## Verdict

f1e289f FAIL: 1 important (Examples #53). ffb98eb FAIL: 1 important (Editors #24). 504a591 FAIL: 1 important
(Site #154). 40416cb FAIL: 1 important (Framework branch). The regex itself is right; only the test gap blocks.
