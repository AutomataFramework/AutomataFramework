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
  hud.items.push({ type: 'count', shows: 'game.score', label: 'stars', where: 'top-right', ...item })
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
