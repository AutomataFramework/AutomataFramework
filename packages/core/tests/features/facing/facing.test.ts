import { expect, test } from 'bun:test'
import { testRenderer } from '../../../../../tests/lib/renderer.ts'
import { testSimulation } from '../../../../../tests/lib/simulation.ts'
import { createSimulationHost, faceFrom, hashState, restartSimulation, takeFacing } from '../../../src/index.ts'

test('a host gives its latest facing once without changing the state hash', () => {
  using own = createSimulationHost()
  using other = createSimulationHost()
  const simulation = testSimulation(own)
  const before = hashState(simulation)
  const position2D = { x: 6, y: -3 }
  faceFrom(own, { position2D, degrees: 20 })
  faceFrom(own, { position2D, degrees: 45 })
  position2D.x = 12
  expect(hashState(simulation)).toBe(before)
  expect(takeFacing(other)).toBeUndefined()
  expect(takeFacing(own)).toEqual({ position2D: { x: 6, y: -3 }, degrees: 45 })
  expect(takeFacing(own)).toBeUndefined()
  expect(hashState(simulation)).toBe(before)
})

test('renderer facing belongs to its host and expires when the run restarts', async () => {
  using own = createSimulationHost()
  using renderer = await testRenderer(own)
  const simulation = testSimulation(own)
  const facing = { position2D: { x: 1, y: 4 }, degrees: -90 }
  faceFrom(renderer, facing)
  expect(takeFacing(own)).toEqual(facing)
  faceFrom(renderer, facing)
  restartSimulation(simulation, { players: 1, seed: 2 })
  expect(takeFacing(own)).toBeUndefined()
})
