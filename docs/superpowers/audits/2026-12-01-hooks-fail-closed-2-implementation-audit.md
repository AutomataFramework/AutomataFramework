- Current task: recheck of the fix diff for implementation audit 1 (Examples #24 534a44d, Editors #9 aa0e48f, Site #140 14c6dce).
- Last commit: (none; written to the project files at 2026-12-01 17:14 UTC for the builder to commit)
- Next step: recheck only the next fix diff when the builder asks; recheck the AutomataFramework build is byte-identical when it opens.
- Open decisions: none.

# Implementation audit 2: rule hooks fail closed (recheck)

**Verdict: 534a44d / aa0e48f / 14c6dce FAIL: 1 important.**

Recheck by the same reviewer (Fable 5.2, medium). Read only the fix diff: e3a4e4b..534a44d (Examples #24), 7ba3e33..aa0e48f (Editors #9), 5bd28dd..14c6dce (Site #140). The three files are byte-identical on the three new heads (sha256 `launch.mjs` 8e3f20ea…, `rules.mjs` 6bf730ac…, `rules.test.ts` 84d6cdad…). `bun test ./.claude/hooks/` at 534a44d: 57 pass, 0 fail. The test file only gains lines (+42, -0).

## Audit 1 findings

Each was rerun with the same probes as audit 1, on the real `rules.json` modes.

- 1 (endpoint matched as typed): **fixed.** A query string, a full URL (any case of host), doubled slashes, `%xx` and a `..` part are refused or gated on the REST routes, and `graphql?x=1`, `graphql/` and the full URL are read as GraphQL.
- 2 (a variable beside a readable endpoint): **fixed.** `gh api repos/o/r/pulls/5/merge $ARGS`, `$(…)`, unquoted `gh api $URL` and `gh api "$E" $ARGS` are refused. The quoted read `gh api "$URL"` still goes through.
- 3 (outside the repo folder): **fixed for a written-out `owner/repo`.** `cd / && gh api -X PUT repos/o/r/pulls/5/merge …` is gated (refused with no PASS or with squash, let through with a PASS and `merge`); GraphQL merges refuse from any folder. One gap is left, finding 6.
- 4 (`--input` on a merge route): **fixed.**
- 5 (a heredoc that is not stdin): **fixed.** A later `< file`, a here-string and `3<<` all leave `-` unreadable.
- Nits taken: brace lists, `DELETE …/ccr/auto_merge`, `killSignal: 'SIGKILL'`. Not taken, and fine: duplicate JSON keys, the unlistable cwd.

## New finding

### 6. A placeholder for the owner and repo is not resolved, so the gate is skipped or reads the wrong repository

- UNIT: `rules.mjs` `apiChecks`, the three lines after `GATED_REST.exec(path)` (the `slug` and the origin test). TAG: **Important.**
- REQUIREMENT: the spec's P2 line ("a merge, auto-merge or mark-ready sent through `gh api` meets the same enforced checks as `gh pr`") and audit 1, finding 3.
- REASON: only `{owner}`/`{repo}` counts as a placeholder, and only the hook's own folder counts as "inside". But `gh` also fills `:owner` and `:repo` (the read `gh api repos/:owner/:repo/pulls/29` answers #29 today), fills either form from any clone or worktree of the repo, and takes them from `GH_REPO` when it is set. The origin test then finds no match and returns before `gateChecks`. The first case was refused at e3a4e4b (the pull request could not be read), so the fix opened it.
- EVIDENCE (all allowed at 534a44d, no PASS on the head unless said):
  - `gh api -X PUT repos/:owner/:repo/pulls/5/merge -f merge_method=squash`, and `gh api -X POST repos/:owner/:repo/pulls/5/ccr/ready_for_review`, from inside the repo.
  - `cd / && gh api -X PUT repos/{owner}/{repo}/pulls/5/merge -f merge_method=squash`: any folder that is not this checkout, which includes a second clone or a git worktree of the same repo, where `gh` resolves the same `owner/repo`.
  - With a PASS on this repo's #5: `gh api -X PUT repos/{owner}/other/pulls/5/merge -f merge_method=merge` and `GH_REPO=o/other gh api -X PUT repos/{owner}/{repo}/pulls/5/merge -f merge_method=merge`. The gate reads this repo's #5; the merge lands on another repository's #5.
- EXPECTED: the gate judges the repository `gh` will really call, or refuses.
- FIX: before the origin test, fill `{owner}`, `{repo}`, `:owner` and `:repo` the way `gh` does: from a `GH_REPO=` written on the command, else from the origin of the command's cwd (`slugOf(cwd)`). A placeholder that cannot be filled, on a gated route, refuses under `prFlow` ("write owner/repo out"). Then compare the filled `owner/repo` with this repo's origin slug exactly (`slugOf(ctx.root)`, lower-cased), not with `includes`. Files: `rules.mjs`, `rules.test.ts`.

### Nits (do not block)

- **Substring match on the origin.** `includes(slug)` makes `repos/o/r/…` match a repo whose origin is `o/r-site`. Here that is real: `automataframework/automataframework` is inside the origin of all four repos, so from the folder above, Examples, Editors and Site would each judge an AutomataFramework merge, and refuse it when its PASS is carried by a notes-only commit they cannot fetch. The exact compare in fix 6 closes it.
- **Query string on a gated route.** `gh api -X PUT 'repos/o/r/pulls/5/merge?merge_method=squash' -f merge_method=merge` is let through with a PASS. Whether GitHub prefers the body is not tested (it needs a write). Refusing any `?` on the two merge routes costs nothing.
- **For sessions to know:** every `gh api` call with a variable outside double quotes is now refused, reads too (`gh api repos/o/r/pulls/$N`). The message says to quote it. That is the rule working, and worth one line in `this-repo` or `release` when those are next touched.

## Recheck

The builder fixes finding 6 in the same three files in all repos and asks this thread. This was round 2 on the `gh api` half; the launcher half has passed since round 1.
