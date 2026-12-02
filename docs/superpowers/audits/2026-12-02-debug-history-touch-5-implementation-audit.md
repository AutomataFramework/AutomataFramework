# Audit 5 of #113: the branch on the shell split, c5c4dcf..29e08b4

- Current task: recheck of pull request #113 after `main` (with the shell split, #115) was merged in, at 29e08b4.
- Last commit: 29e08b4 (the head examined; this file is the only thing added on top). Written 2026-12-02 19:31 UTC.
- Next step: none for this reviewer. The builder merges.
- Open decisions: none.

**29e08b4 PASS**

Reviewer: Fable 5.2, medium, the same as audits 1 to 4. Read: the merge 29e08b4 (parents c5c4dcf and `main` at
2171805), what `main` brought into the files this pull request touches, and the body's budget and "Checked" lines.

## The merge

- It is a clean merge. Redone in memory (`git merge-tree --write-tree c5c4dcf 2171805`) it gives tree a4566c3, the
  same tree as 29e08b4: nothing was changed by hand.
- The shell split counts the shell in nine parts and moved no file of this pull request. In the files it touches,
  `main` brought only two rows to `docs/superpowers/features.md`.
- `main` also brought #111 (a key held from a menu). It touches `navigate.ts` by a comment only, and `core`
  `read.ts`; neither meets this pull request's code, and the `?touch` journey and the input journeys pass.
- The merge commit carries a `Checked:` line.

## What ran, at 29e08b4

| Check | Result |
| --- | --- |
| `pnpm lint` | pass (397 files formatted) |
| `pnpm typecheck` | pass (293 files, svelte-check 18 files, 0 errors) |
| `pnpm test` | 578 pass, 0 fail. The line budgets pass: every shell part is under its own |
| Journeys `page`, `things`, `access`, `inputs`, profile `computer` | 44 pass, 3 skipped by profile, 0 fail |
| CI on 29e08b4 | all green: `gate`, `browser-all`, `browser 1..6 of 6`, `build`, `test`, `budgets`, `lint`, `typecheck`, `rules`, `plan`, `private-names`, `commit-authors`, `preview` |
| Preview, by hand in Chromium at 1280×720 | see "Walk" |

Criterion 9 (CI green and the preview plays) now holds; it was the one criterion open since audit 1.

## Walk

Preview `https://pr-113-automata-framework-preview.ruken-beta.workers.dev`, now the build of 29e08b4, a fresh
profile, no page errors.

| Step | Result | Evidence |
| --- | --- | --- |
| `?debug`, Changes tab, play | PASS | one row, `tick 84  ticksLeft  (85 times)` |
| The mouse held 110 ms on that row while the game runs | PASS | picked: `before 360`, `after 240`; a second later `after 177`, the row at 183 times |
| Back to Now | PASS | `fps 60 (lowest 57, worst frame 72 ms)`; `timer count down 0.00 ms` is the last line |
| No switch, mouse to New game | PASS | no touch controls in play |
| `?touch`: the mouse held on the stick, then the down arrow | PASS | stick 104×104 at 140,510 and Jump 80×80 at 1061,536 show; ticks run on; the controls stay after the key |
| `?touch&debug` together | PASS | both show, the same steps pass |

## Findings

None.

## Notes

- Still open from audit 1, neither blocking: nit 6 (the worst frame counts time away from the page) and nit 7 (no
  test puts the mouse on the stick with `?touch`).
- Pre-existing, not from this pull request (the same with and without `?debug`): when the splash is left to end by
  itself, Enter on the menu does nothing until an arrow key has been pressed; the focus is on the page, not on
  "New game". Seen on the preview: three presses of Enter stay on the menu; the down arrow then Enter plays. It may
  be meant (focus shows only once keys are used), so it is for the queue to decide, not a bug report.
