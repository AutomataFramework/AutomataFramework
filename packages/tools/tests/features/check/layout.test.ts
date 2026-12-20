// The owner, 2026-12-02: "controls.json shouldn't be in screens because it's not a screen, we need a config folder
// and content folder." `automata check` holds every game to three folders under `public/`, and the starter and the
// shell's test game follow them.
import { expect, test } from 'bun:test'
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { folderFor, layoutProblems } from '../../../src/features/check/layout.ts'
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

test('check names a controls file kept with the screens', async () => {
  const dir = templateGame()
  const manifest = join(dir, 'public/automata.json')
  const text = readFileSync(manifest, 'utf8').replace('"config/controls.json"', '"screens/controls.json"')
  await Bun.write(manifest, text)
  await Bun.write(join(dir, 'public/screens/controls.json'), readFileSync(join(dir, 'public/config/controls.json')))
  const result = await cli(dir, ['check'])
  expect(result.code).toBe(1)
  expect(result.said).toContain('"controls" is a controls file in screens/')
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

test('B65: check accepts Select in screens and names the fix in content', async () => {
  await Promise.all(
    ['screens', 'content'].map(async (folder) => {
      const dir = templateGame()
      const path = join(dir, 'public/automata.json')
      const manifest = read(path)
      const entry = { kind: 'select', id: 'pack', path: folder + '/pack.json' }
      manifest.content.push(entry)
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
      if (folder === 'screens') expect(result.code).toBe(0)
      else {
        expect(result.code).toBe(1)
        expect(result.said).toContain('public/screens/pack.json')
      }
    }),
  )
})
