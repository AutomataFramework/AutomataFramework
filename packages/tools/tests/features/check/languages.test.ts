// Step 7, criterion 7: the README lines on adding one of the shell's six languages, followed on the starter. A game
// lists the language in public/automata.json and writes its own words in messages/<language>.json; the menus' words
// and the letters come with the framework, so nothing else is needed and `automata check` passes.
import { expect, test } from 'bun:test'
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { cli, templateGame } from '../../lib/tools.ts'

const repo = join(import.meta.dir, '../../../../..')
const readme = (pack: string): string => readFileSync(join(repo, 'packages', pack, 'README.md'), 'utf8')

// The starter's one word, "howToPlay", in the two languages the walk adds.
const howToPlay = {
  pt: 'Leve o quadrado branco até o amarelo, três vezes.',
  ja: '白い四角を黄色い四角まで、3回動かそう。',
}

/** The README's two steps, on a fresh starter, for one language; the words file only when asked. */
function addLanguage(language: keyof typeof howToPlay, withWords: boolean): string {
  const dir = templateGame()
  const manifestFile = join(dir, 'public/automata.json')
  const manifest = JSON.parse(readFileSync(manifestFile, 'utf8')) as { languages: string[] }
  writeFileSync(manifestFile, JSON.stringify({ ...manifest, languages: [...manifest.languages, language] }, null, 2))
  if (withWords)
    writeFileSync(join(dir, `messages/${language}.json`), JSON.stringify({ howToPlay: howToPlay[language] }, null, 2))
  return dir
}

test("core's README points to the tools README's section, which it does not repeat", () => {
  const text = readme('core')
  expect(text).toContain('## Adding a language')
  expect(text).toContain('`@automataframework/tools`')
  expect(text).not.toContain('messages/<language>.json')
})

test('the tools README says how a game adds one of the six languages', () => {
  const pack = 'tools'
  const text = readme(pack)
  expect(text).toContain('## Adding a language')
  for (const words of ['public/automata.json', '"languages"', 'messages/<language>.json'])
    expect({ pack, words, said: text.includes(words) }).toEqual({ pack, words, said: true })
  for (const code of ['en', 'es', 'pt', 'ja', 'zh', 'ko'])
    expect({ pack, code, said: text.includes(`\`${code}\``) }).toEqual({ pack, code, said: true })
})

test.each(['pt', 'ja'] as const)('following the README for %s, check passes', async (language) => {
  expect(await cli(addLanguage(language, true), ['check'])).toEqual({
    code: 0,
    said: 'All good. The game is ready to play.',
  })
})

test.each(['pt', 'ja'] as const)('with the %s words file left out, check names the file', async (language) => {
  const result = await cli(addLanguage(language, false), ['check'])
  expect(result.code).toBe(1)
  expect(result.said).toContain(`messages/${language}.json, line 1:`)
})
