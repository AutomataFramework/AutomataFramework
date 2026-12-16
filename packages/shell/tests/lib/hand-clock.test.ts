import { expect, test } from 'bun:test'
import { handClock } from './hand-clock.ts'

test('a wait called off by an earlier wait in the same run does not fire', () => {
  const clock = handClock()
  const fired: string[] = []
  const callOffLate = clock.wait(20, () => fired.push('late'))
  clock.wait(10, () => {
    fired.push('early')
    callOffLate()
  })
  clock.run(30)
  expect(fired).toEqual(['early'])
})
