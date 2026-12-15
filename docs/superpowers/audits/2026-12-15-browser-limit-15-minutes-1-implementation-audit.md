5af0da2 PASS
Task: the one review of draft Framework #212, browser job limit 10 -> 15 minutes in `ci.yml`, lane 3.
Last commit: 5af0da2 (the fix rechecked, branch claude/project-thread-k7yojv), 2026-12-15 20:19 UTC.
Next step: none for the reviewer; the builder cherry-picks this file and opens the lane 1 follow-up after the merge.
Open decisions: none.

# Implementation audit 1: 15-minute browser limit

Reviewer: Fable 5.2, medium. Commit examined: `3309d13` on `claude/project-thread-k7yojv` (six commits on `main`
026f982). Read: `REVIEW.md` and the `build`, `release` and `review` skills from `main`; the pull request body; the
whole diff; `ci.yml`, `tests/ci-caches.test.ts`, `packages/tools/tests/lib/run-within.ts` and `run-within.test.ts` at
the head; the plan audit beside this file; the owner's card and answer in the builder's thread. Graphify (index at
026f982): `tests/ci-caches.test.ts` has one code neighbour, `scripts/select-browser-tests.ts`. No exported symbol
changes (only a comment above `journeyLimit`), so there are no callers to list.

Audit all of your work for completeness, consistency, cohesion, and harmony, both within itself and relative to the
spec and relative to the codebase. Assume nothing. Verify everything.

## What holds

- Only the `browser` job's limit moves (`timeout-minutes: 10` to `15`); every other job and step limit is the same.
- The new check fails by itself. Ran here at 5fc5c82 (same code as 3309d13; the two later commits touch only the
  plan audit and `queue.md`): `bun test tests/ci-caches.test.ts packages/tools/tests/lib/run-within.test.ts
  tests/scripts/select-browser-tests.test.ts`, 92 pass. With `ci.yml` put back to 10 by hand,
  `bun test tests/ci-caches.test.ts` gives 18 pass, 1 fail: "each browser piece may run 15 minutes". The file was
  put back and the checkout left clean.
- The pattern has four spaces before `timeout-minutes`, so a step's limit (eight spaces) cannot satisfy it.
- `run-within.test.ts` still holds at 15 (2 x 180 s + 240 s = 600 s <= 900 s).
- The plan audit's line 1 is `5fc5c82 PASS`; the live-state file is gone; every commit is authored and committed by
  McThayDT with a `Checked:` line and no Claude trailer; the body ends with "Requested by **McThayDT**" (the proxy's
  footer after it is the known one the gate strips) and carries the preview link.
- The body now names the `release` skill's "no wider timeouts" line, says the card did not name it and that the
  owner was told afterwards (19:47 UTC). That is true to what happened. The owner's answer covers the action.

## Findings

### I1. Important: the workflow does not change alone, and the reason given for that is not true

UNIT: the pull request's shape; `tests/ci-caches.test.ts`, `packages/tools/tests/lib/run-within.ts`, the body's "A
second departure" paragraph, the new `queue.md` row "Kit: how a workflow's pin tests move with it".
TAG: Important.
REQUIREMENT: `build`, "A change does not quietly edit its own check": "CI workflow files ... change only in a pull
request that changes no product code and no tests. A code change that needs a CI workflow change lands the workflow
change first." CLAUDE.md: rules bend only on the owner's word, never a coordinator's. Report honestly.
REASON: #212 changes `ci.yml` together with a test and a test library. The body and the queue row say this is
forced: "split apart, `main` would go red between the two pull requests". It would not. No test on `main` pins the
browser limit at 10, so `ci.yml` at 15 alone passes every test `main` has; only the new pin needs the 15, and it can
land second. The repo has done exactly this before (more browser pieces: #167 the `ci.yml` count, then #171 the
pin). The departure is a coordinator's call, not the owner's.
EVIDENCE: at the head's code with `ci.yml` at 10, the only failing test in `ci-caches.test.ts` is the one this pull
request adds (18 pass, 1 fail); `run-within.test.ts` asks only that the limit is at least 10 minutes
(`2 * journeyLimit + 4 * 60_000 <= minutes * 60_000`). So the tests `main` has today pass at 10 and at 15.
EXPECTED: the workflow change lands in a pull request with no test and no product code; its pin follows.
FIX, one of:
(a) Recommended. In #212, undo the changes to `tests/ci-caches.test.ts` and `packages/tools/tests/lib/run-within.ts`
with a new commit (no force-push), so #212 holds `ci.yml` and docs only. Open the pin and the comment as a lane 1
pull request right after #212 merges. In the body: drop "A second departure", move criteria 1 and 3 to the follow-up
and say so, fix Reaches and `Checked:`. In `queue.md`: delete the "Kit: how a workflow's pin tests move with it"
row, or reword it to what is true (a pin that names the old value would force both together; this one does not).
Files: `tests/ci-caches.test.ts`, `packages/tools/tests/lib/run-within.ts`, `docs/superpowers/queue.md`, the body.
(b) Keep one pull request and ask the owner on a card for this one departure from `build`, with the true reason
(convenience, not a red `main`), and correct the body and the queue row the same way.

