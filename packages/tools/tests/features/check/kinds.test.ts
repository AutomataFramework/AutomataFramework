// Step 9, criterion 6: `automata check` checks a game's own files against the kinds it writes, and the shell's files
// against the shell's kinds, with no game code run.
import { expect, test } from 'bun:test'
import { cpSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { firstUid } from '@automataframework/core'
import { cli, mcp, templateGame } from '../../lib/tools.ts'
import { withLevels } from '../../lib/own-content.ts'

const read = (dir: string, file: string): Record<string, unknown> =>
  JSON.parse(readFileSync(join(dir, file), 'utf8')) as Record<string, unknown>
const write = (dir: string, file: string, value: unknown): void =>
  writeFileSync(join(dir, file), typeof value === 'string' ? value : JSON.stringify(value, null, 2))

test('a typo in a level is named with its file and line', async () => {
  const dir = withLevels(templateGame())
  const text = readFileSync(join(dir, 'public/content/level.json'), 'utf8').replace('260', '"far"')
  write(dir, 'public/content/level.json', text)
  const line = text.split('\n').findIndex((row) => row.includes('"far"')) + 1
  expect(await cli(dir, ['check'])).toEqual({
    code: 1,
    said: `public/content/level.json, line ${line}: Thing 1 in "goals" should be a number, not "far". Write it like 260, with no quotes.`,
  })
})

test('a kind of file with no shape written down is named on the line that lists it', async () => {
  const dir = withLevels(templateGame())
  const manifest = read(dir, 'public/automata.json')
  write(dir, 'public/automata.json', { ...manifest, kinds: undefined })
  const line =
    readFileSync(join(dir, 'public/automata.json'), 'utf8')
      .split('\n')
      .findIndex((row) => row.includes('"kind": "level"')) + 1
  const said = (await cli(dir, ['check'])).said
  expect(said).toBe(
    `public/automata.json, line ${line}: "level" files have no shape written down yet. Write one in public/content/kinds/level.json (run automata content to see what it starts with).`,
  )
})

test('a kind file outside content/kinds/ is named with where to move it', async () => {
  const dir = withLevels(templateGame())
  const manifest = read(dir, 'public/automata.json')
  cpSync(join(dir, 'public/content/kinds/level.json'), join(dir, 'public/content/level-kind.json'))
  write(dir, 'public/automata.json', { ...manifest, kinds: { level: 'content/level-kind.json' } })
  expect((await cli(dir, ['check'])).said).toContain(
    'content/level-kind.json is not in content/kinds/. Move it to content/kinds/level-kind.json and list it there.',
  )
})

test("a mistake in the starter's scene file is named with its file and line", async () => {
  const good = readFileSync(join(templateGame(), 'public/content/yard.json'), 'utf8')
  const said = async (from: string, to: string) => {
    const dir = templateGame()
    write(dir, 'public/content/yard.json', good.replace(from, to))
    return (await cli(dir, ['check'])).said
  }
  const line = (part: string) =>
    'public/content/yard.json, line ' + good.slice(0, good.indexOf(part)).split('\n').length
  expect(await said('260', '"far"')).toBe(
    line('260') + ': "x" should be a number, not "far". Write it like 260, with no quotes.',
  )
  expect(await said('coin-2', 'coin')).toBe(
    line('"coin-2"') + ': Two things are called "coin". Give each thing its own id.',
  )
  expect(await said('"position2D"', '"position"')).toContain(line('"position2D"'))
})

const testGame = (): string => {
  const dir = mkdtempSync(join(templateGame(), '..', 'test-game-'))
  cpSync(resolve(import.meta.dir, '../../../../shell/tests/fixtures/test-game'), dir, {
    recursive: true,
    filter: (from) => !from.includes('node_modules'),
  })
  return dir
}

test('the test game passes: no screen, HUD, flow, theme, credits or page file is named', async () => {
  const result = await cli(testGame(), ['check'])
  expect(result.said).not.toMatch(/public\/(screens|config|content)\//)
})

test("automata content gives a screen file its shape, read from the shell, without the game's code", async () => {
  const dir = testGame()
  writeFileSync(join(dir, 'src/game.ts'), 'throw new Error("never run")\n')
  const result = await mcp(dir, 'list_content')
  const files = JSON.parse(result.said.slice(result.said.indexOf('\n[') + 1)) as {
    kind: string
    schema: { properties?: Record<string, unknown>; required?: string[] }
  }[]
  expect(files.find((file) => file.kind === 'screen')?.schema.properties?.['items']).toBeDefined()
  expect(files.find((file) => file.kind === 'level')?.schema.required).toEqual(['stars', 'seconds'])
})

test('a loading tip the game never wrote, and an empty tip list, are named in the page file (row 9-t)', async () => {
  const dir = templateGame()
  const manifest = read(dir, 'public/automata.json') as { content: unknown[] }
  const uid = firstUid('page', 'page')
  manifest.content.push({ id: 'page', uid, kind: 'page', path: 'config/page.json' })
  write(dir, 'public/automata.json', manifest)
  write(dir, 'messages/en.json', { ...read(dir, 'messages/en.json'), tipCorners: 'Try the corners.' })
  const page = (loadingTips: string[]) =>
    write(dir, 'public/config/page.json', { format: 1, id: 'page', uid, kind: 'page', loadingTips })
  page(['tipCorners'])
  expect((await cli(dir, ['check'])).code).toBe(0)
  page(['tipCorners', 'tipNobodyWrote'])
  expect((await cli(dir, ['check'])).said).toBe(
    'public/config/page.json, line 8: The tip "tipNobodyWrote" is not a word the game wrote. Add "tipNobodyWrote" to messages/en.json and every other language.',
  )
  page([])
  expect((await cli(dir, ['check'])).said).toContain('public/config/page.json, line 6: "loadingTips" lists no tips.')
})
