# Implementation audit 1: the language row's late focus (pull request #197)

- Current task: review of #197 at 8d5caf4, round 1 (the one reviewer, Fable 5.2, medium).
- Last commit: this audit file only, on `claude/project-thread-u74kyh`.
- Next step: the builder fixes I1; this reviewer rechecks only that fix, once.
- Open decisions: none.

**8d5caf4 FAIL: 1 important**

Read from `main` at 8b547ae: `CLAUDE.md`, `REVIEW.md`, `docs/superpowers/owner-rules.md`, `docs/superpowers/features.md`.
Judged: the diff `origin/main...8d5caf4` (3 files, 54 lines added), the body's criteria and `## Reaches`. Lane 2.
Review started 2026-12-09 17:25 UTC; this file written 17:31 UTC.

## What the change is

After "Keep it?" is answered by keys or a pad, `change()` in `packages/shell/src/features/languages/languages.ts` puts
the focus on the language's row one frame late. The fix adds one line: the late focus returns when the focus is already
somewhere (`document.activeElement` is not the page itself). It is the rule `Dialog.svelte:32` follows since #172, and
the "lost" test is word for word the one in `navigate.ts:151`. One line, no new piece: KISS and YAGNI hold.

## Criteria

1. New journey red on the old code, green on the new: **PASS, run by this reviewer.** At 8d5caf4, Chromium,
   `languages.spec.ts:118` with `--repeat-each=5` on `computer` and `small-phone`: 10 passed. With `languages.ts` taken
   from `origin/main` and the shell rebuilt, the same command: 10 failed, each `Expected: "English"`,
   `Received: "Español ✓"` at line 140. So the first check (`reached` is "English") holds on both, and only the late
   focus differs. The test fails by itself and for the reason the body gives.
2. `languages.spec.ts` and `settings.spec.ts` pass: **PASS**, CI run 48361404638, all browser pieces green (below).
3. Lint, typecheck, unit tests: **PASS**, CI jobs `lint`, `typecheck`, `test` green.
4. Tablet (WebKit): **PASS**, job "browser 1 of 10" (148508823256): `✓ [tablet] languages.spec.ts:118` (3.9 s). I did
   not find which piece ran `[tablet] settings.spec.ts` "every setting by keys alone"; all ten pieces ended green.
5. Flaky record with `Cause:` and `Closed:`: **PASS**, both lines are there and the cause matches what I measured.

## Reaches

Graphify (index 69c248d) answers `unresolved symbol: openLanguages`: the index is older than step 7, as the body says.
From the code at 8d5caf4: `openLanguages` has one caller, `start.ts:180`; its `change` is called from
`make-host.ts:99` (`changeLanguage`), which `List.svelte:59` calls on a row's press. Both files the body names are the
right ones, so no caller is left out. See N1 for the wording.

## Findings

UNIT: `packages/shell/tests/journeys/languages.spec.ts:134` (the new journey)
TAG: Important
REQUIREMENT: `REVIEW.md` Lessons: "A journey that presses a key or pad button on a screen: it lets go before the next
wait, or says why it holds; a hold across frames races the 800 ms repeat on slow WebKit (seen on #152 and #170)."
REASON: the test sends `keydown` ArrowDown and never a `keyup`, then waits two frames, with no word on why it holds.
EVIDENCE: `Shell.svelte:146-150` holds the arrow from `keydown` until `keyup`; `repeat.ts` repeats it after 800 ms, on
the shell's own frame, which was asked for before the test's frame. Probe by this reviewer at 8d5caf4 (Chromium,
small-phone, a scratch copy of the journey with one 850 ms busy frame after the arrow, not committed): without `keyup`
it fails, `Expected: "English"`, `Received: "Español ✓"`, on the fixed code; with a `keyup` sent right after the
`keydown` it passes. So on one slow frame the test meant to close this flake goes red on correct code.
EXPECTED: the arrow is let go before the wait, so no frame length can move the focus again.
FIX: in that test only, send `window.dispatchEvent(new KeyboardEvent('keyup', { key: 'ArrowDown', bubbles: true }))`
right after the `keydown` (before the two frames). Touches `packages/shell/tests/journeys/languages.spec.ts` only.

UNIT: pull request body, `## Reaches` (N1)
TAG: Nit
REQUIREMENT: `REVIEW.md` Order 2.
REASON: the two files are swapped and one hop is missing.
EVIDENCE: the body says `openLanguages` "is made in `make-host.ts`" and `change` "is called from `start.ts`"; the code
has it made in `start.ts:180` and `change` called from `make-host.ts:99`, reached from `List.svelte:59`.
EXPECTED: the roles as the code has them, with `List.svelte` named.
FIX: the body's Reaches paragraph only.

UNIT: `docs/superpowers/features.md` (N2)
TAG: Nit
REQUIREMENT: `review` skill: the feature map has one line per journey with its test.
REASON: the new journey has no line on the map.
EVIDENCE: lines 304 to 318 list every other `languages.spec.ts` journey; none names "an arrow pressed in the frame".
EXPECTED: one line for it.
FIX: one row in `docs/superpowers/features.md`, when that file is next touched.

UNIT: `packages/shell/src/features/navigate/navigate.ts:183` (`askFirst`) (P1)
TAG: Pre-existing
REQUIREMENT: the same rule this pull request applies; DRY.
REASON: after a "no" to the shell's own question, the focus goes back to the part that asked one frame late, whatever
the focus is by then: the same race, one file over.
EVIDENCE: read only, not run: `if (answer !== 'yes') requestAnimationFrame(() => (flushSync(), viewButtons()[at]?.focus()))`
has no check on `document.activeElement`.
EXPECTED: that late focus also stands aside when the focus has moved.
FIX: a queue row. When it is built, the "focus is lost" test (now written out in `navigate.ts:151` and
`languages.ts:110`) becomes one small shared helper, used by all three. Not in this pull request.

## Edge cases

- Leaving mid-request: PASS. `languages.spec.ts` "3: a reload 3 s into the count" and "edge: the page hidden 2 s into
  the count" ran green in run 48361404638; the changed line runs only after an answer, never on a leave.
- Slow or failed network: PASS. `languages.spec.ts` "7: while the pack and the letters are held back" and "edge: a pack
  and letters that fail show English" ran green in the same run; the question is asked after at most 0.3 s either way.
- The smallest phone: PASS. The new journey, 5 of 5 on `small-phone` by this reviewer at 8d5caf4, and in CI.
- WebKit: PASS in CI only (this container has none): job "browser 1 of 10" (148508823256), `[tablet]`
  `languages.spec.ts:118` passed. One green run does not answer I1, which needs a slow frame.

## CI at 8d5caf4

Run 48361404638, every job ended, all `success`: plan, rules, private-names, commit-authors, test, build, budgets, lint,
typecheck, browser 1 to 10 of 10. Also `preview` (run 48361404614) and the second `commit-authors` and `private-names`
(run 48361404834): success. No job was red, so no log needed reading for a failure.

## Standing rules

Keyboard alone and visible focus: the change is for exactly this and makes it better. The commit is authored by McThayDT
with a `Checked:` line and no Claude trailer. No words, pictures or budgets change (2 lines in `languages`, CI `budgets`
green). No private name.
