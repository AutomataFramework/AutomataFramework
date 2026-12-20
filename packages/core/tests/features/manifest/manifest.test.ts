import { expect, test } from 'bun:test'
import { loadGame } from '../../../src/index.ts'

test('E5: a game without extensions loads an empty list', async () => {
  const result = await loadGame(async () =>
    JSON.stringify({
      format: 1,
      id: 'game',
      name: 'Game',
      size: [1, 1],
      languages: ['en'],
      start: 'play',
      content: [],
      assets: [],
    }),
  )
  expect(result).toMatchObject({ ok: true, value: { manifest: { extensions: [] } } })
})
