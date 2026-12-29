import { expect, test } from 'bun:test'
import { secondOrderCeiling, secondsFromTicks } from '../packages/core/src/index.ts'
import { squashSettings } from '../packages/core/src/feel/squash.ts'

import { movement3D } from '../packages/physics/src/world/movement.ts'
import { movement2D } from '../packages/physics/src/world-2d/movement.ts'
import { steeringResponse } from '../packages/physics/src/capsule/steer.ts'

const spatial = movement3D({}).movement
const seconds = secondsFromTicks(1)
const responses = [
  ...[movement2D({}), movement3D({})].flatMap(({ kind, movement }) => [
    { name: kind + ' ground steering', settings: steeringResponse(movement, true), seconds },
    { name: kind + ' air steering', settings: steeringResponse(movement, false), seconds },
  ]),
  {
    name: 'capsule turn',
    settings: { frequency: spatial.turnFrequency, dampingRatio: spatial.turnDampingRatio },
    seconds,
  },
  {
    name: 'capsule lean',
    settings: { frequency: spatial.leanFrequency, dampingRatio: spatial.leanDampingRatio },
    seconds,
  },
  { name: 'shortest squash', settings: squashSettings(1), seconds: secondsFromTicks(1) },
  { name: 'nine-tick squash', settings: squashSettings(9), seconds: secondsFromTicks(1) },
  { name: 'ten-tick squash', settings: squashSettings(10), seconds: secondsFromTicks(1) },
]

for (const { name, settings, seconds: interval } of responses) {
  test(name + ' stays within its frequency ceiling at its run rate', () => {
    expect(settings.frequency).toBeLessThanOrEqual(secondOrderCeiling(settings.dampingRatio, interval))
  })
}
