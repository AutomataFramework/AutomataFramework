import { expect, test } from 'bun:test'
import { secondOrderCeiling, secondsFromTicks } from '../packages/core/src/index.ts'
import { squashSettings } from '../packages/core/src/feel/squash.ts'
import { eyes, eyeSeconds, headGaze, expression, gaitIntent } from '../packages/characters/src/gait/responses.ts'

const responses = [
  { name: 'eyes', settings: eyes, seconds: eyeSeconds },
  { name: 'headGaze', settings: headGaze, seconds: secondsFromTicks(1) },
  { name: 'expression', settings: expression, seconds: secondsFromTicks(1) },
  { name: 'gaitIntent', settings: gaitIntent, seconds: secondsFromTicks(1) },
  { name: 'shortest squash', settings: squashSettings(1), seconds: secondsFromTicks(1) },
  { name: 'nine-tick squash', settings: squashSettings(9), seconds: secondsFromTicks(1) },
  { name: 'ten-tick squash', settings: squashSettings(10), seconds: secondsFromTicks(1) },
]

for (const { name, settings, seconds } of responses) {
  test(name + ' stays within its frequency ceiling at its run rate', () => {
    expect(settings.frequency).toBeLessThanOrEqual(secondOrderCeiling(settings.dampingRatio, seconds))
  })
}
