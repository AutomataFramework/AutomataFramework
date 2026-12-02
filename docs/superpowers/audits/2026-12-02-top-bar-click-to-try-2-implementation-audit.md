# Implementation audit 2 of #100: the fixes to the top bar and "Click to try"

- Current task: recheck of the fix diff `e697323..5e0de87` on pull request #100 (lane 2), round 2.
- Last commit: the reviewer's audit 1 (`966df40`, on the pull request as `e697323`); the head examined is `5e0de87`.
- Next step: none for the reviewer. The builder merges once CI on `5e0de87` is green.
- Open decisions: none.

**Verdict: `5e0de87` PASS.** Written 2026-12-02 13:36 UTC. Reviewer: Fable 5.2, medium. Only the fix diff was read.

## What ran on `5e0de87`

| Check | Result |
| --- | --- |
| `pnpm lint` | pass |
| `pnpm typecheck` | pass (284 files, svelte-check 0 errors) |
| `pnpm test` | pass (544 tests; line budgets and feature map included) |
| `top-bar.spec.ts`, computer and small-phone (Chromium) | 13 pass, 5 skipped as written (one profile each) |
| Exploratory walk, real browser, 3 sizes | the same script as round 1; shots and logs in `audits/top-bar-screens-5e0de87/` |
| CI on `5e0de87` | still running when this was written: 13 runs successful, 5 browser pieces in progress. Not part of this verdict |

## The four findings

| # | Finding | Result | Evidence |
| --- | --- | --- | --- |
| 1 | Sideways card showed with "Tap to try" | FIXED | `watchSideways` is held until the press. `small-phone-1-waiting-0.5s.png` and `-2-waiting-3.5s.png` show the dimmed frame and "Tap to try" only; the page holds 1 `h1`, not 2. New small-phone journey passes; the card comes after the tap |
| 2 | A game key pressed the bar button last clicked | FIXED | `mousedown` no longer moves the focus. After a click on Mute, two presses of Space left Mute on and the player jumped (`log.json`, `keys`). New computer journey covers Mute and Full screen, and that Tab still reaches the bar |
| 3 | A pad alone could not press the cover | FIXED | The cover reads the pads each frame and ends when a held button is let go. With the stand-in pad, `waiting` went false and the cover left (`log.json`, `pad`). New pad journey passes |
| 4 | No feature map rows | FIXED | 9 rows under "The page around the game", one per journey in `top-bar.spec.ts`; `tests/feature-map.test.ts` passes |

## Looks apart, again

| Where | First look | Second look | Result |
| --- | --- | --- | --- |
| Waiting under the cover, 3 sizes | tick 0 at 0.5 s | tick 0 at 3.5 s | stays still |
| In play, small phone | Time 6, tick 38 | Time 3, tick 223 | counts down |
| In play, tablet size | Time 6, tick 40 | Time 3, tick 226 | counts down |
| In play, computer | Time 6, tick 37 | Time 3, tick 221 | counts down |

## Notes

- The fix stays in scope: `sideways.ts`, `press-to-start.ts`, `start.ts`, `top-bar.ts`, the spec and `features.md`.
- The nits of audit 1 stand, not blocking. The h1 one is gone with finding 1.
- Tablet in WebKit was not run here (no WebKit in the container); CI runs it.
