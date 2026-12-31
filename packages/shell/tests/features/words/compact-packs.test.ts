import { expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { packFromValues } from '../../../src/words/built-in.ts'
import { compactShellMessages } from '../../../src/words/compact-packs.ts'

const plugin = compactShellMessages()
const source = (language: string) => `@automataframework/shell/messages/${language}.json`

test.each(['en', 'es', 'pt', 'ja', 'zh', 'ko'])('%s keeps every message in file order', async (language) => {
  const file = join(import.meta.dir, '../../../messages', language + '.json')
  const original = Object.entries<string>(JSON.parse(readFileSync(file, 'utf8')))
  const imported: Record<string, string> = (await import(source(language))).default
  expect(Object.entries(imported)).toEqual(original)
  const messages = original.filter(([key]) => key !== '$schema')
  expect(Object.entries(packFromValues(imported))).toEqual(messages)
  if (language === 'en') return

  const importer = language === 'es' ? '/src/words/built-in.ts' : 'C:\\src\\words\\files.ts'
  const id = plugin.resolveId(source(language), importer)
  expect(id).toBe('\0automata-shell-pack:' + language)
  const code = plugin.load(id!)!
  const values: string[] = JSON.parse(code.slice('export default '.length))
  expect(Array.isArray(values)).toBe(true)
  expect(Object.entries(packFromValues(values))).toEqual(messages)
})

test('the build follows English order even when the translation file is reordered', () => {
  const packs = compactShellMessages((language) =>
    language === 'en' ? { first: 'one', second: 'two' } : { second: 'dos', first: 'uno' },
  )
  expect(packs.load('\0automata-shell-pack:es')).toBe('export default ["uno","dos"]')
})

test('one build reads English once for all five translations', () => {
  let englishReads = 0
  const packs = compactShellMessages((language) => {
    if (language === 'en') englishReads++
    return { $schema: null, start: language }
  })
  for (const language of ['es', 'pt', 'ja', 'zh', 'ko'])
    expect(packs.load('\0automata-shell-pack:' + language)).toBe('export default ["' + language + '"]')
  expect(englishReads).toBe(1)
})

test('a non-string English message names the pack and key', () => {
  const packs = compactShellMessages((language) => ({ start: language === 'en' ? null : 'Inicio' }))
  expect(() => packs.load('\0automata-shell-pack:es')).toThrow(/en\.json.*start.*string/)
})

test('a non-string translation names the pack and key', () => {
  const packs = compactShellMessages((language) => ({ start: language === 'en' ? 'Start' : 42 }))
  expect(() => packs.load('\0automata-shell-pack:es')).toThrow(/es\.json.*start.*string/)
})

test('a missing or extra message names the pack and key', () => {
  const english = { start: 'Start' }
  const load = (pack: Record<string, string>) =>
    compactShellMessages((language) => (language === 'en' ? english : pack)).load('\0automata-shell-pack:es')
  expect(() => load({})).toThrow(/es\.json.*missing.*start/)
  expect(() => load({ start: 'Inicio', end: 'Fin' })).toThrow(/es\.json.*extra.*end/)
  expect(() => load({ end: 'Fin' })).toThrow(/es\.json.*missing.*start/)
})

test('an ordinary pack without metadata passes through unchanged', () => {
  const messages = { start: 'Start' }
  expect(packFromValues(messages)).toBe(messages)
})

test('a truncated array cannot silently drop messages', () => {
  expect(() => packFromValues([])).toThrow(/Expected .* messages, received 0/)
})

test('only the shell’s translated pack imports are compacted', () => {
  for (const importer of [undefined, '/game/main.ts', 'C:\\game\\files.ts', '/src/words/plugin.ts'])
    expect(plugin.resolveId(source('es'), importer)).toBeUndefined()
  for (const id of [source('en'), source('fr'), source('es') + '?raw', './es.json'])
    expect(plugin.resolveId(id, '/src/words/built-in.ts')).toBeUndefined()
  expect(plugin.load(source('pt'))).toBeUndefined()
})
