- Current task: plan audit of `docs/superpowers/specs/2026-12-01-hooks-fail-closed-design.md` (PR #29) at b2fbad8.
- Last commit: (first commit)
- Next step: post the verdict line on #29; recheck only the changed spec when the builder asks.
- Open decisions: none.

# Plan audit 1: rule hooks fail closed

Commit examined: b2fbad8 (PR #29). Base: `main` at 2a1944d. Auditor: fresh thread, Opus 5.5, medium (Settings: plan audit).
Read from `main`: `REVIEW.md`, `.claude/hooks/launch.mjs`, `.claude/hooks/rules.mjs`, `.claude/hooks/rules.json`,
`.claude/hooks/rules.test.ts`, `.claude/settings.json`, the `review` and `release` skills, and the two Graphify bot
findings on #27 (`launch.mjs:60` P1, `rules.mjs:337` P2).

**Verdict: b2fbad8 FAIL: 3 important.** U1 (the launcher) is sound and ready to build. U2 (`gh api`) needs the three
changes below before it is built.

## What was checked and holds

- The three hook files are byte-identical on `main` in all four repos (md5 `86a2dd44…`, `35010f5b…`, `7aa0d6cf…`
  measured in Framework, Examples, Editors and Site), as the spec says.
- Graphify (index at 2a1944d): `parseShell` has one caller, `bashChecks` (`rules.mjs:287`), so adding `dynamic` and
  `heredocDynamic` while keeping `words` reaches nothing else. `launch.mjs` has no test link in the graph; the launcher
  tests spawn it (`rules.test.ts:347-416`), which the graph does not see. Those are the tests AC1-AC5 extend.
- P1 is described correctly (`launch.mjs:57-65`: only status 2 sets the code). The 25 000 ms shared limit sits under
  the 30 s timeout the launcher is installed with (`launch.mjs:30`). `sh()` runs `git`/`gh` with stderr ignored
  (`rules.mjs:17`), so a stopped `rules.mjs` leaves no grandchild holding the launcher's pipes and `spawnSync`'s
  timeout returns on time. The `stop_hook_active` escape (AC4) avoids a stop loop.
- The fail-safe-default pattern (Saltzer and Schroeder) fits both holes.
- The boundaries are honest: `settings.json` running `rules.mjs` directly, and `eval`/`sh -c`/`xargs`, are listed for
  the owner, not quietly left.

## Findings

### 1. U2 does not close P2 in this repo's own setup

- UNIT: spec, U2 and AC6-AC12. TAG: **Important.**
- REQUIREMENT: the spec's Outcome ("two holes … are closed in all four repos") and the P2 finding's expected result:
  "The hook blocks the mutation or applies the same review and merge checks as `gh pr merge`."
- REASON: every new refusal goes through `refuse('bypassFlags', …)`, and `bypassFlags` is `observe` in the real
  `rules.json` (lines 18-20), which AC12 rightly keeps. In observe a refusal lets the call through
  (`rules.mjs:365`). So with the shipped config, `Q='mutation { mergePullRequest … }'; gh api graphql -f query="$Q"`
  still merges with no review check, and so does a literal one, and so does a REST merge
  (`gh api -X PUT repos/o/r/pulls/5/merge`, or the cloud route `…/pulls/5/ccr/auto_merge`). The ACs pass only
  because the tests' `config()` sets every check to enforce.
- EVIDENCE: `rules.json` `"bypassFlags": { "mode": "observe" }`; `rules.mjs:321-326` refuses only via `bypassFlags`;
  `gateChecks` is reached only from `gh pr ready|merge` and the MCP tools (`rules.mjs:307-320`, `335-342`).
- EXPECTED: a merge, auto-merge or mark-ready sent through `gh api` meets the same enforced checks as `gh pr merge`,
  whatever `bypassFlags` is set to, without blocking the gated REST route cloud sessions use.
- FIX (spec only): in U2, (a) a REST write to `pulls/<n>/merge`, `pulls/<n>/ccr/auto_merge` or
  `pulls/<n>/ccr/ready_for_review` runs `gateChecks(here, n, slug, merging, refuse)`, and for merges checks
  `merge_method` is `merge` under `mergeMethod`; (b) a GraphQL `mergePullRequest`, `enablePullRequestAutoMerge` or
  `markPullRequestReadyForReview` (which names a node id, not a number) and a query the hook cannot read are refused
  under an enforced check (`mergeMethod` or `prFlow`, or a new check that defaults to enforce), with a plain message
  saying to use `gh pr merge --merge` or the REST route; `bypassFlags` keeps only the other branch and pull request
  writes. Add ACs that run these cases with the repo's real `rules.json` modes, not only `config()`.

### 2. `--input -` and `@-` without a heredoc read nothing and pass

- UNIT: spec, U2 "Its query text is … `@-` from the heredoc … `-` for the heredoc". TAG: **Important.**
- REQUIREMENT: Outcome and AC7 ("what the hook cannot … read is refused").
- REASON: stdin can come from a pipe or a redirect, not only a heredoc. `parseShell` splits `|` into separate
  commands and drops redirect targets (`rules.mjs:58`, `56`), so the `gh` command's `heredoc` is `''`, the query
  text is empty and the call is let through.
- EVIDENCE: `cat q.json | gh api graphql --input -`, `gh api graphql --input - < q.json`,
  `printf '%s' "$Q" | gh api graphql -F query=@-` — the plan reads all three as an empty query.
- EXPECTED: refused as unreadable.
- FIX (spec only): U2 says `-`/`@-` is readable only when the same simple command has a heredoc that is not dynamic;
  otherwise refuse as unreadable. Add the three commands above to AC7's refused list.

### 3. An `--input` body is JSON, and JSON escapes hide the mutation name

- UNIT: spec, U2 "the `--input` body … refuse when the text names one of today's mutations". TAG: **Important.**
- REQUIREMENT: AC7 and the Outcome.
- REASON: `--input` sends a JSON request body; GitHub decodes it before reading `query`. A body of
  `{"query":"mutation { mergePullRequest(…) … }"}` has no `mergePullRequest` in its raw text, so the regex test
  lets it through.
- EVIDENCE: the plan tests the raw text; `m` is `m` once decoded.
- EXPECTED: refused.
- FIX (spec only): U2 parses the `--input` body with `JSON.parse` and tests its `query` string; a body that is not
  JSON, or has no string `query`, is unreadable and refused. Add the escaped body to AC7's refused list.

### 4. Launcher message on events that refuse nothing

- UNIT: spec, U1. TAG: Nit.
- REASON: on `SessionStart` and `PostToolUse`, exit 2 cannot stop a call (the tool already ran), yet the message says
  "this call is refused". EXPECTED: those events say the hooks could not run and to report it. FIX: word the message
  by `hook_event_name`; codes unchanged.

### 5. The launcher itself can still fail open

- UNIT: spec, U1. TAG: Nit.
- REASON: a throw in the launcher (for example a write error on `process.stdout`) exits 1, which Claude Code treats as
  a warning. EXPECTED: exit 2 (0 plus `systemMessage` on `Stop` with `stop_hook_active`). FIX: wrap the run after
  `--install-settings` in one `try/catch` with that result.

### 6. `-f query=@file` is not a file

- UNIT: spec, U2. TAG: Nit.
- REASON: `-f`/`--raw-field` sends `@file` as text; only `-F`/`--field` reads the file. EXPECTED: read `@` values from
  `-F`/`--field` only. FIX: one line in U2.

### 7. A file written earlier in the same command

- UNIT: spec, Boundaries. TAG: Nit.
- REASON: `printf 'mutation …' > q.graphql; gh api graphql -F query=@q.graphql` is judged on the file as it was before
  the command ran. EXPECTED: listed under "Not a full shell" with `eval` and the rest. FIX: one line in Boundaries.

### 8. Mutations and endpoints the hook never knew

- UNIT: `rules.mjs:323`, `325`. TAG: Pre-existing.
- REASON: `createCommitOnBranch` (commits straight to `main` with any author, past `defaultBranchPush` and
  `identity`), `mergeBranch`, `updatePullRequestBranch` and REST `PUT repos/<o>/<r>/contents/<path>` are not in the
  lists. EXPECTED: queued as its own item. FIX: not in this plan.

### 9. Who wrote the plan

- UNIT: spec header. TAG: Nit.
- REASON: Settings name Fable 5.2 for plans; this one was written on Opus 5.5 in the builder thread. The spec says so,
  and this audit is the fresh check the loop asks for. Noted, not blocking.

## Recheck

The builder changes the spec for findings 1-3 (and, if it likes, 4-7), then asks this thread to recheck. The recheck
reads only the spec diff and posts a new verdict line on #29.