### Nits

- N1. `ci.yml`'s new comment sits above `runs-on:` and says "the image download below"; the limit it explains is one
  line further down and the image six. Put it directly above `timeout-minutes` when the file is next touched.
- N2. The body's "A second departure" paragraph ends with a sentence about the cached-browser spec that belongs to
  the paragraph before it. Goes away with I1's fix.
- N3. Carried from the plan audit and still open: its N2 (`run-within.test.ts`'s "about four minutes at most" guess)
  and N3 (the pin couples to the `runs-on` line).
- N4. `run-within.ts` line 8 is one comment line of about 170 characters; the repo's rows are 120. Moot under fix (a)
  until the follow-up, which should wrap it.

## Edge cases

- Slow or failed network: the case this change is for. Evidence: runs 49610208680 (piece 8, 10-minute pull) and
  49625337445 (4.5-minute pull), read by the plan audit from GitHub; a hung pull still ends at the job's 15 minutes.
  PASS.
- Leaving mid-request: no product code changes; a newer push cancels the pull request run it replaces
  (`concurrency` in `ci.yml`, unchanged). Not applicable beyond that.
- The smallest phone: no screen changes. The small-phone profile runs in the browser pieces of CI; see below.
- WebKit: this container has none. The browser pieces of run `ci` at the judged head run it; not ended when read.

## CI at 3309d13 (read 20:01 UTC, still running)

plan, budgets, commit-authors (x2), private-names (x2): success. One commit-authors and one private-names run:
cancelled (replaced by a newer event on the same head). lint, typecheck, test, rules, preview, browser 7: in
progress. build, browser 1-6 and 8-10: queued. browser-all, gate: not started. A FAIL does not wait on CI. A PASS
will: the recheck lists every job at the head it judges and reads the log of each one not green.

## Verdict

`3309d13 FAIL: 1 important` (I1). The change itself, 15 minutes on the `browser` job only, is right and checked.

## Recheck at 5af0da2

Old line 1: `3309d13 FAIL: 1 important`. Read only the fix: `git diff 3309d13 5af0da2` (6d80c26 the fix, 5af0da2 this
audit cherry-picked, the same bytes as e013469; both authored and committed by McThayDT) and the pull request body
at 5af0da2, 2026-12-15 20:19 UTC.

- I1 fixed, by fix (a). `tests/ci-caches.test.ts` and `packages/tools/tests/lib/run-within.ts` are back to `main`'s
  text, and the "Kit: how a workflow's pin tests move with it" row is gone from `queue.md`. The diff against `main`
  is now `ci.yml`, `owner-rules.md`, `queue.md` (the image-pull row) and the two audit files: a workflow file and
  docs, no test and no product code. The body drops "A second departure", says the pin and the comment follow in a
  lane 1 pull request as #167 and #171 did, moves those criteria to the follow-up, and fixes Reaches and `Checked:`.
- The check this pull request keeps: every test that reads `ci.yml` passes at 15. CI's `test` job at 5af0da2 ran
  them (success), and the 92-pass run above covered the same code plus the pin.
- Owed after the merge, not blocking: the lane 1 follow-up (the pin, seen failing at 10 above; the `run-within.ts`
  comment, wrapped at 120 columns). Until then that comment still says "10 minutes"; the body says so.
- Nits N1 and N3 stay open; N2 and N4 are gone with the fix.

### CI at 5af0da2 (every job ended, read 20:19 UTC)

- `ci` run 49636124594: plan, rules, private-names, commit-authors, lint, typecheck, test, build, budgets: success.
  browser 1 to 10 of 10: success, each, 5 min 34 s to 6 min 34 s from start to end, so no slow download on this run.
  browser-all: success. gate: success. The browser pieces ran the small-phone, tablet and computer profiles, WebKit
  among them.
- `preview` run 49636124592: success.
- Run 49636124623 (the pull request's words): its `private-names` job success; its `commit-authors` job cancelled
  13 s in, replaced by run 49636178338 for a newer event on the same head (the body edit), where both jobs ended
  in success. Not a failure; nothing was rerun by hand.

Nothing new found in the fix. `5af0da2 PASS`.
