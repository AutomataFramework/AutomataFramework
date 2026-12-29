import { expect, test } from 'bun:test'
import { secondOrderCeiling, secondsFromTicks } from '../packages/core/src/index.ts'
import { followSettings } from '../packages/2d/src/camera/follow.ts'
import { squashSettings } from '../packages/core/src/feel/squash.ts'

const responses = [
  ...[2, 4, 5.5].map((ticks) => ({
    name: ticks + '-tick 2D camera follow',
    settings: followSettings(ticks),
    seconds: secondsFromTicks(1),
  })),
  { name: 'shortest squash', settings: squashSettings(1), seconds: secondsFromTicks(1) },
  { name: 'nine-tick squash', settings: squashSettings(9), seconds: secondsFromTicks(1) },
  { name: 'ten-tick squash', settings: squashSettings(10), seconds: secondsFromTicks(1) },
]

for (const { name, settings, seconds } of responses) {
  test(name + ' stays within its frequency ceiling at its run rate', () => {
    expect(settings.frequency).toBeLessThanOrEqual(secondOrderCeiling(settings.dampingRatio, seconds))
  })
}
