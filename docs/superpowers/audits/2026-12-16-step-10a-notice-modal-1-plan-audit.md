**42a0de1 PASS**

- Current task: recheck of the S10a-1d plan after the owner's full-screen D1 answer, diff ad4c764..42a0de1.
- Last commit: 0c93d9b (the ad4c764 recheck), on `claude/project-thread-d2w550`; this recheck commits on top of it.
- Next step: none for the auditor. The planner cherry-picks this file (Framework #247).
- Open decisions: none. D1 is answered (owner, 19:59 UTC 12-16, "Flashing-lights warning too").

# Plan audit: step 10a unit S10a-1d, the notice as a modal (round 1)

Auditor: Opus 5.5, medium, 2026-12-16T18:53Z. Lane 2 plan (`packages/shell/`). Read: the spec
`docs/superpowers/specs/2026-12-16-step-10a-notice-modal-design.md` at fc23841; the brief
`/mnt/project-files/step-10a-build/brief-notice-modal.md`; the mockup page, `shoot.cjs`, `run-all.cjs` and all 36
`shots/*.json` plus the pictures `box-es2l-1-notice` and `computer-en-2-menu`; core's `stateMachine` on
`claude/project-thread-bni398` (#242); on `main` (1be9107 and ac782a1, same shell): `parts.ts`, `Dialog.svelte`,
`Popups.svelte`, `startup.ts`, `start.ts`, `tests/parts.ts`, the six message files, `fixture.ts`, journey
"20 (E2, I1)" in `small-screens.spec.ts`; #242's diff of `parts.ts`, `start.ts` and `tests/parts.ts`.
Graphify (index de83a0f, behind main): `parts.ts`'s dependents match the spec's Reaches. Ran
`bun scripts/check-line-budgets.ts` on ac782a1: pieces 381/450, host 427/450, start 699/700 (the spec's numbers).

## What holds

- **Mockup is the real card.** `Dialog.svelte` draws the body only `{#if dialog.body}`, so a dialog with a title and
  one `main` button is exactly what `shoot.cjs` made by removing `p.text` from the flashing-lights card. Words in the
  spec's table match the mockup's (en "This game may run slowly on this device" / "OK", es "El juego puede ir lento en
  este aparato" / "Vale"). `ok` and `mayRunSlowly` are free names in all six files.
- **Never in play.** `runSteps` runs before `session.newGame()` and `navigator.show()` in `start.ts`, and the stage
  (so `rendererName()`) exists before it: a last start-up step after `askFlashing` cannot show in play. Matches the
  mockup's "after the flashing-lights warning".
- **The stack.** `stateMachine`'s `push`/`pop` (pop never leaves the bottom `none`) fit the design. Walked the rules:
  question over notice -> `none, notice, question`, answer pops back to the same notice; notice asked under a question
  waits and is pushed after the pop; same-level modals queue. Callers of `ask`/`answer`/`escape` (start, navigate,
  languages, startup, host, make-host, Shell, Dialog, `followBack`'s depth) keep their meaning.
- **Budgets.** pieces about 381 + 45 - 8 + 4 = 422 of 450 (plus #242's `clock.ts`, still under); host 441 of 450;
  start net -3 (it is 700/700 after #242's one line, so the net must stay at or below zero: it does).
- Criteria are observable, the four edge cases are covered, patterns are named, YAGNI levels (only two) are right.

## Findings

### I1

UNIT: criteria 5, 6 and 10 and "Boundaries" (journey "20 (E2, I1)"). TAG: Important. REQUIREMENT: build's "a change
does not quietly edit its own check"; criterion 10 "none is deleted, skipped or loosened"; the brief's "journey 20
(E2, I1) drops its filter".
REASON: the spec says two things about the same journey that cannot both hold.
EVIDENCE: "20 (E2, I1)" (`small-screens.spec.ts` lines 597-640) checks the notice *as a pop-up* beside the menu,
Settings and pause in the thin sides, six languages, with `knownGap` skipping "the notice covers" Back in Settings at
Bigger text 2 in the 212 px box. Criterion 5 says this journey "becomes" the card check, criterion 6 deletes
`knownGap`; criterion 10 says every journey that used the notice as a pop-up keeps every assertion with a stand-in
pop-up; Boundaries says the stand-in pop-up still covers Back there. Read one way, the pop-up thin-side checks (I1 of
Gauntlet E2) are dropped; read the other, the stand-in run fails without the filter.
EXPECTED: one stated outcome per check. For example: the card's thin-side check is new (criteria 5 and 6, no filter),
and "20 (E2, I1)"'s pop-up checks move to the stand-in pop-up with `knownGap` kept, named as the offered queue row's
gap; or the planner names another split. Either way no pop-up assertion silently goes.
FIX: spec only (criteria 5, 6, 10 and the Boundaries bullet).

### I2

UNIT: criterion 11 (pictures beside the mockup). TAG: Important. REQUIREMENT: owner's standing rule of 2026-12-16
18:22 UTC, any difference from an approved mockup blocks a merge, checked board by board.
REASON: the spec pins only part of the mockup.
EVIDENCE: the mockup has 72 boards: 6 sizes x 6 looks (en, es, en2, es2, en2l, es2l; `run-all.cjs`) x 2 steps (the
card, and "After OK" the menu). Criterion 11 names the card at "English and Spanish at Normal and at Bigger text 2
with the letters" (24 boards): Bigger text 2 without the letters (en2, es2, 12 card boards) and all 36 "After OK"
boards are not pinned. Those "After OK" boards carry approved behaviour: the computer's ring on "New game" after Enter
(`computer-*.json` `after.focus`), the menu whole and uncovered in the 212 px and Site boxes.
EXPECTED: criterion 11 names every board: both steps, all six sizes, all six looks, each read beside its mockup board,
with the card and button boxes within 4 px of `shots/*.json` and the "After OK" focus matching `after.focus`.
FIX: spec only (criterion 11; the plan's task 6 shoots the same 72).

## Nits

- N1: criterion 11's boxes are read from `/mnt/project-files/...`, outside the repo. Copying the 36 `shots/*.json`
  into a test fixture lets a program judge the 4 px rule ("a check is a test that fails by itself").
- N2: criterion 9 moves `Popups.svelte` off its frame loop. #243's hold in play (pop-ups wait, held, while they would
  meet a control or HUD chip, re-checked as those move) depends on that loop today: name #243's journey among
  criterion 10's kept checks, so the observers are shown to catch a control moving under a pop-up.
- N3: the Files table counts are `main` before #242; after it `start` is 700/700 and `pieces` holds `clock.ts`. The
  spec already says count first; just a reminder that `start.ts`'s change must not be net positive.

## Recheck at ad4c764

Old line 1: `**fc23841 FAIL: 2 important**`. Read only `git diff fc23841 ad4c764` (the spec, plus the live-state file's
commit line), 2026-12-16T18:55Z.

- **I1: fixed.** Criteria 5 and 6 are now a new journey, "S10a-1d: the card is whole", with no filter. Criterion 10
  lists "20 (E2, I1)" among the pop-up journeys, and its `knownGap` stays exactly as it is, on the stand-in pop-up.
  The Boundaries bullet says the same and names the gap as the offered queue row. No pop-up assertion goes. The only
  lines removed are criterion 9's two-frame waits.
- **I2: fixed.** Criterion 11 names all 72 boards (six sizes by six looks by two steps), read beside the mockup, with
  any difference blocking. A journey holds the 36 measured card and button boxes within 4 px, the button's words,
  `listHides`/`cardHides` 0, and the "after OK" screen and `after.focus`. Plan task 6 shoots the same 72.
- **N1** (shots json in `packages/shell/tests/fixtures/notice-modal/`, listed under the Files table), **N2** (#243's
  four "10c-d I1" cases, checked on `main` ac782a1: one `popupCases` loop of four in `small-screens.spec.ts`) and
  **N3** (`start.ts` adds no line after #242): all taken.

Nothing new found in the fix diff.

## Recheck at 42a0de1

Old line 1: `**ad4c764 PASS**`. The owner changed the design after that PASS (19:47 UTC: a full-screen page shown once
at the start; card 19:59 UTC: "Flashing-lights warning too"). Read only `git diff ad4c764 42a0de1` of the spec, plus
the redrawn mockup (`index.html`, `full/` and `flash/`), 2026-12-16T20:29Z.

- **The mockup is pinned board by board.** `index.html` shows three boards per size and look (`flash` 1-notice,
  `full` 1-notice, `full` 2-menu): 6 sizes x 6 looks x 3 = 108, the number criterion 11 names. All 72 measurement
  files hold what criterion 11 asks of them. A script over them found: `card` equals `shell` in all 72, the button is
  inside the box and at least 44 px tall, `listHides` and `cardHides` are 0, and `after.screen` is `menu`.
  `wordsHide` is over 6 in exactly eight files, all `flash`: `box-en2l`, `box-es2l` and all six `siteBox` looks. That matches criterion 11's "the warning's eight short-box files". Looked at
  `flash/box-en2l` (the fade on the last line, button whole) and `full/phoneS-es` (one line, one button, edge to edge).
- **The design holds.** `full` is one optional field on `Dialog`. The words wrapper is `display: contents` outside a
  full dialog, and a journey holds the language question's boxes unchanged, so no other question's picture moves.
  Only `askFlashing` and the new notice ask `full`. The Boundaries bullet replaces "no new look" with exactly this
  one. The outcome, the criteria (5 now covers the warning, 11 covers 108 boards) and the Files table agree with each
  other and with the mockup.
- **Budgets.** On `main`: pieces 381 + about 55 = about 436, plus #242's `clock.ts` (10): about 446 of 450. Root
  343 + 2 + #242's 2 = 347 of 350. Host 427 + 15 = 442 of 450. Tight but under, and the spec says to split rather
  than raise.

Nits (none blocks):

- N4: `page.spec.ts` also meets the flashing-lights warning (lines 131-174, 442-477, 674), by role and name only, so
  it should hold. Name it beside `menus-help` and `controls-banner` in the Boundaries bullet.
- N5: in the eight short boxes, the warning's words scroll by touch and the wheel only. A keys or pad player there
  (the 212 px example box is also shown on computers) reaches OK but cannot scroll to the last words. That is no
  worse than today (`padScroll` scrolls `.view .items` only, never a dialog). The planner lists it as a call the
  owner may overrule; keep it on the owner list at the slice's end.
- N6: `pieces` will be about 446 of 450 after #242. Count first; if `Dialog.svelte`'s `full` classes push it over,
  split, as the spec says.
