016839c PASS

- Current task: review of pull request #224 (flaky in-view step of small-screens journey 20 (E2)), lane 2.
- Last commit: 016839c, examined 2026-12-16 02:02 UTC.
- Next step: the builder cherry-picks this file; nothing else is owed by the reviewer.
- Open decisions: none.

# Implementation audit 1: the Settings in-view step of small-screens journey 20 (E2)

Reviewer: Fable 5.2, medium. Read from `main` (1e54b02): `REVIEW.md` and `docs/superpowers/features.md`. Judged: the
diff `main...016839c` (2 files, +33 -2), the pull request body and the flaky record.

## Verdict

PASS, 0 Important, 2 Nits.

## Acceptance criteria

1. The flake has its record with the run, commit, both results and a `Cause:` line: PASS.
   `docs/superpowers/flaky/2026-12-16-small-screens-settings-in-view-tablet.md` names run 49693212092, job
   153072033838, merge commit 9bce0a4, the red result and the green one (ci 49692060561 at 97d6ce0), starts with
   `Cause:` (race condition, the first of the four in `build`) and ends with `Closed:`.
2. The step polls instead of reading once: PASS. `small-screens.spec.ts:487-491` is an `expect.poll` on the same
   `buttonsNow(...).seen` read, with the same message, to the same `true`.
3. The polled step still fails by itself: PASS on the builder's evidence, and it agrees with the code. The body names
   the change that turned it red (`preventScroll: true` at `Shell.svelte:103`, red in en and es on the tablet). That
   line is the only thing that scrolls the list on an arrow press, so with it off `seen` stays false for the full
   5 s. Not run again by the reviewer.
4. Journey 20 (E2) passes on the three profiles: PASS. Builder: tablet 30 of 30, small-phone and computer 4 of 4.
   CI at 016839c: all ten browser pieces green (list below).
5. Nothing retried, skipped or slowed with a sleep: PASS. The diff has no retry, `test.skip`, `test.fixme`,
   `waitForTimeout` or timeout change. A poll on a condition is a wait for a state, not a sleep.

## Is the poll hiding a real fault?

No. Looked at what the poll could let through that the single read caught:

- The arrow's move is `part.focus({ preventScroll: false })`, run inside the keydown (`Shell.svelte:103`,
  `access.ts:129`). The focus itself is done before `press` returns, and the step still asserts `focused === name`
  with a single read, before the poll. Only the scroll that follows the focus is waited for.
- `settled` reads `document.getAnimations()` only (`small-screens.spec.ts:47`). A focus scroll is not in that list,
  so the old read waited on nothing for it. From the reviewer's memory, not checked against WebKit's source: WebKit
  puts the scroll to a focused element on a timer after the focus, which would fit a tablet-only (WebKit) miss.
- A list that never scrolls, scrolls short, or stops with the button cut still ends false and goes red after 5 s
  (criterion 3). What the poll now lets through is a button that is cut for a moment and then whole, which is what a
  player sees as the list scrolling. No criterion or standing rule forbids that.
- The keys are tapped (`keyboard.press`), not held, so the `REVIEW.md` lesson on held keys is met.

## Reaches

Graphify (index at 1e54b02, the pull request's base): `packages/shell/tests/journeys/small-screens.spec.ts` is
imported by no file; it imports `tests/lib/fixture.ts` and `tests/lib/six-languages.ts`, neither changed. No exported
symbol changed, so there is no caller to list. The body's `## Reaches` matches. Feature map line 330 (the pause
screen under "can't keep saves" in the 212 px box) still names this test, whose title is unchanged.

## Edge cases

- Leaving mid-request: not touched; a test-only change with no request in it. PASS (nothing to run).
- Slow or failed network: not touched. PASS (nothing to run).
- The smallest phone: the step runs on the small-phone profile; builder 4 of 4 locally and CI browser pieces green
  at 016839c. PASS.
- WebKit: the tablet profile is WebKit; builder 30 of 30 locally (WebKit 27.2) and CI browser pieces green at
  016839c. PASS. The reviewer's container did not run WebKit. Which of the ten pieces held this journey on the
  tablet was not read from the logs; all ten are green.

## CI at 016839c

Run 49697080557: plan, rules, commit-authors, private-names, lint, typecheck, build, budgets, test, browser 1 to 10
of 10, browser-all, gate: all success. Run 49697080549: preview: success. Run 49697080544: commit-authors,
private-names: success. No job red, none still running when read (02:02 UTC).

## Standing rules

Both commits are authored and committed by McThayDT, each with a `Checked:` line and no Claude line. The body ends
with "Requested by **McThayDT**". The live-state file is gone. No product code, picture, copy or budget changes.

## Findings

UNIT: `docs/superpowers/flaky/2026-12-16-small-screens-settings-in-view-tablet.md`. TAG: Nit. REQUIREMENT: report
honestly. REASON: the cause is stated as fact, but it was never reproduced (77 green runs before the fix), so
30 of 30 after it proves little by itself. EVIDENCE: the record's "Not reproduced" line beside its `Cause:` line.
EXPECTED: the record says the cause is the likely one, and that a second sighting of this step reopens it. FIX: one
sentence in that record, when the file is next touched.

UNIT: `packages/shell/tests/journeys/small-screens.spec.ts:483`. TAG: Nit. REQUIREMENT: KISS. REASON: `settled`
after the ArrowDown no longer guards the in-view read, which now waits for itself; the focus read after it needs no
animation to end. EVIDENCE: lines 482-491. EXPECTED: the line goes, or stays with a word on what it waits for. FIX:
that one line, when the file is next touched.
