# Implementation audit 4: input fixes, pull request #104 (recheck of `61a7214..339bbdf`)

- Current task: recheck of #104's wrap fix, `339bbdf`, by the reviewer of audits 1 to 3 (Fable 5.2, medium).
- Last commit: this audit file only, on `claude/project-thread-8z8pnk`.
- Next step: the verdict is posted for the head; if this file is brought onto the branch, it is posted again for
  that head; then merge.
- Open decisions: none.

**Verdict: `339bbdf` PASS.** Audit 3's one Important finding is closed: a swapped stick's words now shrink and wrap
inside their row, in English and Spanish, at the three sizes and at the biggest text.

Only `61a7214..339bbdf` was read: 4 files, +39 −1, audit 3 aside (`features.md`, `List.svelte`, `theme/classes.ts`,
`inputs.spec.ts`).

## What was checked at `339bbdf`

| Check | Result |
| --- | --- |
| `pnpm lint` | pass |
| `pnpm typecheck` | pass (286 files, svelte-check 0 errors) |
| `pnpm test` | 553 pass, 0 fail (the feature map test among them) |
| Playwright `inputs`, `access`, `settings`, `top-bar` on computer and small-phone | 50 pass, 12 skipped by profile |
| The new fit journey (Spanish, biggest text, after a swap) | passes on computer and small-phone |
| Line budgets | shell 5267 of 5300 |
| Merges with `main` (`d053a6d`) | clean (`git merge-tree`) |
| CI on `339bbdf`, read at 14:32 UTC | 17 of 18 check runs success, "browser 5 of 6" still running |
| Tablet (WebKit) | not run here; CI runs it |
| Real iPad and real gamepad | assumed to pass, not tested |

## Audit 3's finding

1. **In Spanish the Move row's words spill out of the row:** closed. The stick's chip has its own class
   (`stickKeys`: it may shrink, and its words wrap), used only when the row shows the long words; the plain
   "Arrows" chip keeps the old class.

This reviewer's own measure, 24 probes: computer 1280 by 720, small phone 360 by 640, tablet size 810 by 1080
(Chromium); English and Spanish; text size 0 and 2; after the swap (Jump given ←) and plain. In every one the chip
is inside its row, the label is inside its row, the label and the chip do not touch, no two rows overlap, and
neither the row nor the page scrolls sideways. The plain "Arrows" / "Flechas" chip is the size it was (121 by 44 on
the computer, 94 by 44 on the small phone). The worst case, looked at: small phone, Spanish, biggest text, the
words wrap onto three lines inside the row and all four ways can be read.

## Changed tests, read first

- `inputs.spec.ts`: one journey added ("after a swap, move's keys fit inside their row in Spanish at the biggest
  text"). No earlier assertion was changed or removed. It has its row in `docs/superpowers/features.md`.

## Nits (never block)

- The pull request body's line budget count (5263 of 5300) is 4 behind the measure (5267).
- "Space" is not put into Spanish on a key cap ("Espacio"). It was so before this pull request (`keyName`).

Pictures: `/mnt/project-files/audits/input-fixes-104-screens/review-9143a27/r4-*.png`.
