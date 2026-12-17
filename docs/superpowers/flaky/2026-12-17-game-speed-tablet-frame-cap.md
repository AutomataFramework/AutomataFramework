# Game speed on a tablet with late frames

On main at `9b6d3c20`, [run 49977855662, job 154051621640](https://github.com/AutomataFramework/AutomataFramework/actions/runs/49977855662/job/154051621640)
(browser 3 of 10), the tablet advanced 79 ticks at 50% speed. The test required at least 81.

The test counted three seconds on Playwright's clock. The game loop counts at most 100 ms per frame
before applying game speed. Late frames can therefore put a correctly paced game below the old minimum.

## Reproduction on tablet WebKit

After the speed check, start a temporary `requestAnimationFrame` callback that busy-waits for 150 ms
using `performance.now()` and schedules itself again. Run
`pnpm test:browser packages/shell/tests/journeys/game-speed.spec.ts --project=tablet --grep '%, play runs'`.

At 50%, the old `page.waitForTimeout(3000)` check counted 58 ticks and failed. A separate frame observer
recorded 20 complete intervals spanning 3,026 ms. The loop advanced exactly 60 ticks over those intervals,
as expected for 2,000 ms of capped time at 30 ticks per second.

## Fix

Each speed case uses its own 120-second round so the six-second fixture cannot end during the check.
Starting with the first frame that advances play, the test sums up to 100 ms per frame for three seconds.
It requires at least half the nominal tick count in capped time and checks that play stays within two ticks
of the total at the selected speed.

With the same delay, the fixed test counted 60 of 60 expected ticks at 50% and 120 of 120 at 100%.
Without the delay it counted 90 and 180 ticks respectively. Both checks passed in both runs.
