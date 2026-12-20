import { z } from 'zod'
import { compass } from '../src/entries/goals.ts'
import { catalog } from '../src/entries/catalog.ts'
import { expect, test } from 'bun:test'
import { globSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { layerProblems } from '../../../tests/lib/layers.ts'

const source = join(import.meta.dir, '../src')
const features = [
  'life',
  'levels',
  'goals',
  'items',
  'skills',
  'trade',
  'stats',
  'paths-schema',
  'maps',
  'compass',
  'paths',
  'brains',
  'paths-check',
  'skills-check',
  'trade-check',
  'maps-check',
  'story-check',
  'talk',
  'talk-check',
  'camera-steps-3d',
  'sequences-check',
  'sequences',
  'journal-check',
  'journal',
  'tips-check',
  'tips',
  'difficulty',
]
const layers = [
  ...features,
  'ui-item-tile',
  'ui-wheel-place',
  'ui-quick-items',
  'ui-item-wheel',
  'ui-inventory',
  'ui-gear-card',
  'ui-gear-list',
  'ui-equipment',
  'ui-whole-rows',
  'ui-skill-card',
  'ui-skill-tree',
  'ui-shop',
  'ui-map-geometry',
  'ui-minimap',
  'ui-map-screen',
  'ui-goal-line',
  'ui-crafting',
  'ui-stats-screen',

  'ui-tip-room',
  'ui-tip-words',
  'ui-journal-goals',
  'ui-journal-found',
  'ui-journal-talk',
  'ui-journal-tips',
  'ui-difficulty-row',
  'ui-tip-prompt',
  ...features.map((name) => 'ui-' + name),
  'entries',
]

test('extensions import only lower layers and use the shell through its kit', () => {
  expect(layerProblems(source, layers)).toEqual([])
  const root = join(source, '..')
  const files = globSync('**/*.{ts,tsx,js,jsx,mjs,cjs,mts,cts,svelte}', {
    cwd: root,
    exclude: ['node_modules/**', 'dist/**'],
  })
  for (const file of files) {
    const text = readFileSync(join(root, file), 'utf8')
    for (const [, path] of text.matchAll(/\b(?:from|import|require)\s*(?:\(\s*)?['"`]([^'"`]+)['"`]/g)) {
      if (path?.startsWith('@automataframework/shell')) expect(path, file).toBe('@automataframework/shell/kit')
      expect(path, file).not.toMatch(/^(?:\.\.\/)+shell\//)
    }
  }
})

test('each catalog name has a typed entry and the shell is optional', () => {
  const metadata = JSON.parse(readFileSync(join(source, '../package.json'), 'utf8'))
  expect(metadata.sideEffects).toBe(false)
  expect(metadata.exports['.']).toBeUndefined()
  expect(metadata.peerDependencies['@automataframework/shell']).toBe('workspace:*')
  expect(metadata.peerDependenciesMeta['@automataframework/shell'].optional).toBe(true)
  const names = z
    .array(z.object({ name: z.string().regex(/^[a-z][a-z0-9-]*$/) }))
    .parse(catalog)
    .map((one) => one.name)
  expect(new Set(names).size).toBe(names.length)
  expect(metadata.exports['./compass']).toBeUndefined()
  expect(catalog.find((entry) => entry.name === 'compass')).toBe(compass)
  for (const name of [...names, 'catalog']) {
    const entry = name === 'compass' ? 'goals' : name
    expect(metadata.exports['./' + entry]).toEqual({
      types: `./dist/entries/${entry}.d.ts`,
      import: `./dist/entries/${entry}.js`,
    })
  }
})

test('C105 story entries stay outside the core API', () => {
  const index = readFileSync(join(source, '../../core/src/index.ts'), 'utf8')
  for (const name of [
    'journal',
    'tips',
    'difficulty',
    'findThing',
    'showTip',
    'difficultyOf',
    'setDifficulty',
    'registerJournalActions',
    'registerTipActions',
    'registerDifficultyActions',
  ]) {
    expect(index).not.toMatch(new RegExp('\\b' + name + '\\b'))
  }
  for (const name of ['journal', 'tips', 'difficulty']) {
    expect(readFileSync(join(source, 'entries', name + '.ts'), 'utf8').trim()).toBe(
      `export * from '../features/${name}/entry.ts'`,
    )
  }
})
