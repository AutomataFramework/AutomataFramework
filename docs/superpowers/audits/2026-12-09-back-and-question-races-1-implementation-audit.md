# Implementation audit 1: the Back race in WebKit and the question's late focus

- Task: the one review of Framework #172 (lane 2): `packages/shell/src/features/page/back.ts` and its unit tests,
  `packages/shell/src/features/parts/Dialog.svelte` and its new journey, the tidied loading bar test, three flaky
  records.
- Commit examined: 77609dc (branch `claude/project-thread-6bcwks`, base `main` at ddb54be), audited
  2026-12-09T00:14Z. The review began at 6dc2a3c and followed the branch through 1821cda to 77609dc.
- Next step: the builder names `Shell.svelte` in `## Reaches` (I1, the body only), then messages this reviewer.
- Open decisions: none of the reviewer's.

Reviewer: Fable 5.2, medium. `REVIEW.md` was read from `main` (ddb54be).

## Verdict

**77609dc FAIL: 1 important**

The code and its tests hold. The one Important finding is in the pull request's words, not its code: a caller is
missing from `## Reaches`. Three nits and two notes follow.

## Important

- **I1.** UNIT: the pull request body, `## Reaches`. TAG: Important. REQUIREMENT: `REVIEW.md`, Order 2: "every changed
  exported symbol's callers are listed ... A caller left out is Important." REASON: `Dialog.svelte` changed, and its
  one caller is not named. EVIDENCE: Graphify (`graphify_file_neighbors`, index b837c1f) and a search of `packages/`
  both give one importer, `packages/shell/src/features/screens/Shell.svelte` (line 279, `{#key modal}<Dialog ...>`).
  The body says only "the one question card used by every shell dialog". EXPECTED: the caller by its path, and the
  journeys that open a question. FIX: one sentence in the body's `## Reaches`; no file changes, so no new CI run.

## What was checked, and how

| Check | Result | Evidence (at 77609dc; in a cloud container, Chromium, unless a CI job is named) |
| --- | --- | --- |
| The Back failure is the one described | PASS | The flaky record and body name run 48188247206, job 147909010128, `[tablet] saves.spec.ts:208` at line 247. Read as written; that run was not rerun. |
| The Back fix follows from the cause | PASS | Read `back.ts` whole. `skip` is now only ever 0 or 1: `sync` returns while the shell's own `go` is on its way, and the skipped popstate runs `sync` again, so a push or a second `go` can no longer be made over a pending one. The reload path (`left > 0`) is held by the same rule. |
| Its unit tests fail by themselves | PASS | With `back.ts` from ddb54be put in place: 2 of 6 fail (`Expected: 3, Received: 4`; `Expected: 2, Received: 3`), the two new ones. With the new file: 6 pass. File put back; the tree was clean after. |
| The fix holds beyond the two cases | PASS | My own scratch run (not committed): 5,000 random rounds of screens opening and closing with landings in between, on two stand-in histories. Old code where a later call drops a pending `go`: 3,552 rounds end on the wrong entry and 2,329 swallow the next Back. New code: 0 and 0. Where every `go` lands in turn, old and new both give 0 and 0, so the fix changes nothing for Chromium. |
| WebKit itself | PASS, on one run | A cloud container has no WebKit. CI run 48192964661: `[tablet]` "13b: pausing writes nothing..." passed (piece 8, 4.5 s), as did the tablet's other Saves tests. One green run does not prove a race gone; see the notes. |
| The question's focus failure is the one described | PASS | Log of job 147919999322 ("browser 1 of 10", run 48191374148, head 1821cda, never rerun): `[computer] saves.spec.ts:90` by keys failed at line 138, slot 1 unchanged after "Save over it". The save itself is written in one step with no wait (`session.ts` `write`), so the question was answered "Keep it". I reached the same cause before the builder's commit arrived. It did not reproduce here in 130 runs of that test at 1821cda. |
| The question fix | PASS | `first` now leaves the focus alone when it is already inside the question. `Shell.svelte` mounts the question under `{#key modal}`, so each new question is a new node and still gets its main answer focused. |
| Its journey fails by itself | PASS | With `Dialog.svelte` from 1821cda put in place: "13b: arrows pressed the moment a question opens are kept" fails 6 of 6 on `computer` and `small-phone` (`Received: "Keep playing"`). With the new file: 6 of 6 pass. In CI it passed on all three profiles (tablet 1.7 s). |
| Nothing else moved | PASS | `saves`, `back`, `access`, `shell` and `menus` journeys on `computer` and `small-phone`: 63 passed, 11 skipped. Shell unit tests: 239 pass. Line budget: shell/page 545 of 550. |
| The loading bar test, tidied | PASS | Nits N1 to N3 of #169's review are done as asked: no 5 s timer, the sounds let go after the looks however they end, the `main` sighting in the record. 6 of 6 pass here; in CI all three profiles pass. |
| Changed existing tests | PASS | `back.test.ts`'s stand-in gained a slow mode; the four old tests are unchanged in what they assert and pass. `page.spec.ts:80` is named in the body with why. |
| Flaky records | PASS | Three files: cause, sighting, "never retried", fix. The record the body's scan names (`2026-12-08-settings-arrow-as-screen-opens.md`) exists. CI job `test` (the flaky cap) is green. |
| Reaches | FAIL | I1. `followBack`'s callers are right: Graphify gives `begin()` in `start.ts` and `standIn()` in `back.test.ts`, both listed. |
| Rules | PASS | Three commits, each authored by McThayDT with a `Checked:` line and no co-author or session line. The body carries the preview link, its lane, and ends "Requested by **McThayDT**". Draft. |
| Feature map | PASS | Read from `main`: the Saves and Back journeys keep their rows and tests. See N2. |

