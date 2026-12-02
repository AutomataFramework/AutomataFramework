import { expect, test } from 'bun:test'
import { createLoading } from '../../../src/features/loading/loading.ts'

const manifest = JSON.stringify({
  content: [{ path: 'a.json' }, { path: 'b.json' }],
  assets: [{ path: 'one.png' }, { path: 'two.wav' }, { path: 'three.woff2' }],
})

test('the share loaded counts every file the game lists, once the list is read, and never goes back', async () => {
  const loading = createLoading()
  const seen: number[] = []
  loading.progress.subscribe((share) => seen.push(share))
  const read = loading.track((path: string) => Promise.resolve(path === 'automata.json' ? manifest : '{}'))
  await read('automata.json')
  // The list itself is one of six files.
  expect(loading.progress.get()).toBeCloseTo(1 / 6)
  await read('a.json')
  await read('b.json')
  loading.done('one.png')
  expect(loading.progress.get()).toBeCloseTo(4 / 6)
  loading.done('one.png')
  expect(loading.progress.get()).toBeCloseTo(4 / 6)
  loading.finish()
  expect(loading.progress.get()).toBe(1)
  expect(seen.toSorted((a, b) => a - b)).toEqual(seen)
})

test('a file that cannot be read still counts as done, so the bar never sticks', async () => {
  const loading = createLoading()
  const read = loading.track((path: string) =>
    path === 'automata.json' ? Promise.resolve(manifest) : Promise.reject(new Error('gone')),
  )
  await read('automata.json')
  await read('a.json').catch(() => {})
  expect(loading.progress.get()).toBeCloseTo(2 / 6)
})

test('a list that is not JSON leaves the bar at the start until the game is ready', async () => {
  const loading = createLoading()
  const read = loading.track(() => Promise.resolve('not json'))
  await read('automata.json')
  expect(loading.progress.get()).toBe(0)
})
