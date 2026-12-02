# Audit 3 of #113: second recheck, 56f1060..26ec381

- Current task: recheck of pull request #113, the fix diff only, at 26ec381.
- Last commit: 26ec381 (the head examined; this file is the only thing added on top). Written 2026-12-02 16:20 UTC.
- Next step: the builder fixes finding 1 (one wait in the journey) and messages this reviewer.
- Open decisions: none.

**26ec381 FAIL: 1 important**

Reviewer: Fable 5.2, medium, the same as audits 1 and 2. Read: the two commits since 56f1060 (f99560b, the fix, and
26ec381, the merge of audit 2), the diff `56f1060..26ec381` less the audit file (2 files, +27 −15), and the body.

## Audit 2's findings

| # | Finding | Result | Evidence |
| --- | --- | --- | --- |
| 1 | In play, a click on the changing row did nothing (Important) | FIXED in the product | throwaway journey at 26ec381: the mouse held 110 ms on the row in play picked it, `before 360`, `after 285`; half a second later `after 254`, still picked |
| 2 | The window kept the place of every label (Nit) | FIXED | `buttons.clear()` each frame; on the Now tab `at('row 0')` is nothing, on Changes `at('Hold still')` is nothing |
| 3 | Criterion 8 quoted old numbers (Nit) | FIXED | the body now says "its before and after (at be67f08, before folding)" |

## What ran, at 26ec381

| Check | Result |
| --- | --- |
| `pnpm lint` | pass (395 files formatted) |
| `pnpm typecheck` | pass (291 files, svelte-check 18 files, 0 errors) |
| `pnpm test` | 564 pass, 1 fail: `the real repo is under every budget` (`shell`, not a finding) |
| Journeys on `computer`: `page.spec` criterion 11, the Changes journey, `?touch`; `things.spec` C6 and C16 | 3 pass, 1 fail: the Changes journey, finding 1 |
| The Changes journey alone, 8 more times on `computer` (to measure, not to get green) | 7 pass, 1 fail |
| Two throwaway journeys (not committed): a held click in play; where the journey's click goes, 20 times | above, and finding 1 |

Not there yet when this was written: CI and the preview for 26ec381 (queued and in progress at 16:20 UTC).

## Findings

### 1. The changed journey fails some of the time: it reads the row's place before the tab has drawn it

- UNIT: `packages/shell/tests/journeys/page.spec.ts:597-607`, the journey "?debug shows the worst frame, folds a key
  that changes every tick into one row, and a picked one before and after".
- TAG: Important.
- REQUIREMENT: `CLAUDE.md`, Verification: a flaky test is fixed or deleted, never retried; and criterion 5, which
  this journey proves.
- REASON: after the click on the Changes tab the journey waits for `changes().rows.length > 0`. The window builds
  `rows` every frame whichever tab is open, so that wait is over before the tab has drawn. Since f99560b a row's
  place is noted under `row 0` only while the Changes tab draws it, so `at('row 0')` can still be nothing; the
  journey then clicks at 0, 0 and waits 15 seconds for a pick that cannot come.
- EVIDENCE: at 26ec381 on `computer`, 2 fails in 9 runs, each `TimeoutError` at `page.spec.ts:607`. A throwaway copy
  of the same steps, run 20 times, logged the place it read: in all 12 runs where nothing was picked `at('row 0')`
  was null when read, and it was there (`210, 64.5`) 0.6 seconds later; in all 8 runs where it was there, the row
  was picked. The product is right; the test's wait is wrong.
- EXPECTED: the journey passes every time.
- FIX: wait for the row to be drawn before reading its place, such as
  `await page.waitForFunction(() => window['__automata'].debug?.at('row 0') !== undefined)`, in `page.spec.ts`
  only. Then run that journey many times in a row (20 or more) and say how many passed.

## Notes, not findings

- The body's "Changed tests" paragraph names the journey's change at 56f1060 but not the one at f99560b (it clicks
  in play, then pauses to read). Criterion 5 and "Checked" do describe it. Add a clause when the body is next
  edited.
- The shell line budget, waiting on the shell split, as before.
- The hook refusal reported in audit 2 did not come up again: nothing was run in the scratch worktree.
