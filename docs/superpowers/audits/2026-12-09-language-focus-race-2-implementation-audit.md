# Implementation audit 2: the language row's late focus (pull request #198, which replaces #197)

- Current task: recheck of the round 1 fix, at 2b88a14 (the same reviewer, Fable 5.2, medium).
- Last commit: this audit file only, on `claude/project-thread-u74kyh`.
- Next step: none for the reviewer; the builder posts the verdict line and queues the merge.
- Open decisions: none.

**2b88a14 PASS**

Only the fix was read: the diff `8d5caf4..2b88a14`, less audit 1's own file. #198 carries #197's work on a new branch,
because the audit commit cherry-picked onto #197 had the wrong committer and a branch is never force-pushed.
`git diff 2ad7b48 2b88a14` is empty, and all three commits of #198 have McThayDT as author and committer.

## I1 (Important, round 1): fixed

`packages/shell/tests/journeys/languages.spec.ts:136` now sends `keyup` ArrowDown right after the `keydown`, before the
two frames, with a line saying why. This is the bounded fix asked for, in that test only.

- On the new code, at the same tree (2ad7b48), Chromium, `--repeat-each=3` on `computer` and `small-phone`: 6 passed.
- On the old `languages.ts` (from `origin/main`, shell rebuilt), `computer`, `--repeat-each=3`: 3 failed, each
  `Expected: "English"`, `Received: "Español ✓"` at line 142. The test still fails by itself on the old code.
- The slow frame: round 1's probe sent this same `keydown` then `keyup` before one 850 ms frame and passed on the
  fixed code, where the `keydown` alone failed. With the key let go, `Shell.svelte`'s repeater holds nothing.

## Nits

- N1 fixed: the body's Reaches now has `openLanguages` made in `start.ts` (line 180) and `change` called from
  `make-host.ts` (line 99), reached from `List.svelte`.
- N2 fixed: `docs/superpowers/features.md` has a line for the new journey, naming its test.
- P1 (`navigate.ts:183`, the same late focus with no check) is named in the body for a queue row. Not in this pull
  request, as asked.

## CI at 2b88a14

Every job ended, all `success`: plan, rules, commit-authors (both), private-names (both), preview, test, build,
budgets, lint, typecheck, browser 1 to 10 of 10, browser-all, gate. None was red, so no log needed reading.
WebKit ran there (the tablet profile); this container has none.

## Edge cases

Unchanged from audit 1: the fix round touched one test line, the feature map and the body. The lines there stand, and
the same journeys ran green again in this head's CI.
