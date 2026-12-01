1a3e039 PASS

- Task: plan audit 2 (recheck of the fix only) of `docs/superpowers/specs/2026-12-01-publish-read-back-design.md`, PR #43, lane 3. Auditor: Opus 5.5, medium (same auditor as round 1).
- Last commit examined: 1a3e039 (fix diff 37e8377..1a3e039; spec change in 9129f29). Written 2026-12-01T19:21:12Z.
- Next: none for this auditor; the spec can merge on green, then the build starts from `main`.
- Open decisions: none.

# Plan audit 2: preview publish read-back

Scope: only the change since audit 1 (`git diff 37e8377 1a3e039 -- docs/superpowers/specs/`). Audit 1's file is
committed unchanged in 37e8377 (byte-identical to the round 1 copy); both new commits are authored by McThayDT.

## Findings from round 1

1. **Important, AC4 had no program check: fixed.** AC4a `earlierToCheck(tags, current)` and AC4b
   `finish({ red, warnings })` are pure, each with named failing-first tests (no tag / tag equal to this run / older
   tag; nothing left / warnings only / red with warnings, exit 0, 0, 1). AC4c leaves `main` only wiring, "no decision
   of its own". Plan units 1 to 3 now list AC4a and AC4b tests, and unit 3's check is tests, not a diff read.
   AC4a's "keeps a tag naming a version other than this run's" agrees with AC3's same-version rule.
2. **Important, AC9 closed on a near-certain green: fixed.** AC9 now asks for `Cause: network dependency (...)`, names
   `waitForAll`, and closes with a `Closed:` line only on a run that exits 0 with an `npm serves` line for an earlier
   preview read from the tag, or one that went red for a real reason; "A green run alone does not close it." That
   evidence is reachable: an earlier preview already served is logged as served on the first round of `waitForAll`
   (AC1 keeps that log line), so the first normal run after the merge shows it.
3. **Nit, two wrong sentences: fixed.** Outcome now says "at least one full budget after its upload"; Boundaries
   replaces the contradictory dist-tag sentence with the timing argument and covers overlapping runs (27 and 28).
4. **Nit, stale `publish.yml` comment: answered.** Recorded in Boundaries, kept out of this change by the CI-file rule,
   follow-up to be queued from the PR body.
5. **Pre-existing, `waitForNpm` name: fixed** inside AC9.

## New problems in the fix

None found.

## Verdict

1a3e039 PASS
