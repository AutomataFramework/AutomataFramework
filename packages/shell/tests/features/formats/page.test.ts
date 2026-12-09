import { expect, test } from 'bun:test'
import { loadGame } from '@automataframework/core'
import { defineShellKinds, pauseWhenAway } from '../../../src/features/formats/formats.ts'

/** A game whose one content file is a page file holding `page`. */
const withPage = (page: Record<string, unknown>) => {
  const files: Record<string, string> = {
    'automata.json': JSON.stringify({
      format: 1,
      id: 'framed',
      name: 'Framed',
      size: [320, 180],
      languages: ['en'],
      start: 'menu',
      content: [{ id: 'page', kind: 'page', path: 'config/page.json' }],
      assets: [],
    }),
    'config/page.json': JSON.stringify({ format: 1, id: 'page', kind: 'page', ...page }, null, 2),
  }
  return async (path: string) => {
    const text = files[path]
    if (text === undefined) throw new Error('missing')
    return text
  }
}

test('a page file may ask for the controls banner with "controlsBanner": true', async () => {
  defineShellKinds()
  expect((await loadGame(withPage({ controlsBanner: true }))).ok).toBe(true)
  expect((await loadGame(withPage({ controlsBanner: false }))).ok).toBe(true)
  expect((await loadGame(withPage({}))).ok).toBe(true)
})

test('"controlsBanner": "yes" is named with its file and line', async () => {
  defineShellKinds()
  const loaded = await loadGame(withPage({ controlsBanner: 'yes' }))
  if (loaded.ok) throw new Error('a page file with "controlsBanner": "yes" should not load')
  const [problem] = loaded.problems
  expect(problem?.file).toBe('config/page.json')
  expect(problem?.line).toBe(5)
})

test('a page file may turn pausing when the window is left off with "pauseWhenAway": false, and it is on unless so', async () => {
  defineShellKinds()
  const pages = [{ pauseWhenAway: false }, { pauseWhenAway: true }, {}]
  const loaded = await Promise.all(pages.map((page) => loadGame(withPage(page))))
  expect(loaded.map((one) => one.ok)).toEqual([true, true, true])
  expect(pauseWhenAway({})).toBe(true)
  expect(pauseWhenAway({ pauseWhenAway: true })).toBe(true)
  expect(pauseWhenAway({ pauseWhenAway: false })).toBe(false)
})

test('"pauseWhenAway": "no" is named with its file and line', async () => {
  defineShellKinds()
  const loaded = await loadGame(withPage({ pauseWhenAway: 'no' }))
  if (loaded.ok) throw new Error('a page file with "pauseWhenAway": "no" should not load')
  const [problem] = loaded.problems
  expect(problem?.file).toBe('config/page.json')
  expect(problem?.line).toBe(5)
})
