import { expect, test } from 'bun:test'
import { popup, takePopups } from '../../../src/index.ts'

test('popup only queues a message name, once per name between reads, with a limit so a replay cannot fill memory', () => {
  takePopups()
  popup('foundKey')
  popup('foundKey')
  popup('doorOpen')
  expect(takePopups()).toEqual(['foundKey', 'doorOpen'])
  expect(takePopups()).toEqual([])
  for (let i = 0; i < 10_000; i += 1) popup(`w${i}`)
  expect(takePopups().length).toBeLessThanOrEqual(16)
})
