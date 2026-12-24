// Step 10a, criterion 12: `automata check` names a HUD count's wrong `icon` or `of` in plain words, with its file and
// line, from the shell's own HUD shape.
import { expect, test } from 'bun:test'
import { cpSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { cli, templateGame } from '../../lib/tools.ts'

const testGame = (): string => {
  const dir = mkdtempSync(join(templateGame(), '..', 'test-game-'))
  cpSync(resolve(import.meta.dir, '../../../../shell/tests/fixtures/test-game'), dir, {
    recursive: true,
    filter: (from) => !from.includes('node_modules'),
  })
  return dir
}
const hudFile = 'public/screens/hud.json'

/** The test game with one more HUD item, and the line its `key` is on. */
function withCount(item: Record<string, unknown>, key: string): { dir: string; line: number } {
  const dir = testGame()
  const hud = JSON.parse(readFileSync(join(dir, hudFile), 'utf8')) as { items: unknown[] }
  hud.items.push({ id: 'stars', type: 'count', shows: 'game.score', label: 'stars', where: 'top-right', ...item })
  const text = JSON.stringify(hud, null, 2)
  writeFileSync(join(dir, hudFile), text)
  const rows = text.split('\n')
  const last = rows.findLastIndex((row) => row.includes(`"${key}"`))
  return { dir, line: last + 1 }
}

test('a count with an icon the shell does not draw is named, with the four it does', async () => {
  const { dir, line } = withCount({ icon: 'skull', of: 3 }, 'icon')
  expect((await cli(dir, ['check'])).said).toBe(
    `${hudFile}, line ${line}: "icon" should be "heart", "star", "circle" or "flag", not "skull".`,
  )
})

test('a count whose `of` is under 1 is named, with the least it can be', async () => {
  const { dir, line } = withCount({ icon: 'heart', of: 0 }, 'of')
  expect((await cli(dir, ['check'])).said).toBe(
    `${hudFile}, line ${line}: "of" is 0, but the least it can be is 1. Make it 1 or more.`,
  )
})

test('a right count passes', async () => {
  const { dir } = withCount({ icon: 'flag', of: 3 }, 'icon')
  expect((await cli(dir, ['check'])).said).not.toContain(hudFile)
})

test('G18: check each HUD choice in every listed language at its own line', async () => {
  const { dir, line } = withCount(
    { type: 'text', as: 'words', choices: ['baker', 'missing'], gaps: { title: 'game.score' } },
    'missing',
  )
  writeFileSync(join(dir, 'messages/es.json'), '{}')
  const { said } = await cli(dir, ['check'])
  expect(said).toContain(`${hudFile}, line ${line - 1}: The HUD choice "baker" is missing in "es". Add "baker"`)
  for (const language of ['en', 'es'])
    expect(said).toContain(
      `${hudFile}, line ${line}: The HUD choice "missing" is missing in "${language}". Add "missing"`,
    )
  expect(said).not.toContain('word "game.score"')
})

for (const [key, value] of Object.entries({ gaps: { count: 'game.score' }, choices: ['baker'], icon: 'skull' }))
  test(`G18: check a misplaced or unknown ${key}`, async () => {
    const { dir, line } = withCount({ type: 'text', [key]: value }, key)
    const { said } = await cli(dir, ['check'])
    expect(said).toContain(`${hudFile}, line ${line}:`)
    expect(said).toContain(key === 'icon' ? '"flag"' : 'Use "as": "words"')
  })

for (const type of ['bar', 'icon'])
  test(`G18: check a misplaced picture on a ${type} item`, async () => {
    const { dir, line } = withCount({ type, icon: 'heart' }, 'icon')
    const { said } = await cli(dir, ['check'])
    expect(said).toContain(`${hudFile}, line ${line}:`)
    expect(said).toContain('Move "icon" to a text or count item or remove it.')
  })

test('H4: low needs a total and the closest event comes from the listed catalog', async () => {
  const { dir, line } = withCount({ icon: 'heart', show: { when: ['low'], on: ['heel', 'heal', 'use'] } }, 'heel')
  const path = join(dir, 'public/automata.json')
  const manifest = JSON.parse(readFileSync(path, 'utf8'))
  writeFileSync(path, JSON.stringify({ ...manifest, extensions: ['life'] }))
  const { said } = await cli(dir, ['check'])
  expect(said).toContain('"low" needs a total.')
  expect(said).toContain(`${hudFile}, line ${line}: "show" has no event named "heel". Did you mean "heal"?`)
  expect(said).toContain('no event named "use"')
  expect(said).not.toContain('no event named "heal"')
})

test('H4: the page declares custom HUD names for conditions and events', async () => {
  const { dir } = withCount({ icon: 'star', of: 4, show: { when: ['low', 'fishing'], on: ['fish.caught'] } }, 'show')
  const path = join(dir, 'public/automata.json')
  const manifest = JSON.parse(readFileSync(path, 'utf8'))
  manifest.content.push({ kind: 'page', id: 'page', path: 'config/page.json' })
  writeFileSync(path, JSON.stringify(manifest))
  writeFileSync(
    join(dir, 'public/config/page.json'),
    JSON.stringify({ format: 1, kind: 'page', id: 'page', hudNames: ['fishing', 'fish.caught'] }),
  )
  expect((await cli(dir, ['check'])).said).toContain('All good.')
})

test('H3: check prints each show correction once with a single period', async () => {
  const empty = withCount({ type: 'text', show: {} }, 'show')
  expect((await cli(empty.dir, ['check'])).said.trim()).toBe(
    `${hudFile}, line ${empty.line}: Give "show" a "when" or an "on", or take it out.`,
  )
  const both = withCount({ type: 'bar', temporary: true, show: { on: ['change'] } }, 'show')
  expect((await cli(both.dir, ['check'])).said.trim()).toBe(
    `${hudFile}, line ${both.line}: Use "temporary" or "show", not both.`,
  )
})

test('H4: low in on is an unknown event even without a total', async () => {
  const { dir } = withCount({ type: 'text', show: { on: ['low'] } }, 'low')
  const { said } = await cli(dir, ['check'])
  expect(said).toContain('"show" has no event named "low".')
  expect(said).not.toContain('needs a total')
})
