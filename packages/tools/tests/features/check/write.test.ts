import { expect, test } from 'bun:test'
import { readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { firstUid } from '@automataframework/core'
import { cli, templateGame } from '../../lib/tools.ts'

const withoutUids = (rows: unknown) => (rows as { uid?: string }[]).map(({ uid: _uid, ...row }) => row)
/** The starter as an earlier version wrote it: format 1, with no uid and no ids for its lines. */
function olderGame(): string {
  const dir = templateGame()
  const edit = (path: string, change: (file: Record<string, unknown>) => object) => {
    const { uid: _uid, ...file } = JSON.parse(readFileSync(join(dir, 'public', path), 'utf8'))
    writeFileSync(join(dir, 'public', path), JSON.stringify({ ...change(file), format: 1 }, null, 2))
  }
  edit('automata.json', (file) => ({ ...file, content: withoutUids(file.content) }))
  edit('screens/menu.json', (file) => {
    const [first, ...rest] = file.items as { id?: string }[]
    const { id: _id, ...text } = first!
    return { ...file, items: [text, ...rest] }
  })
  return dir
}
const bytes = (dir: string) =>
  Object.fromEntries(
    readdirSync(join(dir, 'public'), { recursive: true, encoding: 'utf8' })
      .filter((path) => path.endsWith('.json'))
      .map((path) => [path, readFileSync(join(dir, 'public', path), 'utf8')]),
  )

test('check --write saves older files in the newest format, the same way twice, and then has nothing to save', async () => {
  const [one, two] = [olderGame(), olderGame()]
  const before = bytes(one)
  expect(await cli(one, ['check'])).toEqual({ code: 0, said: 'All good. The game is ready to play.' })
  expect(bytes(one)).toEqual(before)

  const written = await cli(one, ['check', '--write'])
  expect(written).toEqual({
    code: 0,
    said: [
      'Saved public/screens/menu.json in the newest format.',
      'Saved public/automata.json in the newest format.',
      'All good. The game is ready to play.',
    ].join('\n'),
  })
  const menu = JSON.parse(readFileSync(join(one, 'public/screens/menu.json'), 'utf8'))
  expect(menu).toMatchObject({ format: 2, uid: firstUid('screen', 'menu'), items: [{ id: 'text-1' }, {}, {}] })
  await cli(two, ['check', '--write'])
  expect(bytes(two)).toEqual(bytes(one))
  const after = bytes(one)
  expect((await cli(one, ['check', '--write'])).said).toBe('All good. The game is ready to play.')
  expect(bytes(one)).toEqual(after)
})

test('check --write leaves a file with a mistake as it is, and the check names it', async () => {
  const dir = olderGame()
  const path = join(dir, 'public/screens/menu.json')
  writeFileSync(path, '{ "format": 1,')
  const { code, said } = await cli(dir, ['check', '--write'])
  expect(code).toBe(1)
  expect(said).toContain('public/screens/menu.json, line 1')
  expect(readFileSync(path, 'utf8')).toBe('{ "format": 1,')
})
