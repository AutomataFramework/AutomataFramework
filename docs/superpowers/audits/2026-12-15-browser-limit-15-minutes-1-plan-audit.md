5fc5c82 PASS
Task: plan audit of draft Framework #212 ("## Plan" in its body), browser job limit 10 -> 15 minutes, lane 3.
Last commit: 5fc5c82 (the fix rechecked, branch claude/project-thread-k7yojv), 2026-12-15 19:54 UTC.
Next step: none for the auditor; #212 goes on to its one review (Fable 5.2).
Open decisions: none.

# Plan audit 1: 15-minute browser limit

Auditor: Opus 5.5, medium. Commit examined: `911000d` on `claude/project-thread-k7yojv` (one commit on `main`
026f982). Read: the pull request body, the full diff, `.github/workflows/ci.yml` at 911000d, `tests/ci-caches.test.ts`,
`REVIEW.md` from `main`, the run records on GitHub. Graphify (index at 026f982) was asked for the neighbours of the
files that read `ci.yml`; it sees only imports, so a text search over the repo for `timeout-minutes` found the
readers it cannot.

Audit all of your work for completeness, consistency, cohesion, and harmony, both within itself and relative to the
spec and relative to the codebase. Assume nothing. Verify everything.

## What holds

- The evidence is real. `main` push run 49610208680: piece 8's "Initialize containers" ran 18:04:15 to 18:14:14 and
  the job was cancelled at 10 minutes; the other nine pulls took 19 to 27 s. #210 run 49625337445, job 152831569657
  (piece 6): the pull ran 19:17:35 to 19:22:02 (4 min 27 s) and the job was cancelled at 19:27:39. Read from
  `actions/runs/<id>/jobs` on GitHub.
- The change is the smallest that fits the owner's answer: one number in the `browser` job, nothing retried, the
  3-minute setup-pnpm step limits kept. Every other job and step limit is unchanged (diff, and the `timeout-minutes`
  list over `ci.yml` at 911000d: 5, 10 x4, 3 x5, 15, 5 x6).
- A hang still ends: 15 minutes is the job's own limit. Ten pieces at 15 minutes cost no money (public repo).
- Test first holds. With `main`'s `ci.yml` put back in this checkout, `bun test tests/ci-caches.test.ts` fails on
  "each browser piece may run 15 minutes" (received `timeout-minutes: 10`); with 911000d's `ci.yml` it passes
  (25 pass across `ci-caches.test.ts` and `run-within.test.ts`). The file was restored and the checkout left clean.
- The check is scoped to the `browser` job (`job(ci, 'browser')`), so another job's limit cannot satisfy it.
- `owner-rules.md` gets one dated line quoting the owner; the queue row moves to "in progress" and keeps the
  cached-browser fix as its own staged-path spec, as the owner's "both" asks.
- Lane 3 is right (CI workflow file). The owner's word is the cited message of 19:43 UTC ("can we do both"). I did not
  read the card's two options themselves; the pull request and the coordinator both describe them the same way.
- Identity: commit authored and committed by McThayDT, `Checked:` line present, no Claude trailer. Body ends with
  "Requested by **McThayDT**" and carries the preview link.

## Findings

### I1. Important: `## Reaches` leaves out the other reader of the browser limit, and its comment goes stale

