# Implementation audit 2: input fixes, pull request #104 (recheck of the fixes)

- Current task: recheck of #104's fix diff `da77e9a..b78a9c7`, by the reviewer of audit 1 (Fable 5.2, medium).
- Last commit: this audit file only, on `claude/project-thread-8z8pnk`.
- Next step: the builder brings this file onto the branch; the verdict is posted again for that head; then merge.
- Open decisions: none that block. The owner may want to look at the controls screen after a swap (Nit 2).

**Verdict: `b78a9c7` PASS.** Both Important findings of audit 1 are closed, and the design change that came with
them (a clash swaps, the owner's call as the commit message and the builder's note give it; this reviewer did not
read the card itself) is built the same way for keys, the pad and the mouse.

Only the fix diff was read: 9 files, +116 −52, the audit file aside.

## What was checked at `b78a9c7`

| Check | Result |
| --- | --- |
| `pnpm lint` | pass |
| `pnpm typecheck` | pass (286 files, svelte-check 0 errors) |
| `pnpm test` | 553 pass, 0 fail (the feature map test among them) |
| Playwright `inputs`, `access`, `settings` on computer and small-phone | 35 pass, 7 skipped by profile |
| Line budgets | shell 5252 of 5300 |
| Merges with `main` (`89d9d9e`) | clean (`git merge-tree`) |
| CI on `b78a9c7` | 16 of 18 check runs success, 2 browser pieces still running when read |
| Tablet (WebKit) | not run here; CI runs it |
| Real iPad and real gamepad | assumed to pass, not tested |

## Audit 1's findings

1. **Conflict with `main`:** closed in audit 1 at `da77e9a`. Still merges cleanly.
2. **An arrow a button took and then left is nobody's:** closed. Jump given ←, then J: `bindKey` gives
   `move: [ArrowLeft, ArrowRight, ArrowUp, ArrowDown]`, `jump: [KeyJ]` (unit, and this reviewer's probe). The journey
   walks it: Space walks left after the swap, ← walks left again once Jump is on J, and the screen reads "Arrows"
   again. The case with no key to swap (a button that had none) leaves the place empty and gets the arrow back
   later (unit).
3. **Feature map rows:** closed. Both journeys have a row, and the feature map test passes with them.

Audit 1's nit on the default argument is fixed too: `bindKey`'s last argument is required.

## The swap, probed

| Steps | Kept keys | Judged |
| --- | --- | --- |
| Jump to ← | move `[Space, →, ↑, ↓]`, jump `[←]` | a swap, every way to walk keeps a key |
| Then Fire (F) to ← | jump `[F]`, fire `[←]`, move unchanged | a swap between two buttons |
| Then Fire to X | move back on the four arrows | the arrow goes back |
| Jump to ←, then Fire to Space | move `[F, →, ↑, ↓]`, fire `[Space]` | a swap with the stick's new key |
| Jump to the key it has | nothing moves | right |
| A stick on W A S D, Jump to A, then to J | move `[Space, D, W, S]`, then back to `[A, D, W, S]` | the defaults are read, not assumed |
| Pad: Jump to a button Run has first of two | run `[button:0, button:5]`, jump `[button:7]` | a swap in place |
| Kept settings after a reload | the same | kept |

The controls screen after a swap, measured at 1280 by 720, 360 by 640 and 810 by 1080: the Move row reads
"Space → ↑ ↓", its label and its key chip do not touch (gaps of 233, 114 and 180 px), the chip's words fit, and
the page does not scroll. Pictures: `/mnt/project-files/audits/input-fixes-104-screens/review-9143a27/r2-*.png`.

## Changed tests, read first

- `remap.test.ts`: "a remap puts the action on the new key alone, takes that key from the other action" became the
  swap case (the other button now gets the old key). The owner's call explains it, and the commit message names it.
  The old mouse assertion (an action with no click of its own takes one, the other loses it) is kept as it was.
- `inputs.spec.ts`: the pad journey's name lost its inner quotes so the map test can read it; the remap journey
  grew. Nothing was loosened: every earlier assertion is still there.

## Nits (never block)

1. The give-back is one pass over a list made before it starts. Jump to ←, then to →, then to J ends with
   move `[Space, →, ↑, ↓]`: ← is nobody's while Space still walks left. No way to walk is lost and the screen says
   what is true, so it is only untidy. Looping until nothing changes would settle it.
2. "Space → ↑ ↓" does not say which way each key walks (the order is left, right, up, down). It is a new state of
   the controls screen, so the owner should see it once: `r2-small-phone-controls-after-swap.png`.
3. A button with no input of its own that takes another button's leaves that one with none (pad: Fire with no
   button takes A, Jump shows "–"). The player can give Jump a button again; the doc comment says so.
4. The pull request body, read at 14:15 UTC with head `b78a9c7`, still describes the empty-place design: its fix
   text and fourth criterion, "Screens: none change" (the controls screen now changes after a swap), "No test
   removed or loosened" with no word on the changed `remap.test.ts` case, 549 tests and a 5000 line budget. The
   review rule wants a changed test named in the body with why. It is a body edit, with no new commit, and it is
   to be done before the merge is queued.

## Pre-existing

Row 3-k (Enter held on a menu button is a game press) is in the queue, as audit 1 asked.
