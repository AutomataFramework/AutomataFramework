# Audit 4 of #113: third recheck, 26ec381..65c81f3

- Current task: recheck of pull request #113, the fix diff only, at 65c81f3.
- Last commit: 65c81f3 (the head examined; this file is the only thing added on top). Written 2026-12-02 16:26 UTC.
- Next step: none for this reviewer until the branch is brought onto the shell split; that needs one more recheck.
- Open decisions: none.

**65c81f3 PASS**

Reviewer: Fable 5.2, medium, the same as audits 1 to 3. Read: the two commits since 26ec381 (9d4ebab, the fix, and
65c81f3, the merge of audit 3), the diff `26ec381..65c81f3` less the audit file (`page.spec.ts`, +2 −1), and the
body's "Checked" and "Changed tests".

## Audit 3's finding

| # | Finding | Result | Evidence |
| --- | --- | --- | --- |
| 1 | The Changes journey read the row's place before the tab drew it, and failed 2 runs in 9 (Important) | FIXED | the journey now waits for `at('row 0') !== undefined`; here, 30 runs in a row on `computer`: 30 pass |

The body's "Changed tests" now names the journey's changes at f99560b and 9d4ebab, with why.

## What ran, at 65c81f3

| Check | Result |
| --- | --- |
| `pnpm lint` | pass (395 files formatted) |
| `pnpm typecheck` | pass (291 files, svelte-check 18 files, 0 errors) |
| The Changes journey, `--repeat-each 30`, `computer` | 30 pass |
| Journeys on `computer`: `page.spec` criterion 11, the Changes journey, `?touch`; `things.spec` C6 and C16 | 4 pass |

Not run again: `pnpm test`. It passed but for the shell budget at 26ec381 (564 pass, 1 fail), and the only file
changed since is a browser journey, which `bun test` does not run. CI for 65c81f3 had not reported when this was
written.

## Still open, none blocking

- Nit 6 of audit 1: the worst frame counts time away from the page and never starts again.
- Nit 7 of audit 1: no test puts the mouse on the stick with `?touch`.
- The shell line budget (5336 of 5300 at 56f1060) keeps `budgets`, `test` and `gate` red in CI until the branch is
  on the shell split. That move is not a clean merge of `main`, so this PASS does not carry over it: the builder
  asks for one more recheck of that diff.
- The preview had not been rebuilt for the commits after f1c85bc when last looked at (audit 2), so the fold and the
  click in play were tried on the local test game. Worth one look on the preview once CI has built it.

## Findings

None.
