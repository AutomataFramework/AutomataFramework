- Current task: plan recheck of the spec diff ae5fd52..20df351 on PR #29 (audit 1 findings 1-3).
- Last commit: (first commit)
- Next step: post the verdict line on #29; recheck the next spec diff when the builder asks.
- Open decisions: none.

# Plan audit 2: rule hooks fail closed (recheck)

Commit examined: 20df351 (PR #29). Read only the diff ae5fd52..20df351 of
`docs/superpowers/specs/2026-12-01-hooks-fail-closed-design.md`, against `main` at 2a1944d. Auditor: the same thread
as audit 1, Opus 5.5, medium.

**Verdict: 20df351 FAIL: 1 important.**

## Audit 1 findings

- 1 (merges rest on `bypassFlags`): fixed for literal endpoints and for GraphQL. GraphQL merge, auto-merge and ready
  mutations and unreadable queries refuse under `prFlow`; REST `pulls/<n>/merge`, `ccr/auto_merge` and
  `ccr/ready_for_review` run `gateChecks`, with `merge_method` under `mergeMethod`; AC13 runs them on the real modes.
  One gap is left, below.
- 2 (stdin from a pipe or a redirect): fixed. `-`/`@-` needs a non-dynamic heredoc on the same command; AC7 lists the
  three cases.
- 3 (JSON escapes in `--input`): fixed. The body is parsed and its `query` tested; a body that is not JSON with a
  string `query` is unreadable; AC7 lists the escaped case.
- Nits 4-7: taken (AC1, AC5, U1 `try/catch`, `-F` only for `@file`, Boundaries). Finding 8 is listed for its own
  queue item. Nit 9 needs no change.

## New finding

### 10. A REST merge through a variable endpoint still skips the review

- UNIT: spec, U2 "Which check refuses", last bullet, and AC10/AC13. TAG: **Important.**
- REQUIREMENT: audit 1 finding 1's expected result, now in the spec's own words: "A merge, auto-merge or mark-ready
  sent through `gh api` meets the same enforced checks as `gh pr`, whatever `bypassFlags` is set to."
- REASON: "A write whose endpoint is dynamic: `bypassFlags`". `bypassFlags` is observe, so with the real modes
  `U=repos/o/r/pulls/5/merge; gh api -X PUT "$U" -f merge_method=merge` (or `…/pulls/$N/merge`, or the
  `ccr/auto_merge` path through a variable) goes through with no `gateChecks`. It is the same shape as P2 itself, a
  shell variable hiding what the call does, moved from GraphQL to REST. AC10 refuses it only under `config()`, and
  AC13 has no dynamic-endpoint case.
- EVIDENCE: spec at 20df351, the last sub-bullet of "Which check refuses"; `rules.json:18-20` (`bypassFlags` observe).
- EXPECTED: a write whose endpoint the hooks cannot read is refused under an enforced check, since it may be a merge.
- FIX (spec only): the dynamic-endpoint write refuses under `prFlow`, the same as an unreadable GraphQL query
  ("write the endpoint out so the hooks can check it"); add `U=…/pulls/5/merge; gh api -X PUT "$U" -f
  merge_method=merge` to AC13's refused list. A read through a variable (`gh api "$URL"`) stays let through.
