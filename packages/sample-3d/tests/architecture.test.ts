import { expect, test } from 'bun:test'
import { readFileSync, readdirSync } from 'node:fs'
import { resolve } from 'node:path'
import { parted } from '../../../scripts/check-line-budgets.ts'
import { layerProblems } from '../../../tests/lib/layers.ts'
import manifest from '../package.json' with { type: 'json' }
import starter from '../../create-automata/template-3d/package.json' with { type: 'json' }

const root = resolve(import.meta.dirname, '..')
const read = (file: string) => readFileSync(resolve(root, file), 'utf8')

test('G3D-1 Lantern Yard stays private and no package imports it', () => {
  expect(manifest.private).toBe(true)
  expect(manifest).not.toHaveProperty('exports')
  expect<Record<string, string>>(manifest.dependencies).toEqual(
    Object.fromEntries(
      ['core', '3d', 'extensions', 'physics', 'shell', 'worlds'].map((name) => [
        '@automataframework/' + name,
        'workspace:*',
      ]),
    ),
  )
  expect(manifest.devDependencies).toEqual({
    '@automataframework/tools': 'workspace:*',
    vite: starter.devDependencies.vite,
  })
  expect(read('../../scripts/publish-preview.ts')).not.toContain('sample-3d')
  for (const folder of readdirSync(resolve(root, '..'))) {
    if (folder === 'sample-3d') continue
    expect(read('../' + folder + '/package.json')).not.toContain(manifest.name)
    for (const file of new Bun.Glob('{src,tests}/**/*.{ts,svelte,js}').scanSync({ cwd: resolve(root, '..', folder) })) {
      expect(read('../' + folder + '/' + file), file).not.toMatch(
        /(?:from\s*|import\s*\(?\s*)['"][^'"]*\/sample-3d(?:\/|['"])/,
      )
    }
  }
})

test('G3D-2 ten parts share 1580 lines and import downwards', () => {
  const order = ['settings', 'world', 'player', 'lanterns', 'watchman', 'cameras', 'lighting', 'story', 'view', 'rest']
  const parts = parted['sample-3d']!
  expect(parts.map((part) => part.name)).toEqual(order)
  expect(parts.reduce((total, part) => total + part.budget, 0)).toBe(1580)
  expect(layerProblems(resolve(root, 'src'), [...order.slice(0, -1), 'game.ts', 'main.ts'])).toEqual([])
  for (const file of new Bun.Glob('src/**/*.ts').scanSync({ cwd: root }))
    expect(read(file), file).not.toMatch(/#[\da-f]{6}/i)
})

test('G3D-3 every listed language supplies the same words', () => {
  const languages = ['en', 'es', 'pt', 'ja', 'zh', 'ko']
  expect(JSON.parse(read('public/automata.json')).languages).toEqual(languages)
  const keys = Object.keys(JSON.parse(read('messages/en.json'))).toSorted()
  for (const language of languages) {
    const words: Record<string, string> = JSON.parse(read('messages/' + language + '.json'))
    expect(Object.keys(words).toSorted()).toEqual(keys)
    for (const value of Object.values(words)) expect(value.trim()).not.toBe('')
  }
})
