# `earlier-save.spec.ts` 6: "a damaged Autosave offers the save before it" just after midnight

Cause: the test dated the earlier save five minutes before the run and expected the card to read "Saved Today". A run
in the first five minutes after midnight (the runner's own time) dated the save yesterday, so the card read the date.

- Seen: merge queue run 49937428938 for pull request #249 (queue head 04416be), 2026-12-17 00:04 UTC, pieces 4 of 10
  (`[small-phone]`, job 153916592658) and 5 of 10 (`[tablet]`, job 153916592669), all three ways in (touch, keys,
  pad): `expect(shown.body).toMatch(/^Load the save from before it\? Saved Today /)` received "Load the save from
  before it? Saved Dec 16, 2026, 11:59 PM" (`earlier-save.spec.ts:128`). The same head passed every piece at 23:5x.
- Not reproduced locally: the cause is in the log (the save's time, 11:59 PM, against a run at 00:04).
- Fix: both saves stay on today (`Math.max` with today's first moment), the newer one still after the earlier one.
  What the test checks is unchanged.
- After the fix: `earlier-save.spec.ts` small-phone and computer, 32 passed, 2 skipped.
- Never retried to green.

Closed: 2026-12-17, by the fix in `earlier-save.spec.ts` (pull request #249).
