import { expect, test } from 'bun:test'
import { readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { firstUid } from '@automataframework/core'
import { asWritten, templateGame } from '../../lib/tools.ts'

const withoutUids = (rows: unknown) => (rows as { uid?: string }[]).map(({ uid: _uid, ...row }) => row)
/** The starter as an earlier version wrote it: format 1, with no uid and no ids for its lines. */
function olderGame(dir = templateGame()): string {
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

const ready = { code: 0, said: 'All good. The game is ready to play.' }
/** The starter with every file in the standard form. */
async function savedGame(dir = templateGame()): Promise<string> {
  await asWritten(dir, ['check', '--write'])
  return dir
}
const notStandard = (path: string, line: number) =>
  `public/${path}, line ${line}: This file is not in the standard form. Run \`automata check --write\` to save it that way.`

test('check --write saves older files in the newest format, the same way twice, and then has nothing to save', async () => {
  const [one, two] = [olderGame(await savedGame()), olderGame(await savedGame())]
  const before = bytes(one)
  expect(await asWritten(one, ['check'])).toEqual({
    code: 1,
    said: [notStandard('automata.json', 2), notStandard('screens/menu.json', 2)].join('\n'),
  })
  expect(bytes(one)).toEqual(before)

  const written = await asWritten(one, ['check', '--write'])
  expect(written).toEqual({
    code: 0,
    said: [
      'Saved public/automata.json in the standard form.',
      'Saved public/screens/menu.json in the standard form.',
      'All good. The game is ready to play.',
    ].join('\n'),
  })
  const menu = JSON.parse(readFileSync(join(one, 'public/screens/menu.json'), 'utf8'))
  expect(menu).toMatchObject({ format: 2, uid: firstUid('screen', 'menu'), items: [{ id: 'text-1' }, {}, {}] })
  await asWritten(two, ['check', '--write'])
  expect(bytes(two)).toEqual(bytes(one))
  const after = bytes(one)
  expect(await asWritten(one, ['check', '--write'])).toEqual(ready)
  expect(bytes(one)).toEqual(after)
})

test('check --write leaves a file with a mistake as it is, and the check names it', async () => {
  const dir = olderGame()
  const path = join(dir, 'public/screens/menu.json')
  writeFileSync(path, '{ "format": 1,')
  const { code, said } = await asWritten(dir, ['check', '--write'])
  expect(code).toBe(1)
  expect(said).toContain('public/screens/menu.json, line 1')
  expect(readFileSync(path, 'utf8')).toBe('{ "format": 1,')
})

test('check names the first line that is not in the standard form, and --write saves only that file', async () => {
  const dir = await savedGame()
  const path = join(dir, 'public/config/controls.json')
  const saved = bytes(dir)
  const standard = readFileSync(path, 'utf8')
  const lines = standard.split('\n')
  writeFileSync(path, lines.with(4, lines[4]!.replace('": ', '":   ')).join('\n'))
  expect(await asWritten(dir, ['check'])).toEqual({ code: 1, said: notStandard('config/controls.json', 5) })
  expect(await asWritten(dir, ['check', '--write'])).toEqual({
    code: 0,
    said: 'Saved public/config/controls.json in the standard form.\n' + ready.said,
  })
  expect(bytes(dir)).toEqual(saved)
})

test('one changed field is one changed line, and Windows line ends from Git are not a change', async () => {
  const dir = await savedGame()
  const path = join(dir, 'public/content/yard.json')
  const before = readFileSync(path, 'utf8')
  const yard = JSON.parse(before)
  yard.objects[0].position2D.x += 1
  writeFileSync(path, JSON.stringify(yard))
  await asWritten(dir, ['check', '--write'])
  const after = readFileSync(path, 'utf8').split('\n')
  expect(after.filter((line, index) => line !== before.split('\n')[index])).toHaveLength(1)

  const windows = after.join('\r\n')
  writeFileSync(path, windows)
  expect(await asWritten(dir, ['check', '--write'])).toEqual(ready)
  expect(readFileSync(path, 'utf8')).toBe(windows)
})

test('check names the last line of a file that lacks only its last line end, or has one too many', async () => {
  const dir = await savedGame()
  const path = join(dir, 'public/config/controls.json')
  const standard = readFileSync(path, 'utf8')
  const last = standard.trimEnd().split('\n').length
  writeFileSync(path, standard.trimEnd())
  expect(await asWritten(dir, ['check'])).toEqual({ code: 1, said: notStandard('config/controls.json', last) })
  writeFileSync(path, standard + '\n')
  expect(await asWritten(dir, ['check'])).toEqual({ code: 1, said: notStandard('config/controls.json', last + 1) })
  await asWritten(dir, ['check', '--write'])
  expect(readFileSync(path, 'utf8')).toBe(standard)
})
