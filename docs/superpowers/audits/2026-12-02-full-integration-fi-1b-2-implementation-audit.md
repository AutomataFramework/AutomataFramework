# FI-1b implementation audit, round 2 (recheck of the fixes)

- Current task: recheck of the fixes to pull request #91 (FI-1b), lane 2.
- Last commit examined: `be7c857` (fix diff `1643e8e..be7c857` only).
- Next step: none for the reviewer; the builder merges once CI is green at `be7c857`.
- Open decisions: none.

**Verdict: `be7c857` PASS.** Reviewer: Fable 5.2, medium, the same as round 1. Written 2026-12-02 08:10 UTC.

## What was rechecked

The fix diff is one commit by McThayDT, 7 files: `words.ts`, `start.ts`, `start.test.ts`, `classes.ts`, `moves.ts`,
`List.svelte` and `Switch.svelte`. It was read in full.

| Round 1 finding | Result | Evidence |
| --- | --- | --- |
| 1. `automata check` refuses words split only by area | Fixed | The top of `messages/` is now an area like the others, required only when no area holds a listed language (`words.ts`, `held`). Named words are checked once every area's first-language file is read. Two new tests cover the layout I probed in round 1: it passes with code 0, and a win screen naming "dragon" is still refused. |
| 2. New names are abbreviations | Fixed | `sw` is `switchSide` (and both parts that read it), `mo` is `motion` in `moves.ts`, `f` is `file` in `playProblems`. `--mo` and the older `f` in `words.ts` are unchanged, as the finding allowed. |

## What ran

- `bun test tests/features/check/start.test.ts` in `packages/tools` at `be7c857`: 10 pass, 0 fail.
- The builder reports both new tests failing against the old check with the round 1 error; I did not repeat that, since
  round 1's probe showed the same failure on the same layout.
- CI at `be7c857` when this was written: lint, build, budgets, plan, commit-authors and private-names green; test,
  typecheck, rules, preview and browser 1 to 6 still running. This PASS is for the review; the merge still waits for
  green CI.
- Not rerun: the pixel comparison and the preview walk. The renames change no built class string or timing, and the
  check change is in the tools only.

The nits and the pre-existing debug window note from round 1 stand as written.
