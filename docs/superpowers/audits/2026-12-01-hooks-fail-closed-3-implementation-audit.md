- Current task: recheck of the fix diff for implementation audit 2 (Examples #24 4e98e50, Editors #9 73b1954, Site #140 410ea08).
- Last commit: (none; written to the project files at 2026-12-01 17:19 UTC for the builder to commit)
- Next step: when the AutomataFramework build opens, check it is byte-identical and post its verdict line.
- Open decisions: none.

# Implementation audit 3: rule hooks fail closed (recheck)

**Verdict: 4e98e50 / 73b1954 / 410ea08 PASS.**

Recheck by the same reviewer (Fable 5.2, medium). Read only the fix diff: 534a44d..4e98e50 (Examples #24), aa0e48f..73b1954 (Editors #9), 14c6dce..410ea08 (Site #140). The three files are byte-identical on the three heads (sha256 `launch.mjs` 8e3f20ea…, `rules.mjs` 06369739…, `rules.test.ts` c76387d0…). `bun test ./.claude/hooks/` at 4e98e50: 57 pass, 0 fail. The test file only gains lines (+9, -0). CI is green on all three heads.

## Finding 6

**Fixed.** On a gated route `{owner}`, `{repo}`, `:owner` and `:repo` are filled from a `GH_REPO=` on the command, else from the origin of the command's folder; a placeholder that cannot be filled is refused; the filled name is compared exactly with this repo's origin. Rerun on the real `rules.json` modes:

- Refused: `gh api -X PUT repos/:owner/:repo/pulls/5/merge -f merge_method=squash` and `…/ccr/ready_for_review` with no PASS; `cd / && gh api -X PUT repos/{owner}/{repo}/pulls/5/merge …`; `GH_REPO=github.com/o/r … -f merge_method=squash`; `GH_REPO="$X" …`; `repos/O/R/pulls/5/merge` with squash; `'repos/o/r/pulls/5/merge?merge_method=squash' -f merge_method=merge` (the nit).
- Let through, as it should be: `repos/:owner/:repo/pulls/5/merge -f merge_method=merge` and the `{owner}/{repo}` form, each with a PASS on the head.
- Every probe of audits 1 and 2 still gives the fixed answer. The substring nit is closed by the exact compare.

With that, AC1-AC13 and the five findings of audit 1 hold at these heads.

## Pre-existing (queue; does not block)

- **A command run inside one repo that names a sibling repo is judged by nobody.** Inside repo A, `gh api -X PUT repos/o/other/pulls/5/merge -f merge_method=squash` is let through, because A's hook leaves it to the other repo's hooks and those do not run from inside A. The hooks have always worked this way for `git -C ../other …` (`rules.mjs`, the `continue` after `rev-parse --show-toplevel`) and for the GitHub tools (`mcpChecks`); audit 1's fix 3 asked for the same rule here, so this is the reviewer's own wording, not a builder miss. `gh pr merge 5 --squash -R o/other` is the one form that is gated across repos. From the folder above the repos, where cloud sessions work, the right repo's hook does run. Fix for its own item: the launcher (or the hook) runs the hooks of the repo a command names.
- **`env VAR=x gh …` and `env VAR=x git …` are not read.** After `env` the parser does not strip the assignment, so `env X=1 gh api -X PUT repos/o/r/pulls/5/merge -f merge_method=squash` is let through, and so is `env X=1 gh pr merge 5 --squash`. On `main` today for `gh pr` and `git`; belongs with the "not a full shell" list in the spec (`eval`, `sh -c`, a full path to `gh`).

## Still to do in this thread

When the AutomataFramework build opens, check its three files are byte-identical to these and post its verdict line.
