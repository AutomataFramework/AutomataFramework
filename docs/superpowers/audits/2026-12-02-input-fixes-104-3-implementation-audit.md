# Implementation audit 3: input fixes, pull request #104 (recheck of `b78a9c7..61a7214`)

- Current task: recheck of #104's last commit, `61a7214`, by the reviewer of audits 1 and 2 (Fable 5.2, medium).
- Last commit: this audit file only, on `claude/project-thread-8z8pnk`.
- Next step: the builder fixes the one Important finding and messages this reviewer, who rechecks only the fix.
- Open decisions: none.

**Verdict: `61a7214` FAIL: 1 important.** The give-back fix is right. The new words on the Move row do not fit in
Spanish: they spill out of the row at all three sizes, and on a small phone the last way is cut off.

Only `b78a9c7..61a7214` was read: 13 files, +169 −8, of which 6 are the regenerated words and 1 is audit 2.

## What was checked at `61a7214`

| Check | Result |
| --- | --- |
| `pnpm test` | 553 pass, 0 fail |
| The give-back, read and by its new unit step (Jump to ←, then →, then J) | every arrow goes back; the loop ends, since a place set to its own key never moves again and no key is given twice |
| The Move row after a swap, measured in English at 1280 by 720, 360 by 640, 810 by 1080 | fits: the chip stays in its row, nothing scrolls |
| The same in Spanish | does not fit (finding 1) |
| Lint, typecheck, journeys, CI | not run again here: the verdict fails on the measure |

## Findings

### 1. Important: in Spanish the Move row's words spill out of the row, and on a small phone they are cut off

UNIT: the Move row of the controls screen (`List.svelte`, the `key` class in `theme/classes.ts`, `stickKeys` in
`messages/es.json`).
REQUIREMENT: `REVIEW.md` standing rules: every game default holds, English and Spanish; measure at the 3 sizes of
the device matrix. This commit added the words.
REASON: the chip never shrinks or wraps (`flex-none`), and the Spanish words are wider than the row.
EVIDENCE: Jump given ←, language Spanish, the row reads "Izquierda Space, derecha →, arriba ↑, abajo ↓".
Measured, chip's right edge against its row's right edge: computer 903 against 891 (12 px out); tablet size 608
against 599 (9 px out); small phone 416 against 341, on a screen 360 wide, so "abajo ↓" cannot be read
(`r3-small-phone-es.png`: the row ends at "arriba ↑, a"). English fits at all three. Bigger text was not measured
and can only be wider.
EXPECTED: the whole of the words inside the row, at the 3 sizes, in both languages, at every Bigger text step.
FIX: let a stick's chip shrink and wrap its words inside the row (or show its four ways on two lines), and add a
measure to a journey: after the swap, in Spanish, at the largest text step, the chip's box is inside its row and
neither scrolls. Files: `List.svelte`, `theme/classes.ts`, one journey; `messages/*.json` only if the words change.

### Nits (never block)

- "Space" is not put into Spanish on a key cap ("Espacio"). It was so before this change (`keyName`).

## Closed from audit 2

- Nit 1 (the give-back was one pass): fixed, with a unit step that fails without it by the builder's account.
- Nit 2 (which key walks which way): answered by the new words, which is what finding 1 is about.
- Nit 4 (the stale pull request body): the builder says it is refreshed; not read again here.

Pictures: `/mnt/project-files/audits/input-fixes-104-screens/review-9143a27/r3-*.png`.
