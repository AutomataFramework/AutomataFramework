import { expect, test } from 'bun:test'
import { secondOrderCeiling, secondsFromTicks } from '../packages/core/src/index.ts'
import { squashSettings } from '../packages/core/src/feel/squash.ts'
import { meterFill, sliceSeconds, stickReturn } from '../packages/shell/src/lib/response.ts'

const responses = [
  { name: 'meter fill', settings: meterFill, seconds: sliceSeconds },
  { name: 'floating stick return', settings: stickReturn, seconds: sliceSeconds },
  { name: 'shortest squash', settings: squashSettings(1), seconds: secondsFromTicks(1) },
  { name: 'nine-tick squash', settings: squashSettings(9), seconds: secondsFromTicks(1) },
  { name: 'ten-tick squash', settings: squashSettings(10), seconds: secondsFromTicks(1) },
]

for (const { name, settings, seconds } of responses) {
  test(name + ' stays within its frequency ceiling at its run rate', () => {
    expect(settings.frequency).toBeLessThanOrEqual(secondOrderCeiling(settings.dampingRatio, seconds))
  })
}
