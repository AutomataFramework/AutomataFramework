import { expect, test } from 'bun:test'
import { createSimulationHost, motionLevel, setMotion } from '../../../src/index.ts'

test('CAM-22 motion belongs to the selected game context', () => {
  const other = createSimulationHost()
  const first = createSimulationHost()
  expect(motionLevel(first)).toBe(0)
  setMotion(1, first)
  setMotion(2, other)
  expect(motionLevel(other)).toBe(2)
  expect(motionLevel(first)).toBe(1)
})
