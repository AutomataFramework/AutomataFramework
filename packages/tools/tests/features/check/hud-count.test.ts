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

test('a count with an icon the shell does not draw is named, with the three it does', async () => {
  const { dir, line } = withCount({ icon: 'skull', of: 3 }, 'icon')
  expect((await cli(dir, ['check'])).said).toBe(
    `${hudFile}, line ${line}: "icon" should be "heart", "star" or "circle", not "skull".`,
  )
})

test('a count whose `of` is under 1 is named, with the least it can be', async () => {
  const { dir, line } = withCount({ icon: 'heart', of: 0 }, 'of')
  expect((await cli(dir, ['check'])).said).toBe(
    `${hudFile}, line ${line}: "of" is 0, but the least it can be is 1. Make it 1 or more.`,
  )
})

test('a right count passes', async () => {
  const { dir } = withCount({ icon: 'star', of: 3 }, 'icon')
  expect((await cli(dir, ['check'])).said).not.toContain(hudFile)
})
