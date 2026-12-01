- Current task: implementation review of the hooks fail-closed build (Examples #24 e3a4e4b, Editors #9 7ba3e33, Site #140 5bd28dd).
- Last commit: (none; written to the project files at 2026-12-01 17:07 UTC for the builder to commit)
- Next step: recheck only the fix diff when the builder asks; recheck the AutomataFramework build is byte-identical when it opens.
- Open decisions: none.

# Implementation audit 1: rule hooks fail closed

**Verdict: e3a4e4b / 7ba3e33 / 5bd28dd FAIL: 5 important.**

Reviewer: fresh thread, Fable 5.2, medium. One review covers Examples #24 at e3a4e4b, Editors #9 at 7ba3e33 and Site #140 at 5bd28dd: the three files are byte-identical in all three (sha256 `launch.mjs` ef1c2755…, `rules.mjs` 8be52fc8…, `rules.test.ts` 7cd305a9…, measured on each head). Read from `main`: `REVIEW.md`, the `review` skill. Judged against the spec on AutomataFramework #29 (`docs/superpowers/specs/2026-12-01-hooks-fail-closed-design.md`, plan audits 1-3).

## What was checked and holds

- **Launcher, AC1-AC5.** Read line by line and run: exit 2 on exit 1, a throw, SIGKILL and the time limit; the message names the repo, says "refused" only on `PreToolUse`; a held `Stop` warns with exit 0; a throw in the launcher ends in 2. No finding blocks the launcher.
- **Tests.** `bun test ./.claude/hooks/` at e3a4e4b: 56 pass, 0 fail (34 s). The test file only gains lines (+79, -0), so no earlier check was edited. Each AC6-AC11 and AC13 case in the spec has its test, and each passes.
- **AC12.** Each pull request touches only the three files; `rules.json` is untouched; CI is green on all three heads.
- **Reaches (Graphify, Examples index at 8157702, the base).** `parseShell` has one caller, `bashChecks` (`rules.mjs:287`); `bashChecks` has one, `judge`. `launch.mjs` has no linked test in the graph (the tests spawn it). `apiChecks` is new and private. The body's `## Reaches` matches.

## Findings

Every probe below was run against the hook at e3a4e4b in a throwaway repo with this repo's real `rules.json` modes (the AC13 setup). "Allowed" means the hook exits 0. Controls: `gh api -X PUT repos/o/r/pulls/5/merge -f merge_method=squash` is refused, and `-f merge_method=merge` with no PASS is refused.

### 1. The endpoint is matched as typed, so a harmless suffix or prefix skips the gate

- UNIT: `rules.mjs` `apiChecks`, `GATED_REST` (338) and the GraphQL test (364). TAG: **Important.**
- REQUIREMENT: the spec's P2 line, "A merge, auto-merge or mark-ready sent through `gh api` meets the same enforced checks as `gh pr`, whatever `bypassFlags` is set to", and AC13.
- REASON: `GATED_REST` ends in `$` and starts at `repos/`, and GraphQL is only `graphql` or `…/graphql`. Anything else falls to `bypassFlags` (observe) or to nothing.
- EVIDENCE: all allowed, with no PASS on the head: `gh api -X PUT 'repos/o/r/pulls/5/merge?x=1' -f merge_method=squash`; `gh api -X PUT https://api.github.com/repos/o/r/pulls/5/merge -f merge_method=squash`; `gh api -X PUT repos/o/r//pulls/5/merge -f merge_method=squash`; `…/ccr/auto_merge?x`; `-X POST 'repos/o/r/pulls/5/ccr/ready_for_review?x'`. Also allowed: `gh api 'graphql?x=1' -f query='mutation { mergePullRequest(…) }'`, `gh api graphql/ …` and `https://api.github.com/graphql?x`. Harmless reads show GitHub serves these shapes as the same route: `repos/…/pulls/29?x=1`, the full URL, `…//pulls/29` and `…/pulls/29/%66iles` all answer as the plain path does. For `graphql?x=1` only the session proxy was tested (it routes it as GraphQL); GitHub itself was not, since that needs a write.
- EXPECTED: refused or gated exactly as the plain path is.
- FIX: normalise the endpoint before judging it (drop the scheme and host, the `?…` and `#…`, repeated and trailing slashes, a leading `repos/` or `/`; decode `%xx`), then match. A write whose path holds `pulls/<n>/` plus `merge`, `auto_merge` or `ready_for_review` and still does not match exactly refuses under `prFlow`. Files: `rules.mjs`, `rules.test.ts`.

### 2. A shell variable beside a readable REST endpoint hides the write

- UNIT: `apiChecks` 350-352, 361, 375. TAG: **Important.**
- REQUIREMENT: the same P2 line; it is the hole of audit 2, finding 10, one word to the right.
- REASON: a dynamic stray word sets `stray`, which only the GraphQL branch reads. On REST, `writes` is false (no method or field was seen), so the function returns.
- EVIDENCE: allowed with no PASS: `gh api repos/o/r/pulls/5/merge $ARGS` (with `ARGS='-X PUT -f merge_method=squash'`), `gh api repos/o/r/pulls/5/merge $(cat args.txt)`, `gh api $URL` unquoted (it can hold the method too) and `gh api "$E" $ARGS`.
- EXPECTED: refused under `prFlow`, like `gh api graphql $ARGS` already is.
- FIX: on any endpoint, a dynamic stray word counts as a write the hooks cannot read. An endpoint that is dynamic and unquoted counts the same (`parseShell` would mark a `$` or backtick outside double quotes); the quoted read `gh api "$URL"` of AC10 stays let through. Files: `rules.mjs`, `rules.test.ts`.

### 3. From outside the repo folder, no `gh api` check runs at all

- UNIT: `bashChecks` 312 (`if (!repo && git(cwd, …) !== ctx.root) continue;`). TAG: **Important.** The line is older than this change, but it voids the new criterion.
- REQUIREMENT: the same P2 line, and the reason the launcher exists (sessions that start one folder above the repos, which is where every cloud session works).
- REASON: `gh api` names its repository in the endpoint and never takes `-R`, so with a cwd outside the repo the command is skipped before `apiChecks`.
- EVIDENCE: allowed with no PASS: `cd / && gh api -X PUT repos/o/r/pulls/5/merge -f merge_method=squash`; `cd / && gh api graphql -f query='mutation { mergePullRequest(…) }'`; `cd "$TMPDIR" && gh api -X PUT …`. The control `cd / && gh pr merge 5 --squash -R o/r` is refused. A session in the folder above the repos needs no `cd` at all.
- EXPECTED: the same answer whatever the cwd.
- FIX: do not skip `gh api` on the cwd. A gated REST path with a literal `owner/repo` is judged by the repo whose origin matches it (as `mcpChecks` does at 395), and `{owner}/{repo}` only inside the repo. A gated or unreadable GraphQL query and an unreadable write refuse from any cwd. Files: `rules.mjs`, `rules.test.ts`.

### 4. `--input` on a REST merge carries the real merge method

- UNIT: `apiChecks` 385-388. TAG: **Important.**
- REQUIREMENT: AC13 ("`-f merge_method=squash` (or none, or a variable) is refused") and the standing rule "Merge with a merge commit, never a squash".
- REASON: `gh api --help`: with `--input`, "any parameters specified via field flags are added to the query string". The body then sets the method, and the hook reads only the field.
- EVIDENCE: allowed with a PASS: `gh api -X PUT repos/o/r/pulls/5/merge -f merge_method=merge --input squash.json`, where `squash.json` is `{"merge_method":"squash"}`.
- EXPECTED: refused under `mergeMethod`.
- FIX: on the two merge paths, `--input` is refused under `mergeMethod` ("give -f merge_method=merge, no --input"). Files: `rules.mjs`, `rules.test.ts`.

### 5. A heredoc the hook reads is not always the stdin `gh` gets

- UNIT: `parseShell` 57-61 and `read` in `apiChecks` 363. TAG: **Important.**
- REQUIREMENT: AC7 (stdin from a redirect is refused) and audit 1, finding 2.
- REASON: the shell applies redirections left to right, so a `< file` after a heredoc wins, and a heredoc on another descriptor (`3<<`) is not stdin. The parser attaches the heredoc either way and drops the redirect.
- EVIDENCE: allowed: `gh api graphql --input - <<'EOF' < merge.json` with a read query in the heredoc and `mergePullRequest` in `merge.json`; the same with `3<<'EOF'`. `bash -c "cat <<'EOF' < f.txt …"` prints the file, not the heredoc.
- EXPECTED: refused as unreadable.
- FIX: `parseShell` marks a command whose stdin is also redirected (`<`, `<<<`) or whose heredoc has a descriptor in front; `-` and `@-` are then unreadable. Files: `rules.mjs`, `rules.test.ts`.

### Nits (do not block)

- **Brace expansion.** `gh api graphql -f{query,x}='mutation { mergePullRequest(…) }'` is allowed: bash sends `-fquery=…` and `-fx=…`, the hook sees one key, `{query,x}`. Not tried against GitHub. Cheap to close with fix 2: a GraphQL field key that is not a plain name is unreadable.
- **Duplicate JSON keys.** An `--input` body with two `query` keys is judged on the last one; the server's parser may differ.
- **Turning auto-merge off.** `gh api -X DELETE repos/o/r/pulls/5/ccr/auto_merge` is refused for want of `merge_method`, while `gh pr merge --disable-auto` is exempt. It fails closed.
- **Launcher.** The time limit stops the hook with SIGTERM; a hook that ignored it would run into the 30 s outer limit, which lets the call through. `killSignal: 'SIGKILL'` closes that. And when the cwd cannot be listed, the launcher finds no repos and exits 0.

### For the coordinator

Three rounds of plan audit and this review each found the same shape: one more spelling the list did not know. Fixes 1 and 2 turn the rule round for writes (only a call the hooks can read plainly goes on), which is what should stop the series. If the recheck still finds a spelling, reassess the approach, not the list.

## Recheck

The builder thread "Make kit hooks fail closed" fixes findings 1-5 in the same three files in all repos, then asks this thread; the recheck reads only the fix diff and posts a new verdict line on each pull request, and on the AutomataFramework build once it opens.
