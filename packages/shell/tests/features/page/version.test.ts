import { expect, test } from 'bun:test'
import { watchVersion } from '../../../src/features/page/version.ts'

test('a changed automata.json says a new version is ready, once; a check that fails says nothing', async () => {
  let served = '{"a":1}'
  let fails = false
  const ticks: (() => void)[] = []
  const watch = watchVersion({
    first: '{"a":1}',
    read: () => (fails ? Promise.reject(new Error('offline')) : Promise.resolve(served)),
    every: (run) => void ticks.push(run),
  })
  let told = 0
  watch.ready.subscribe((ready) => (told += ready ? 1 : 0))
  await watch.check()
  expect(watch.ready.get()).toBe(false)
  fails = true
  await watch.check()
  expect(watch.ready.get()).toBe(false)
  fails = false
  served = '{"a":2}'
  ticks[0]?.()
  await Promise.resolve()
  await watch.check()
  expect(watch.ready.get()).toBe(true)
  await watch.check()
  expect(told).toBe(1)
})
