e5faef7 FAIL: 3 important

Task: plan audit 1 of `docs/superpowers/specs/2026-12-01-grouped-short-flags-design.md` (Framework PR #54).
Last commit: e5faef7 (spec head audited); base `main` b195ae7.
Next step: builder fixes F1-F3 in the spec; this auditor rechecks only that diff.
Open decisions: none.

# Plan audit 1: hooks read gh's and git's flags as gh and git do

Auditor: Opus 5.5, medium, fresh thread. Read: `CLAUDE.md`, `review` skill, the spec at `e5faef7` (and the diff from
`7f8008a`), `.claude/hooks/rules.mjs` and `rules.test.ts` at `main` `b195ae7`. Graphify (Framework, index `1899fb5`):
`commitChecks` and `apiChecks` each have one caller, `bashChecks`, as `## Reaches` says.

## What holds

- The bug is real and the spec's measures reproduce. gh 2.89.0 with `GH_DEBUG=api` against `nonexistent.invalid`
  (nothing reached GitHub): pflag reads groups, attached values and `-X=` as the spec's tables say.
- The flag tables match `gh api`, `gh pr merge` and `gh pr ready --help` for 2.89.0.
- The Adapter shape (normalize words once, run the existing checks unchanged) is the right pattern and keeps every
  existing check in one place.
- The git short-flag `-n` rule (stop at the first value letter `m F c C t`, optional `S u`) matches git's parse-options.
- The git prefix Adapter is sound in the direction that matters: if a prefix matches a guarded name and any other git
  option, git refuses it as ambiguous, so rewriting to the guarded name never lets through what git would run.
- Copies: `rules.mjs` `5ad6057c…` and `rules.test.ts` `db909996…` are byte-identical in all four local checkouts,
  as the spec's base line says. Plan units 3, 6a and 6b carry the copy and upstream steps with sha256 checks.

## Findings

### F1. Important: a flag before the `gh pr` subcommand skips the gate entirely

- UNIT: spec, "Where it runs", `gh pr merge`/`gh pr ready` bullet ("The subcommand is the first word that is not a
  flag and does not follow a bare `-R`/`--repo`, as today").
- REQUIREMENT: the spec's Outcome (a merge hidden in flag words is judged like the plain one); fail closed (#32).
- REASON: today the code takes `args[0]` after `withoutRepo` as the subcommand, flag or not. cobra lets flags come
  before the subcommand and hands them to the subcommand's own flag set, so `gh pr -dm merge 5` is a merge.
- EVIDENCE: the real hook at `b195ae7`, in the kit's own test harness with no PASS on 5 (control `gh pr merge 5 -dm`
  refused): `gh pr -dm merge 5`, `gh pr --squash=true merge 5`, `gh pr -s=true merge 5` and `gh pr -h=false ready 5`
  are all let through (exit 0). gh 2.89.0 runs `gh pr -dm merge 7 -R nonexistent.invalid/o/r` and
  `gh pr --squash=true merge 7 -R nonexistent.invalid/o/r` as merges (both went on to the PR's GraphQL fetch).
  The spec's "as today" keeps this, and its expansion runs only once the subcommand is known.
- EXPECTED: any `gh pr` call whose words name `merge` or `ready` behind a flag word other than `-R <v>`, `-R<v>`,
  `--repo <v>`, `--repo=<v>` is refused as unreadable (`prFlow`); or the subcommand is found as cobra finds it and
  the words before it are expanded with that subcommand's table. Refusing is simpler and loses nothing real.
- FIX: spec only: state the rule in "Where it runs" and add to AC4: refused with no PASS on 5: `gh pr -dm merge 5`,
  `gh pr --squash=true merge 5`, `gh pr -s=true merge 5`, `gh pr -h=false ready 5`; refused naming `o/missing`:
  `gh pr -dRo/missing merge 7`; let through (existing test kept): `gh pr -R o/r merge 5 --merge` with the PASS.

### F2. Important: a long bool given `=false` turns the gate off

- UNIT: spec, "Where it runs", `gh pr merge`'s method bullet (covers only `--merge=`, `--squash=`, `--rebase=`).
- REQUIREMENT: Outcome; the gate (`gateChecks`) on every merge and mark-ready.
- REASON: `bashChecks` skips all merge checks when `has(args, '--disable-auto')` and the ready gate when
  `has(args, '--undo')`; `has` counts `--disable-auto=false` and `--undo=false`, which pflag reads as false.
- EVIDENCE: the real hook at `b195ae7`, no PASS on 5: `gh pr merge 5 --squash --disable-auto=false` and
  `gh pr ready 5 --undo=false` are let through (exit 0); `gh pr ready 5` is refused.
- EXPECTED: every long bool of `gh pr merge` and `gh pr ready` given `=value` (`--disable-auto=`, `--undo=`,
  `--auto=`, `--delete-branch=`, `--admin=` as well as the three method flags) is refused, so `has` only ever meets
  the plain word.
- FIX: spec only: widen the bullet to all long bools of the two tables (add the long names to the tables) and add to
  AC4, refused with no PASS on 5: `gh pr merge 5 --squash --disable-auto=false`, `gh pr ready 5 --undo=false`.

### F3. Important: the expander must not expand the word a value flag takes

- UNIT: spec, "The parser" (`expandShort`).
- REQUIREMENT: Outcome ("judged like the same flag written apart"); AC1's intent.
- REASON: the parser splits "each single-dash word of two or more letters"; only the value of a value letter that
  ends a group is said to be copied as it is. The word after a lone `-X`/`-q`/`-t`/`-H` or after a long value flag
  with no `=` (`--jq`, `--method`, `--template`, `--header`, `--input`, `--cache`, `--hostname`; for `gh pr merge`
  `--subject`, `--body`, `--body-file`, `--author-email`, `--match-head-commit`, `--repo`) is that flag's value to
  pflag, even when it starts with `-`. Expanded, it becomes flags the hooks then read.
- EVIDENCE: gh 2.89.0, `GH_DEBUG=api`, `gh api --hostname nonexistent.invalid zen -X PUT -f merge_method=squash
  --jq -iXGET` sent `PUT /api/v3/zen` with `{"merge_method":"squash"}`. Under the spec as written, the hooks would see
  `--jq -i -X GET`: `--jq` takes `-i`, the last method is GET, `writes` is false, no gate, and an unreviewed squash
  merge passes on `repos/o/r/pulls/5/merge`. The same walk on `gh pr merge 7 --merge -t -dRo/sib` would hand this
  repo's merge to a sibling's PASS.
- EXPECTED: the expander walks left to right and, after a value letter alone or a long value flag without `=`,
  copies the next word untouched (the long value names join the per-command table).
- FIX: spec only: say so in "The parser", add the long value names to the tables, and add to AC1, refused:
  `gh api repos/o/r/pulls/5/merge -X PUT -f merge_method=squash --jq -iXGET` (pass) and
  `gh api repos/o/r/pulls/5/merge -XPUT -f merge_method=squash -q -iXGET` (pass); let through:
  `gh api repos/o/r/pulls/5 -X GET -q -iXPUT` (none).

### F4. Nit: the git long-prefix Adapter can rewrite a message word

`expandLong` touches every `--[a-z][a-z-]*(=…)?` word, so `git commit -m --auth=x` reads as an author. It only ever
refuses more (fail closed), but skipping the value word of `-m`/`-F`/`--message`/`--file`/`-C`/`-c`/`-t`, as F3
asks for gh, keeps the two Adapters the same shape. Also, "matching more than one guarded name only happens where
git finds the prefix ambiguous" is true; say "a match the table cannot settle is one git refuses too" so a later
table edit keeps the reason.

## Recheck

The same auditor rechecks only the spec diff after e5faef7: F1-F3 each carry the rule and the AC lines above.
