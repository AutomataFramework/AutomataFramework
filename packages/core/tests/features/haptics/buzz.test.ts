import { testSimulation } from '../../../../../tests/lib/simulation.ts'
import { expect, test } from 'bun:test'
import { buzz } from '../../../src/index.ts'
import { takeBuzzes } from '../../../src/feedback-requests/buzz.ts'

test('buzz only queues how long to buzz, whole milliseconds from 1 to 1000, with a limit so a replay cannot fill memory', () => {
  const simulation = testSimulation()
  takeBuzzes(simulation)
  buzz(simulation, 40)
  buzz(simulation, 0)
  buzz(simulation, 5000)
  buzz(simulation, 12.6)
  expect(takeBuzzes(simulation)).toEqual([40, 1000, 13])
  expect(takeBuzzes(simulation)).toEqual([])
  for (let i = 0; i < 10_000; i += 1) buzz(simulation, 10)
  expect(takeBuzzes(simulation).length).toBeLessThanOrEqual(64)
})
