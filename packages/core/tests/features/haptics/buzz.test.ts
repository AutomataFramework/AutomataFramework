import { expect, test } from 'bun:test'
import { buzz } from '../../../src/index.ts'
import { takeBuzzes } from '../../../src/features/haptics/buzz.ts'

test('buzz only queues how long to buzz, whole milliseconds from 1 to 1000, with a limit so a replay cannot fill memory', () => {
  takeBuzzes()
  buzz(40)
  buzz(0)
  buzz(5000)
  buzz(12.6)
  expect(takeBuzzes()).toEqual([40, 1000, 13])
  expect(takeBuzzes()).toEqual([])
  for (let i = 0; i < 10_000; i += 1) buzz(10)
  expect(takeBuzzes().length).toBeLessThanOrEqual(64)
})
