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

const copied = notes('notes', known)
test.each([
  ['the id of another place', copied, 'The id "notes" does not say where the notes are. Make it "shop/notes".'],
  [
    'another kind',
    { ...copied, id: 'shop/notes', kind: 'messages' },
    '"kind" should be "messageNotes", not "messages".',
  ],
  ['a later format', { ...copied, id: 'shop/notes', format: 2 }, 'messages/shop/notes.json has format 2.'],
])('check --write leaves notes with %s as they are, and the check names only that', async (_name, file, problem) => {
  const dir = templateGame()
  await asWritten(dir, ['check', '--write'])
  const text = JSON.stringify(file)
  write(dir, 'messages/shop/notes.json', text)
  const written = await asWritten(dir, ['check', '--write'])
  expect(written.code).toBe(1)
  expect(written.said).toStartWith('messages/shop/notes.json, line 1: ' + problem)
  expect(written.said.split('\n')).toHaveLength(1)
  expect(await asWritten(dir, ['check'])).toEqual(written)
  expect(readFileSync(join(dir, 'messages/shop/notes.json'), 'utf8')).toBe(text)
})

test('a line such as "$schema" in a language file is no text that a note can be for', async () => {
  const dir = write(templateGame(), 'messages/en.json', { $schema: 'https://example.com', howToPlay: 'Walk.' })
  write(dir, 'messages/notes.json', notes('notes', { $schema: {}, $schemas: {} }))
  const { said } = await cli(dir, ['check'])
  expect(said).toContain('The note "$schema" is unused')
  expect(said).toContain('The note "$schemas" is unused')
  expect(said).not.toContain('Did you mean')
})

test('no note is called unused while a language file cannot be read', async () => {
  const dir = write(templateGame(), 'messages/notes.json', notes('notes', { sell: {} }))
  const manifest = JSON.parse(readFileSync(join(dir, 'public/automata.json'), 'utf8'))
  write(dir, 'public/automata.json', { ...manifest, languages: ['en', 'es'] })
  const { said } = await cli(dir, ['check'])
  expect(said).toContain('The words for "es" are missing or are not plain JSON.')
  expect(said).not.toContain('is unused')
  write(dir, 'messages/es.json', 'null')
  expect((await cli(dir, ['check'])).said).not.toContain('is unused')
  write(dir, 'messages/es.json', { howToPlay: 'Camina.' })
  expect((await cli(dir, ['check'])).said).toContain('The note "sell" is unused')
})

test('check names a text that has a note in two files', async () => {
  const dir = write(templateGame(), 'messages/notes.json', notes('notes', { howToPlay: { plurals: 'count' } }))
  write(dir, 'messages/shop/notes.json', notes('shop/notes', { howToPlay: { plurals: 'coins' } }))
  expect(await cli(dir, ['check'])).toEqual({
    code: 1,
    said: 'messages/shop/notes.json, line 6: The text "howToPlay" also has a note in messages/notes.json, and only one can hold. Keep one of them.',
  })
})

function shop(en: object, fr: object) {
  const dir = templateGame()
  const manifest = JSON.parse(readFileSync(join(dir, 'public/automata.json'), 'utf8'))
  write(dir, 'public/automata.json', { ...manifest, languages: ['en', 'fr'] })
  write(dir, 'messages/fr.json', { howToPlay: 'Jouer.' })
  write(dir, 'messages/shop/en.json', en)
  write(dir, 'messages/shop/fr.json', fr)
  return dir
}

test('check compares missing texts and placeholders in both directions, including variants', async () => {
  const dir = shop({ buy: 'Buy {item}', sell: 'Sell' }, { buy: [{ match: { other: 'Acheter {name}' } }], pay: 'Payer' })
  const { code, said } = await cli(dir, ['check'])
  expect(code).toBe(1)
  expect(said).toContain('messages/shop/fr.json, line 1: The word "sell" is missing.')
  expect(said).toContain('messages/shop/en.json, line 1: The word "pay" is missing.')
  expect(said).toContain('"buy" in "fr" is missing {item}')
  expect(said).toContain('"buy" in "en" is missing {name}')
})

test('check accepts French many and reports a missing or unknown plural category by language', async () => {
  const en = { coins: [{ match: { 'count=one': 'One coin', 'count=other': '{count} coins' } }] }
  const fr = { one: 'Une pièce', other: '{count} pièces' }
  const dir = shop(en, { coins: [{ match: { ...fr, many: '{count} pièces' } }] })
  write(dir, 'messages/shop/notes.json', notes('shop/notes', { coins: { plurals: 'count' } }))
  expect(await cli(dir, ['check'])).toEqual(ready)
  write(dir, 'messages/shop/fr.json', { coins: [{ match: fr }] })
  expect(await cli(dir, ['check'])).toEqual(ready)
  write(dir, 'messages/shop/fr.json', { coins: [{ match: { one: fr.one, others: fr.other } }] })
  const { code, said } = await cli(dir, ['check'])
  expect(code).toBe(1)
  expect(said).toContain('"coins" in "fr" needs the plural category "other"')
  expect(said).toContain('"coins" in "fr" has an invalid plural category "others"')
  write(dir, 'messages/shop/fr.json', { coins: '{count} pièces' })
  expect((await cli(dir, ['check'])).said).toContain('"coins" in "fr" needs the plural category "one"')
})
