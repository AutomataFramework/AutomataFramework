// The starter keeps the default folders. A listed file can move anywhere in the content root.
import { expect, test } from 'bun:test'
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { folderFor, layoutProblems } from './layout.ts'
import { cli, templateGame } from '../../lib/tools.ts'

const read = (file: string): { content: { id: string; kind: string; path: string }[] } =>
  JSON.parse(readFileSync(file, 'utf8')) as { content: { id: string; kind: string; path: string }[] }

test('controls, the page and the look are config; screens, the flow and the HUD are screens; the rest is content', () => {
  expect(['controls', 'page', 'theme'].map(folderFor)).toEqual(['config', 'config', 'config'])
  expect(['screen', 'flow', 'hud'].map(folderFor)).toEqual(['screens', 'screens', 'screens'])
  expect(['level', 'episodes', 'credits', 'a-kind-of-its-own'].map(folderFor)).toEqual([
    'content',
    'content',
    'content',
    'content',
  ])
})

test('a file in the wrong folder is named with its line in automata.json and where it goes', () => {
  const text = [
    '{',
    '  "content": [',
    '    { "id": "menu", "kind": "screen", "path": "screens/menu.json" },',
    '    { "id": "controls", "kind": "controls", "path": "screens/controls.json" },',
    '    { "id": "level", "kind": "level", "path": "content/levels/one.json" }',
    '  ]',
    '}',
  ].join('\n')
  expect(layoutProblems(text, JSON.parse(text).content)).toEqual([
    {
      file: 'public/automata.json',
      line: 4,
      message: '"controls" is a controls file in screens/, which holds only what the player sees.',
      fix: 'Move it to public/config/controls.json and write "config/controls.json" as its path.',
    },
  ])
})

test('check identifies a copy even when the manifest lists the new path', async () => {
  const dir = templateGame()
  const manifest = join(dir, 'public/automata.json')
  const text = readFileSync(manifest, 'utf8').replace('"config/controls.json"', '"screens/controls.json"')
  await Bun.write(manifest, text)
  await Bun.write(join(dir, 'public/screens/controls.json'), readFileSync(join(dir, 'public/config/controls.json')))
  const result = await cli(dir, ['check'])
  expect(result.code).toBe(1)
  expect(result.said).toContain('uid-twice')
  expect(result.said).toContain('config/controls.json')
  expect(result.said).toContain('screens/controls.json')
})

test('the starter and the test game keep every file in its folder', () => {
  const root = join(import.meta.dir, '../../../..')
  for (const file of [
    'create-automata/template/public/automata.json',
    'shell/tests/fixtures/test-game/public/automata.json',
  ]) {
    const text = readFileSync(join(root, file), 'utf8')
    expect(layoutProblems(text, read(join(root, file)).content)).toEqual([])
  }
})

test('check takes a controls file with layouts, and names a layout that changes an action the file does not have', async () => {
  const dir = templateGame()
  const path = join(dir, 'public/config/controls.json')
  const controls = JSON.parse(readFileSync(path, 'utf8')) as Record<string, unknown>
  const layouts = [
    { id: 'normal' },
    { id: 'letters', label: 'arrows', keys: { move: ['KeyA', 'KeyD', 'KeyW', 'KeyS'] } },
  ]
  await Bun.write(path, JSON.stringify({ ...controls, layouts }))
  expect((await cli(dir, ['check'])).code).toBe(0)
  await Bun.write(
    path,
    JSON.stringify({ ...controls, layouts: [...layouts, { id: 'fly', label: 'arrows', keys: { fly: ['KeyF'] } }] }),
  )
  const result = await cli(dir, ['check'])
  expect(result.code).toBe(1)
  expect(result.said).toContain('there is no action "fly" in this file')
})

test('B65: check accepts a listed Select in screens and in content', async () => {
  await Promise.all(
    ['screens', 'content'].map(async (folder) => {
      const dir = templateGame()
      const path = join(dir, 'public/automata.json')
      const manifest = read(path)
      const entry = { kind: 'select', id: 'pack', path: folder + '/pack.json' }
      manifest.content.push(entry, { id: 'items', kind: 'items', path: 'content/items.json' })
      writeFileSync(
        join(dir, 'public/content/items.json'),
        JSON.stringify({ format: 1, id: 'items', kind: 'items', kinds: [], items: [] }),
      )
      writeFileSync(path, JSON.stringify({ ...manifest, extensions: ['items'] }))
      writeFileSync(
        join(dir, 'public', entry.path),
        JSON.stringify({
          format: 1,
          id: 'pack',
          kind: 'select',
          tabs: [{ type: 'inventory', id: 'inventory', items: 'items' }],
        }),
      )
      const result = await cli(dir, ['check'])
      expect(result.code, result.said).toBe(0)
    }),
  )
})

test('check names each malformed uid even on a single manifest line', async () => {
  const dir = templateGame()
  const file = join(dir, 'public/automata.json')
  const game = JSON.parse(readFileSync(file, 'utf8'))
  game.content[0].uid = 'bad'
  game.content[1].uid = 123
  writeFileSync(file, JSON.stringify(game))
  const { code, said } = await cli(dir, ['check'])
  expect(code).toBe(1)
  expect(said).toMatch(/public\/automata.json, line 1: .*uid.*yard.*content\/yard.json.*uid:\/\//)
  expect(said).toMatch(/public\/automata.json, line 1: .*uid.*controls.*config\/controls.json/)
})

test('check names the content file and id of a malformed uid', async () => {
  const dir = templateGame()
  const file = join(dir, 'public/content/yard.json')
  const yard = JSON.parse(readFileSync(file, 'utf8'))
  writeFileSync(file, JSON.stringify({ ...yard, uid: 'broken' }, null, 2))
  expect((await cli(dir, ['check'])).said).toMatch(/public\/content\/yard.json, line 4: .*uid.*yard.*uid:\/\//)
})

test('an empty tool configuration has the same defaults as an absent one', async () => {
  const dir = templateGame()
  const before = await cli(dir, ['--help'])
  writeFileSync(join(dir, 'automata.config.ts'), 'export default {}')
  expect(await cli(dir, ['check'])).toEqual({ code: 0, said: 'All good. The game is ready to play.' })
  expect(await cli(dir, ['--help'])).toEqual(before)
})
