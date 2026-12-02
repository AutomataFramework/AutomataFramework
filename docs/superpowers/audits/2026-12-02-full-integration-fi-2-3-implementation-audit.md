Current task: review of pull request #94 (FI-2), round 3: the recheck of I3 and the live walk.
Last commit: 0c60137 (the head examined), 2026-12-02T10:12Z.
Next step: none for the reviewer; the builder queues the merge.
Open decisions: none.

# FI-2 implementation audit, round 3

Pull request #94, head `0c60137`, against `main` at `efa7d9d`. Reviewer: Fable 5.2, medium (the same reviewer as
rounds 1 and 2). Read: only what changed since `9b9a080`.

**Verdict: `0c60137 PASS`.**

## What changed since 9b9a080

- `71657d2`, the fix for I3: `buildStarter` builds into `resolve(to)`, with a comment that says why, and
  `tests/scripts/preview.test.ts` gains a test that gives a folder relative to where it runs. Two files, 10 lines added
  and 3 removed. Nothing else.
- `38193bf`, this reviewer's audit files for rounds 1 and 2, and `0c60137`, the merge that brings them in. `0c60137`
  differs from `38193bf` only in the two files of the fix.
- Every commit is authored and committed by McThayDT.

## I3: fixed

| Check, at 0c60137 | Result |
| --- | --- |
| `bun test tests/scripts/preview.test.ts` | 18 pass, the relative-folder test among them |
| The workflow's own line from the repo's root, `node scripts/preview.ts build preview/dist` | leaves `preview/dist/starter` with `assets`, `content`, `automata.json` and `index.html` (at `9b9a080` there was no such folder) |
| Check runs on `0c60137` | all 20 ended in success (`gate`, `browser 1` to `6 of 6`, `test`, `lint`, `typecheck`, `build`, `budgets`, `preview` and the rest) |
| The preview comment | "Built from `0c60137`", with both links |
| Merge state | `clean` |

## The live walk, on the preview built from 0c60137

`https://pr-94-automata-framework-preview.ruken-beta.workers.dev/starter/`, driven in Chromium by real clicks, a held
pointer and keys, on the small phone (360 by 640), the tablet (810 by 1080, touch) and the computer (1280 by 720). 12
shots for each size; play and pause each looked at twice, 3 s apart, with every number read at both.

| | small phone | tablet | computer |
| --- | --- | --- | --- |
| Menu, then New game | plays | plays | plays |
| Play at 0.5 s and 3.5 s, standing still | same state | same state | same state |
| Hold on the yellow square | reached 1, the square jumps to (260, 140) | same | same |
| Pause (twice, 3 s apart) | same state | same state | same state |
| Reload, Continue | loaded hash equals saved; reached 1; goal at (260, 140) | same | same |
| Reach 2 and 3 | win | win | win |
| One primary button on menu, pause and win | yes | yes | yes |
| Controls overlapping | only P1 (the pop-up, pre-existing) | none | none |
| Sideways scroll, page errors | none | none | none |

The tablet here is Chromium at the iPad's size; CI's tablet profile is WebKit and its browser pieces are green. The
iPad walk stays "assumed to pass, not tested".

Shots: project files, `audits/fi-2-screens/live-0c60137/`.

## Still open, none blocking

- N1 (Nit): nothing on the play screen or the menu says what to do.
- N3 (Nit): `## Reaches` leaves out `tests/no-content.test.ts` and `scripts/check-line-budgets.ts`.
- P1 (Pre-existing, shell): on a 360 by 640 phone the "no graphics card" pop-up's close button overlaps the pause
  button; it goes with N11 in the queue.

## Lesson (for `REVIEW.md`, through the slice's rule-change pull request)

ACCEPTED: a preview job printed "Built … into preview/dist/starter" and went green while the folder did not exist,
because its test called the builder with an absolute folder and CI calls it with a relative one. DERIVED: test a
script with the exact arguments its workflow passes, and open a new link live before calling it checked. TRIGGER: a
diff that touches `scripts/preview.ts` or adds a link to the preview. LOOK FOR: the live link answering 200, read after
the push.
