// Step 9 criterion 7: the one port a change comes in by. A good change is the game's new file; a bad one changes
// nothing and gives back its mistakes; before the game's files are in, a change is not taken and says nothing.
import { expect, test } from 'bun:test'
import { content, createContext, loadGame, provide } from '@automataframework/core'
import { contentPort } from '../../../src/features/live/live.ts'

const files: Record<string, string> = {
  'automata.json': JSON.stringify({
    format: 1,
    id: 'made',
    name: 'Made',
    size: [320, 180],
    languages: ['en'],
    start: 'menu',
    content: [{ id: 'tunes', kind: 'tunes', path: 'content/tunes.json' }],
    assets: [],
  }),
  'content/tunes.json': JSON.stringify({ format: 1, id: 'tunes', kind: 'tunes', speed: 4 }),
}
const read = async (path: string): Promise<string> => files[path] ?? Promise.reject(new Error(`${path} is not there.`))

test('a good change is the file the game reads from then on; a bad one changes nothing and names its line', async () => {
  const own = createContext()
  const changeContent = contentPort(own)
  expect((await loadGame(read, own)).ok).toBe(true)
  const good = '{\n  "format": 1,\n  "id": "tunes",\n  "kind": "tunes",\n  "speed": 9\n}\n'
  expect(changeContent('tunes', good)).toBe('ok')
  expect(provide(own, () => content<{ speed: number }>('tunes')).speed).toBe(9)
  const bad = '{\n  "format": 1,\n  "id": "tunes"\n  "kind": "tunes"\n}\n'
  const answer = changeContent('tunes', bad)
  if (answer === 'ok') throw new Error('a file with a comma left out should not be taken')
  expect(answer[0]?.file).toBe('content/tunes.json')
  expect(answer[0]?.line).toBeGreaterThan(1)
  expect(provide(own, () => content<{ speed: number }>('tunes')).speed).toBe(9)
})

test('before the game has its files, a change is not taken and shows no mistake', () => {
  expect(contentPort(createContext())('tunes', '{')).toEqual([])
})
