# `publish` read-back times out

Cause: network dependency (npm serves a taken version late).

- Seen: runs 45940697237 and 45966147542 on `main`, 2026-11-27 (5-minute budget); run 18 (46694016923, 2026-12-01)
  took 518 s of the 10-minute budget.
- What: npm took the upload, but `waitForAll` in `scripts/publish-preview.ts` did not see the version within its
  budget, so the run went red and said to re-run, which the kit does not allow; the version was on npm afterwards.
- Changed (spec `docs/superpowers/specs/2026-12-01-publish-read-back-design.md`): a version this run uploaded that npm
  does not serve by the end of the budget is a `::warning::`; the next run reads each package's `preview` dist-tag and
  waits for that earlier version too, and goes red only if npm still does not serve it.
- Open until a `publish` run on `main` after the merge shows an `npm serves` line for an earlier preview it read from
  the tag (or went red for a real reason); then a `Closed:` line names that run.
- Watch also: `core/tests/features/audio/audio.spec.ts` "mute(true) puts the master at 0" (fixed 2026-11-27, 400 of 400 green).
- Still open as a separate queue note: whether npm moves the `preview` tag before it serves a version (#47 review nit).

Closed: 2026-12-01, `publish` run 38 (46739359328, `3b3cb39`) on `main` exited 0 after logging `Checking again`
and `npm serves` for every package's earlier preview `0.0.1-preview.37.sha-29e779a` read from the tag. (Until
2026-12-02 this line began with "- ", so the flaky-cap hook, which reads a line starting `Closed:`, still counted it.)
