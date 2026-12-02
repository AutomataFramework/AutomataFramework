- Current task: plan audit 1 of #127 (queue row L3-n2, one lesson line in `REVIEW.md`)
- Last commit examined: 7f54a13
- Next step: none for this auditor; the builder may take nit N1 before the one review
- Open decisions: none

**7f54a13 PASS**

# Leftover nit L3-n2: plan audit 1

Auditor: Opus 5.5, medium. Lane 3 (rules file). Read #127's body (the plan is the line itself), the diff
`origin/main...7f54a13` and `REVIEW.md` at 7f54a13. Audited 2026-12-02 23:07 UTC.

## What was checked

- **Owner's word.** The owner chose "Yes, one line in REVIEW.md" on the L3-n2 card, 2026-12-02 21:50 UTC (project
  memory `review-template-readers-rule`). The plan adds exactly one line, in `REVIEW.md`. Matches.
- **Scope.** The diff touches only `REVIEW.md` (two added rows: a blank line and the bullet) and
  `docs/superpowers/queue.md` (status cells of L3-n2 and L2-p1). Criterion 4 holds. Commit 7f54a13 is authored by
  McThayDT and carries a `Checked:` line.
- **Shape of a lesson.** `## Lessons` asks for one line each with its trigger, what to look for and the failure behind
  it. The line has all three: trigger `packages/create-automata/template/` (a path a diff shows), look for every reader
  of the template under `## Reaches`, failure #122. It is one list item, hard-wrapped to two rows.
- **Why a lesson and not a test.** Nothing in the repo reads a pull request body's Reaches, so no test can catch a
  reader left out; `build` sends a miss to `REVIEW.md` when no test fits. The root cause also argues for a lesson: the
  template's readers find it by a path string (`scripts/check-line-budgets.ts:16`,
  `packages/tools/tests/lib/tools.ts:18` `templateGame`), not by an import, so `## Order` item 2 (callers of a changed
  exported symbol) and Graphify's callers both miss them. The line fills a real gap and does not repeat a rule.
- **The two examples are real readers.** Confirmed at 7f54a13: `scripts/check-line-budgets.ts:16` budgets
  `create-automata/template`; `packages/tools/tests/lib/tools.ts:18` exports `templateGame`, used by 8 tool test files
  and `tests/lib/built-game.ts`. Others exist (`tests/no-content.test.ts:14,45,48`, `tsconfig.json:21` exclude); "such
  as" keeps the line open to them, which is right for a lesson.
- **Rules length.** `bun test .claude/hooks/rules-length.test.ts` at 7f54a13: 10 pass, 0 fail. Criterion 2 holds.
  `pnpm lint` not rerun by this auditor (the builder's `Checked:` line names it; CI will run it).

## Findings

None Important.

- **N1 (nit): the second path does not exist as written.** The line says tools `tests/lib/tools.ts`; at the repo root
  `tests/lib/` holds only `bundle.ts` and `layers.ts` (`git ls-tree` at 7f54a13). The file is
  `packages/tools/tests/lib/tools.ts`. A reviewer reading the rule from `main` would look in the wrong folder.
  Expected: the full path, as the first example already gives one. Fix: write `packages/tools/tests/lib/tools.ts`
  (`templateGame`) and drop the bare word "tools"; recheck with the rules-length test. Cheap enough to take before the
  review.

## Verdict

7f54a13 PASS. The line is the one the owner approved, has its trigger, what to look for and its failure, belongs in
`## Lessons`, and keeps `REVIEW.md` in its budget. N1 is a nit.
