import { expect, test } from 'bun:test'
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { firstUid } from '@automataframework/core'
import { asWritten, cli, templateGame } from '../../lib/tools.ts'

const ready = { code: 0, said: 'All good. The game is ready to play.' }
const notes = (id: string, texts: object) => ({ format: 1, id, kind: 'messageNotes', texts })
function write(dir: string, path: string, file: object | string): string {
  mkdirSync(dirname(join(dir, path)), { recursive: true })
  writeFileSync(join(dir, path), typeof file === 'string' ? file : JSON.stringify(file, null, 2))
  return dir
}
const known = { howToPlay: { context: 'The goal, on the menu' } }

test('notes beside a language file, and alone in a folder, are no language and no area', async () => {
  const dir = write(templateGame(), 'messages/notes.json', notes('notes', known))
  write(dir, 'messages/shop/notes.json', notes('shop/notes', {}))
  expect(await cli(dir, ['check'])).toEqual(ready)
})

test('a game whose messages folder holds only notes is not asked for words', async () => {
  const dir = write(templateGame(), 'messages/notes.json', notes('notes', {}))
  rmSync(join(dir, 'messages/en.json'))
  const { said } = await cli(dir, ['check'])
  expect(said).not.toContain('The words for "en" are missing')
  expect(said).toContain('It names the word "howToPlay"')
})

test('check names a note for a text that no language has', async () => {
  const dir = write(templateGame(), 'messages/notes.json', notes('notes', { ...known, howToPlays: {}, sell: {} }))
  expect(await cli(dir, ['check'])).toEqual({
    code: 1,
    said: [
      'messages/notes.json, line 9: The note "howToPlays" is unused, because no language has a text with that name. Did you mean "howToPlay"?',
      'messages/notes.json, line 10: The note "sell" is unused, because no language has a text with that name. Take the note out, or add the text to the language files.',
    ].join('\n'),
  })
})

test('check names a mistake inside a notes file on its line', async () => {
  const dir = write(templateGame(), 'messages/notes.json', '{\n  "format": 1,')
  expect((await cli(dir, ['check'])).said).toMatch(/^messages\/notes\.json, line 2: The notes are not plain JSON\./)
  write(dir, 'messages/notes.json', notes('notes', { howToPlay: { meaning: 'A goal' } }))
  expect((await cli(dir, ['check'])).said).toMatch(/^messages\/notes\.json, line 7: "meaning" is not something/)
  write(dir, 'messages/notes.json', notes('shop/notes', known))
  expect((await cli(dir, ['check'])).said).toBe(
    'messages/notes.json, line 3: The id "shop/notes" does not say where the notes are. Make it "notes".',
  )
})

test('check --write gives notes their uid and the standard form, and leaves the language files alone', async () => {
  const dir = write(templateGame(), 'messages/notes.json', JSON.stringify(notes('notes', known)))
  const words = write(dir, 'messages/en.json', '{"howToPlay":"Walk."}')
  await asWritten(dir, ['check', '--write'])
  const saved = readFileSync(join(dir, 'messages/notes.json'), 'utf8')
  expect(JSON.parse(saved)).toEqual({ ...notes('notes', known), uid: firstUid('messageNotes', 'notes') })
  expect(readFileSync(join(words, 'messages/en.json'), 'utf8')).toBe('{"howToPlay":"Walk."}')
  expect(await asWritten(dir, ['check'])).toEqual(ready)
  write(dir, 'messages/notes.json', saved.trimEnd())
  const last = saved.trimEnd().split('\n').length
  expect((await asWritten(dir, ['check'])).said).toStartWith(
    `messages/notes.json, line ${last}: This file is not in the`,
  )
})
