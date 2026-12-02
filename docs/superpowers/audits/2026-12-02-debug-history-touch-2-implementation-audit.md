# Audit 2 of #113: recheck of the fixes, f1c85bc..56f1060

- Current task: recheck of pull request #113, the fix diff only, at 56f1060.
- Last commit: 56f1060 (the head examined; this file is the only thing added on top). Written 2026-12-02 16:12 UTC.
- Next step: the builder fixes finding 1 and messages this reviewer; one more recheck follows the shell split.
- Open decisions: none.

**56f1060 FAIL: 1 important**

Reviewer: Fable 5.2, medium, the same as audit 1. Read: the two commits since f1c85bc (eb7b6ff, the merge of audit
1, and 56f1060), the diff `f1c85bc..56f1060` less the audit file (6 files, +73 −25), and the body as it stands.

## Audit 1's findings

| # | Finding | Result | Evidence |
| --- | --- | --- | --- |
| 1 | `## Reaches` left out `2d` `run.ts:48` (Important) | FIXED | the body's `frameStats` line now lists it with `run.spec.ts` and `smooth.spec.ts` |
| 2 | The merge of `main` had no `Checked:` line (Important) | FIXED | eb7b6ff carries one for f1c85bc; 56f1060 carries its own; the body says so |
| 3 | A value that changes every tick filled the list (Nit) | FIXED | `changes.ts` folds changes in a row to one key; `changes.test.ts` "a key that changes every tick stays one row"; here `tick 34  ticksLeft  (35 times)` was the only row |
| 4 | Rows kept the live value (Nit) | FIXED | `copyOf` (`structuredClone`); `changes.test.ts` "a row keeps a copy of each value" |
| 5 | The tab did not say what it cannot see (Nit) | FIXED | the line "Only changes made with setKey show here, not a value changed in place." shows under the list |
| 6 | The worst frame counts time away (Nit) | open | not changed, as said |
| 7 | No test puts the mouse on the stick (Nit) | open | not changed, as said |

## What ran, at 56f1060

| Check | Result |
| --- | --- |
| `pnpm lint` | pass (395 files formatted) |
| `pnpm typecheck` | pass (291 files, svelte-check 18 files, 0 errors) |
| `pnpm test` | 564 pass, 1 fail: `the real repo is under every budget` (`shell`, 5336 of 5300, not a finding) |
| Journeys on `computer`: `page.spec` criterion 11, the Changes journey, `?touch`; `things.spec` C6 and C16 | 4 pass |
| A throwaway journey (not committed): a click on the newest row in play, then paused | see finding 1 |

Not there yet when this was written: CI on 56f1060 (only `commit-authors` had finished, green), and the preview,
which still served the build of f1c85bc (its rows read `tick 78  ticksLeft##0`, twenty of them, no count). So the
fold was tried on the local test game, not on the preview.

## Findings

### 1. While the game runs, a click on the row that is changing does nothing

- UNIT: `packages/shell/src/features/debug/debug.ts`, the rows of the Changes tab (`openDebug`).
- TAG: Important.
- REQUIREMENT: the body's "Try it" ("start a new game, and pick the Changes tab … Click one to see its value before
  and after") and criterion 5, walked the way a person does it. The journey passes only because it pauses first.
- REASON: the row that folds changes its words every tick (`tick 98  ticksLeft  (99 times)`), and the click is
  lost: nothing is picked and no before or after shows. In the test game that is the only row there is, so in play
  the tab's one action does nothing. The likely cause: the label ends in `##0`, and Dear ImGui makes a row's
  identity from the whole label with `##`, so the row pressed and the row let go are two different rows. Only the
  part after `###` is kept as the identity.
- EVIDENCE: at 56f1060, test game, `?debug`, 1280×720, Changes tab open, game running: a click with no hold and a
  click held 110 ms on the row both left `picked` empty. After pause, the same held click picked it:
  `before 360`, `after 260`. On the preview (f1c85bc's build) the same: a click on the newest row in play picked
  nothing, and once the game had ended it picked `before 1`, `after 0`. This was already so at f1c85bc; audit 1's
  walk clicked only after the game had ended, and missed it.
- EXPECTED: in play, a click on any row picks it and shows its before and after, which keep counting.
- FIX: give each row an identity that does not change with its words (`###` and the row's place, or its key and
  place), in `debug.ts`; and make the journey click the row while the game runs, in `page.spec.ts`. Only those two
  files, plus the body where it names the changed test.

### 2. The window remembers the place of every label it ever drew

- UNIT: `packages/shell/src/features/debug/debug.ts`, `noted` and its `buttons` map.
- TAG: Nit.
- REASON: a row's label is new every tick, and each one is added to the map and never taken out: about 60 a second
  while `?debug` is open and a value ticks.
- EVIDENCE: by reading; not measured.
- FIX: clear the map at the start of each frame, in `debug.ts`, when finding 1 is fixed.

### 3. Criterion 8 quotes numbers the fold no longer gives

- UNIT: the pull request body, criterion 8.
- TAG: Nit.
- REASON: "shows before 324, after 323" was read before the fold; a picked `ticksLeft` row now spans its whole run
  (here `before 360`, `after 260`).
- FIX: drive it again after finding 1 is fixed and write what it shows.

## Not findings

- The shell line budget, 5336 of 5300, and the `test` failure it causes: waits on the shell split, as before.
- The Changes journey was changed (it waited for 20 rows; it now wants one `ticksLeft` row counted more than 20
  times). The body names it and says why, and the fold makes the old wait impossible on purpose.

## A hook refusal, reported

`git -C <scratch worktree> checkout --detach --force 56f1060` was refused: "The rule hooks of <the worktree> were
not run for this call. Report it; do not work around it." The scratch worktree from audit 1 was left as it was, and
the checks above ran in the main checkout, on this review's own branch moved forward to 56f1060.
