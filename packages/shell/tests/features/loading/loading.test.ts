import { expect, test } from 'bun:test'
import { createLoading, pickTip } from '../../../src/features/loading/loading.ts'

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

// Step 9 criterion 10: one tip from the game's list, at random each time the screen shows.
test('the tip picked is one of the list, and each one can come up', () => {
  const names = ['tipEdges', 'tipPause', 'tipJump']
  const picked = new Set([0, 0.34, 0.67, 0.99].map((roll) => pickTip(names, () => roll)))
  expect([...picked].toSorted()).toEqual(names.toSorted())
  for (let roll = 0; roll < 1; roll += 0.05) expect(names).toContain(pickTip(names, () => roll) ?? '')
})

test('no list, or an empty one, gives no tip', () => {
  expect(pickTip(undefined)).toBeUndefined()
  expect(pickTip([])).toBeUndefined()
})

test('the screen leaves as soon as the game is ready: a tip set or not, finishing is not held back', () => {
  const withTip = createLoading()
  withTip.tip.set('Stars near the edges are worth the trip.')
  withTip.finish()
  expect(withTip.progress.get()).toBe(1)
  const without = createLoading()
  without.finish()
  expect(without.progress.get()).toBe(1)
  expect(without.tip.get()).toBe('')
})
