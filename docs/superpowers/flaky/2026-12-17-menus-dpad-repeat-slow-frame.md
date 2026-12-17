# Menu d-pad repeats on a slow tablet frame

On main at `5d636c1c17caf2483d2ad8c39f3dcf9d170d3815`,
[run 49981262262, job 154062689870](https://github.com/AutomataFramework/AutomataFramework/actions/runs/49981262262/job/154062689870)
failed in the tablet d-pad hold in `menus.spec.ts:212`. The error was `a repeat 813, 65, 64, 460, 56`.
The test required every repeat after the initial wait to take less than 200 ms.

The shell checks held arrows and the d-pad once per animation frame. After a slow frame, `createRepeater`
fires once and starts the next 50 ms interval at that frame. It never sends a burst to catch up.
The old check treated a pause between frames as a missed repeat. CI recorded only focus times.

## Reproduction on tablet WebKit

After the fourth focus move, a temporary zero-delay timer blocked the page for 450 ms with a
`performance.now()` loop. With that delay, running
`pnpm test:browser packages/shell/tests/journeys/menus.spec.ts --project=tablet --grep 'holding the d-pad'`
failed before the fix with `a repeat 800, 65, 50, 451, 66`. The same delay passed after the fix.
The focus gaps were 802, 49, 50, 451, and 66 ms. A single 451 ms frame overlapped the 451 ms gap.

## Fix

The test records focus moves and animation frames until release, then keeps watching focus for stray moves.
It requires the initial wait and at least four repeat intervals. Each interval uses the longest frame
that overlaps it. For frames up to 50 ms, the wait must still be at least 780 ms and under 1,000 ms.
Repeats must still be at least 40 ms and under 200 ms. Longer frames raise only the upper limits
to the frame duration plus 150 ms for a repeat, plus another 800 ms for the initial wait.

With the stall removed and `repeatEveryMs` temporarily set to 250,
`pnpm test:browser packages/shell/tests/journeys/menus.spec.ts --project=tablet --project=computer --grep 'holding the d-pad|holding an arrow'`
rejected 249 ms on the tablet d-pad, 250 ms on the computer arrow, and 252 ms on the computer d-pad.
All three failures required less than 200 ms. The tablet skips the keyboard case.

## Local checks

- `pnpm install --frozen-lockfile`
- `pnpm lint`, `pnpm knip`, `pnpm typecheck`, `pnpm test`, and `pnpm build`
- `bun scripts/check-line-budgets.ts`
- `pnpm test:browser packages/shell/tests/journeys/menus.spec.ts --project=computer --project=tablet --repeat-each=3`
- `pnpm test:browser packages/shell/tests/journeys/menus.spec.ts --project=small-phone`
- `git diff --check` and `git diff --cached --check`

All 1,480 unit tests passed. The three computer and tablet runs had 48 passes and six skips.
The small phone had seven passes and two skips. The touch profiles skip the two keyboard-only cases.
