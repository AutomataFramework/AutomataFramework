Task: recheck of the fix on AutomataFramework #106 (menus: hold to repeat), lane 2.
Last commit: 07f894a examined (fix diff 1dad61b..07f894a), 2026-12-02.
Next step: none for the reviewer. The merge waits on the owner's line budget card and green CI.
Open decisions: none of the reviewer's.

# Implementation audit 2: menu hold to repeat (#106), the fix

**07f894a PASS**

Read only the fix diff, 1dad61b..07f894a.

## Finding 1 (Important): fixed

- `repeat.ts` gains `restart`, `pad.ts` gains `rest`; `navigate.ts` calls it in `show()` as each screen opens and
  each frame in play. `Shell.svelte` starts a held arrow's wait again when the view changes. The fix stayed inside
  the files named, plus `Shell.svelte` for the keys' side of the same rule.
- Program: `pnpm test` at 07f894a, 561 pass, 1 fail (`check-line-budgets`, shell 5378 of 5300, the owner's card).
  New tests: `repeat.test.ts` "starting the wait again ...", `remap.test.ts` "a direction held into a new screen,
  or in play ...", journey `menus.spec.ts` "a stick held while walking does not run the focus off Resume ...".
- Driven on the preview built from 07f894a, 1280×720, stand-in pad: left stick held 1.5 s in play, Start. The
  pause screen took the focus on Resume at 10966 ms; the next move came at 11766 ms, 800 ms later, then every
  50 to 66 ms. At 1dad61b the first move came 11 ms after the pause.

## Nits

- 2, feature map: six rows added, one per journey; `tests/feature-map.test.ts` passes inside `pnpm test`.
- 3, Command and an arrow: an arrow pressed with Command, Control or Option is not held, and Command's key up lets
  go of everything. Read only; not tried on a Mac.
- 4, right stick: scrolls only when the pad's `mapping` is `standard`; a unit test covers a pad without it.

## Not checked

- CI at 07f894a was still running when this was written (lint, preview, plan and rules green; `budgets` red for
  the line budget). The journeys were not run again here; the builder's run and CI stand for them.
- The live-state file is still in the branch and goes before the merge.