UNIT: `## Reaches` in the body; `packages/tools/tests/lib/run-within.test.ts`, `packages/tools/tests/lib/run-within.ts`.
TAG: Important. REQUIREMENT: `REVIEW.md` Order 2 ("A caller left out is Important"; the tests listed ran) and its
Lessons line on listing every reader of a changed file; Report honestly.
REASON: the body says "No other file names the 10-minute browser limit" and lists only `tests/ci-caches.test.ts` as
reading `ci.yml`. `run-within.test.ts` ("the newcomer journey fits its CI piece") reads the `browser` job's
`timeout-minutes` from `ci.yml` and checks the newcomer journey fits it, and `run-within.ts` line 8 says the journey's
two runs "can share one CI piece of 10 minutes", which this change makes untrue. The `Checked:` line does not name
`run-within.test.ts`. Graphify missed it because the read is a file read, not an import.
EVIDENCE: `git grep timeout-minutes pr212` -> `packages/tools/tests/lib/run-within.test.ts:48`
(`/timeout-minutes: (\d+)/.exec(browserJob)`); `run-within.ts:8`. The test still passes at 15 (2 x 180 s + 240 s =
600 s <= 900 s; ran here, pass).
EXPECTED: Reaches names both files and why; the tests run include `run-within.test.ts`; no comment states the old
limit as fact.
FIX: (1) Add `packages/tools/tests/lib/run-within.test.ts` (reads the browser limit; still passes at 15) and
`run-within.ts` (comment) to `## Reaches`, and drop "No other file names the 10-minute browser limit". (2) In
`run-within.ts` line 8, replace "one CI piece of 10 minutes" with "one CI browser piece (its `timeout-minutes` in
`ci.yml`, which `run-within.test.ts` reads)" so the number lives only in `ci.yml`. (3) Run `bun test
packages/tools/tests/lib/run-within.test.ts tests/ci-caches.test.ts` and name both on the next commit's `Checked:`
line. Files: the PR body and `packages/tools/tests/lib/run-within.ts` only.

### Nits

- N1. "The slowest pieces today ran about 6.5 minutes after a normal download": #210's piece 10 ran 7 min 18 s in all
  (19:17:33 to 19:24:51), about 6 min 55 s after its pull. The room left for a slow download is closer to 7.5 minutes
  than 8. The decision does not change; say the measured number.
- N2. `run-within.test.ts` line 51 says setup and the other tests "take about four minutes at most"; the 4.5-minute
  pull already broke that guess. The check still holds at 15. Fix when that file is next touched.
- N3. The new check pins the `runs-on` line right above `timeout-minutes`. Moving `runs-on` would turn it red for no
  reason. `/\n {4}timeout-minutes: 15\n/` inside `browser` says the same thing with less coupling.
- N4. The live-state file `docs/superpowers/live/claude-project-thread-k7yojv.md` must be deleted before the review
  (CLAUDE.md, Live state).

## Edge cases

- Slow or failed network: this change is about exactly that case (a slow registry pull). Evidence: the two runs above;
  a pull that hangs still ends at the job's 15 minutes. PASS (plan level).
- Leaving mid-request: no product code changes; a cancelled run is replaced by the next push (`concurrency`). Not
  applicable beyond that.
- Smallest phone, WebKit: no screen changes. The 10 browser pieces (WebKit profiles included) run in CI at 911000d.

## CI at 911000d (read 19:47 UTC, run still going)

plan, rules, lint, build, test, budgets, commit-authors (x2), private-names (x2), preview: success. typecheck: queued.
browser 1-10: in progress. browser-all, gate: not started. A plan audit does not wait on CI; the review does.

## Verdict

`911000d FAIL: 1 important` (I1, Reaches leaves out `run-within.test.ts` and a comment goes stale). The plan itself,
15 minutes in the `browser` job only, is sound. Nits N1-N4 for the builder where cheap.

## Recheck at 5fc5c82

Old line 1: `911000d FAIL: 1 important`. Read only the fix: `git diff 911000d 5fc5c82` (dfaf0a7 `run-within.ts`,
db375e7 this audit cherry-picked, byte-identical to 8388f95, 5fc5c82 live-state file removed; all three authored and
committed by McThayDT) and the pull request body at 5fc5c82, 2026-12-15 19:54 UTC.

- I1 fixed. `## Reaches` names `run-within.test.ts` (reads the browser limit; still passes) and `run-within.ts`, and
  the "no other file" sentence is gone. `run-within.ts` line 8 now points at `ci.yml` instead of naming a number;
  `git grep "10 minutes"` over `packages/tools`, `tests` and `.github` at 5fc5c82 finds only the stall length in
  `ci-caches.test.ts`'s comment, which is right. `Checked:` names `run-within.test.ts`. Ran here at 5fc5c82:
  `bun test tests/ci-caches.test.ts packages/tools/tests/lib/run-within.test.ts`, 25 pass.
- N1 done (about 7 minutes, 6 min 55 s on #210's piece 10). N4 done. N2, N3 left as nits.
- New in the body, and missed in round 1: the `release` skill line 66 says "no wider timeouts". The body now says so
  plainly under "This departs from a rule", keeps every test's own limit, leaves the skill text alone, and names the
  cached-browser spec as the way back to 10. The owner picked the wider limit on the card ("can we do both"), so this
  is the owner's choice, said honestly, not a hidden one. Not a finding; the reviewer should still read it.
- Note for the reviewer: `run-within.ts` line 8 is now about 170 characters on one comment line; the builder reports
  `pnpm lint` passed, and CI's `lint` at 5fc5c82 confirms or refutes it (not yet run when read).

Nothing new found in the fix. `5fc5c82 PASS`.
