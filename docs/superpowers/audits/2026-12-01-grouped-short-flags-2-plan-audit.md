068e696 PASS

Task: plan audit 2 (recheck) of `docs/superpowers/specs/2026-12-01-grouped-short-flags-design.md` (Framework PR #54).
Last commit: 068e696 (spec head rechecked); round 1 was e5faef7 FAIL: 3 important.
Next step: none for the auditor; the builder starts unit 1 (tests first).
Open decisions: none.

# Plan audit 2: recheck of round 1's findings

Auditor: the round 1 auditor (Opus 5.5, medium). Read only `git diff e5faef7 068e696`: the spec and the round 1
audit file, nothing else changed.

- **F1 (flag before the `gh pr` subcommand): fixed.** "Where it runs" now refuses as unreadable any `gh pr` call
  naming `merge` or `ready` with a flag word other than the four `-R`/`--repo` forms before the subcommand. That also
  covers `gh pr -t x merge 5`, where the subcommand found is `x` and cobra would run the merge. AC4a carries the
  four round 1 cases plus `gh pr -dRo/missing merge 7 --merge`, and keeps `gh pr -R o/r merge 5 --merge` and
  `gh pr --repo=o/r ready 5` let through.
- **F2 (long bool given `=value`): fixed.** `longBools` for all three commands make any `--x=v` on them `null`
  (refused), which covers `--disable-auto=`, `--undo=`, `--auto=`, `--delete-branch=` and `--admin=`. AC4a has
  `--disable-auto=false` and `--undo=false`.
- **F3 (value word expanded): fixed.** The parser walks left to right and copies the word after a lone value letter
  or a `longTakes` name untouched. The tables list every long value flag of `gh api` and `gh pr merge` for 2.89.0.
  AC1 has the `--jq -iXGET` and `-q -iXGET` refusals and the `-q -iXPUT` let-through.
- **F4 (Nit, git prefix rewrite of a message): fixed.** `expandLong` skips value words using per-command `takes`
  tables, and the "ambiguous" reason is restated so a table edit keeps it. AC4c adds `git commit -m "--auth=x…"`.

Nit (not blocking; fix when the file is next touched): the `git commit` `takes` list leaves out
`--pathspec-from-file`. Missing a value name there can only refuse more, never less.

Verdict: 068e696 PASS.
