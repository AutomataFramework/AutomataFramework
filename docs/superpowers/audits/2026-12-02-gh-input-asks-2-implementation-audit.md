# gh body-file (--input) ask rules: implementation audit 2 (recheck of the fix)

- Current task: recheck of finding 1 from audit 1 (Framework #69, Examples #47, Editors #22, Site #150).
- Last commit: this file only, on `claude/project-thread-w689nx` (Framework), written 2026-12-02 01:17 UTC.
- Next step: none for the reviewer; the builder merges once CI is green.
- Open decisions: none.

Reviewer: Fable 5.2, medium, the same thread as audit 1. Only the fix diff was read. Harness only, no live probe.

## Verdict

| Pull request | Head | Verdict |
|---|---|---|
| Framework #69 | 8da7762 | PASS |
| Examples #47 | f96dba3 | PASS |
| Editors #22 | 8ad1faf | PASS |
| Site #150 | f1e1a47 | PASS |

Finding 1 is fixed. No new finding.

## What was checked

- **Fix diff, read in full on Framework (946681d to 8da7762).** Two asks added after the `--input` and `-X` pair,
  `Bash(gh api */git/refs*--input*)` and `Bash(gh api *--input*/git/refs*)`, in `.claude/settings.json` and in
  the list the test pins; two commands added to the "still ask" test (both orders). Framework also gains one row in
  `docs/superpowers/queue.md` (the branch rename gap, a doc line). Nothing removed.
- **Same files in all four.** Blob ids equal at the four heads: `settings.json` 24d4303, `permissions.test.ts`
  f1b92e8. Each fix is one commit by McThayDT on top of the head reviewed in audit 1, with a `Checked:` line.
- **Unit test.** `bun test ./.claude/hooks/permissions.test.ts` on 8da7762: 7 pass, 0 fail, 119 expects.
- **Real matcher, harness only** (`claude` 2.1.334, stub `gh`, the head's `permissions` block, 8 runs). Asked:
  `…/git/refs --input b.json`, flags first, `--input=b.json`, and `git/"refs"`. Ran with no prompt: pull request
  create and a comment with `--input`, the inline branch create (`git/refs -f ref=refs/heads/claude/x -f sha=abc`)
  and a read of `git/refs/heads/main`.
- **CI.** Still running when read: no failed check run at any of the four heads (Framework 11 passed and 6 running,
  Examples 8 and 1, Editors 4 and 1, Site 6 passed, 1 skipped and 1 running). The merge waits for green.

## Still open

Pre-existing 2 from audit 1 (the branch rename) is queued in Framework. The fresh-cloud-session read-back in the
body is still to do after the merge.
