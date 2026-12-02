Task: recheck of Site #154's added commit 74fb34c (waitlist journey race fix plus its closed flaky record).
Last commit: 74fb34c (Site #154 head when checked).
Next step: none for this reviewer; #154 goes back to the merge queue.
Open decisions: none.

# Flaky-records hook fix: implementation audit 3 (Site #154 recheck)

Reviewer: Fable 5.2, medium. Same reviewer as rounds 1 and 2. Reads only 74fb34c (parent 26cf93e, a clean merge of
`main`, which needs no new review).

## What ran

- Diff of 74fb34c: two lines in `tests/journeys/waitlist.journey.ts` (a comment and
  `await expect(page).toHaveURL(/\/waitlist\/joined\/$/)` after the "Yes, add me" click), and a new
  `docs/superpowers/flaky/2026-12-02-waitlist-one-click-joined.md`.
- The wait is sound: `postConfirm` in `src/waitlist/site.ts` awaits `confirm(env.DB, ...)` before it returns the
  303 to `/waitlist/joined/`, so once the page is at that URL the row is written. The main confirm journey
  (`waitlist.journey.ts:143-146`) already waits the same way before reading the row.
- The flaky record names the cause (race condition), the failing run (46808736660, webkit), both results, the fix,
  and ends with a plain `Closed:` line, so the flaky cap counts it as closed.
- Author McThayDT; the commit carries `Checked: none (...)` with its reason. Journeys were not run locally; CI at
  74fb34c was still running when checked, so its result is not asserted here.

## Findings

None.

## Verdict

74fb34c PASS.