## CI at 77609dc

Every job that ran to its end is green. Run 48192964661 (`ci`): plan, rules, private-names, commit-authors, lint,
typecheck, test, build, budgets, browser 1 to 10 of 10, browser-all, gate. Run 48192991269: commit-authors,
private-names. Run 48192964651: preview. Run 48192964647 (commit-authors, private-names) was cancelled by 48192991269,
which replaced it when the body was edited; both of its jobs passed there. I downloaded the ten pieces' reports:
`check-browser-shards --reports <folder> --pieces 10` prints "All 532 browser tests ran once across 10 pieces (20
reports)"; 415 passed, 0 failed, 0 flaky, 117 skipped.

Earlier heads, for the record: run 48191195910 (6dc2a3c) was cancelled by the next push. Run 48191374148 (1821cda)
failed in "browser 1 of 10" as above; its `gate` failed, seven pieces were cancelled, and nothing was rerun.

## Edge cases

- **Leaving mid-request:** the Back fix is about exactly this, a step back while another is on its way. Ran: the
  unit tests old and new, the 5,000-round scratch run, and `back.spec.ts` with `saves.spec.ts` in Chromium. PASS.
- **Slow or failed network:** neither fix reads the network. The loading bar test (the slow-files journey) passes 6
  of 6 here and on all three profiles in CI. PASS.
- **The smallest phone:** the new journey, 13b and the loading bar test pass on `small-phone` here and in CI
  (pieces 7 and 10 of run 48192964661). PASS.
- **WebKit:** a cloud container has none. CI jobs `browser 8 of 10` and `browser 9 of 10` of run 48192964661 ran the
  tablet's Saves tests, the new journey and the loading bar test: all pass. PASS.

## Nits (never block)

- **N1.** UNIT: the body's acceptance criteria. TAG: Nit. REASON: "13b passes on the tablet profile (WebKit) in this
  PR's CI" is still unticked, and it is now true (run 48192964661, piece 8). FIX: tick it, naming the run.
- **N2.** UNIT: `docs/superpowers/features.md`. TAG: Nit. REASON: the new journey "13b: arrows pressed the moment a
  question opens are kept" has no row. No test asks for one, but the map is the walk's list. FIX: one row, when
  that file is next touched.
- **N3.** UNIT: `2026-12-08-saves-back-closes-question-webkit.md`. TAG: Nit. REASON: its `Closed:` line says "once
  its CI ran 13b on the tablet profile green" without the run. FIX: name run 48192964661.

## Notes (not findings)

- **What the WebKit evidence is.** Nobody has watched WebKit drop a pending `go`; the record says so honestly. The
  fix is right whatever the exact cause, because it removes every case where the shell acts over its own pending
  step. But the proof on a real WebKit is one green tablet run of a test that failed once. If 13b fails on the tablet
  again, reopen the record; do not read it as a new flake.
- **One case is still open, as it was before.** If the player presses the browser's Back while the shell's own
  `go` is on its way, and the browser drops the shell's, the one popstate that comes is taken for the shell's and
  that Back does nothing. This change neither adds nor removes it. A bounded cure, if it is ever seen: tell the
  shell's own popstate by its state (its step equals the one the shell asked for) instead of by counting.
