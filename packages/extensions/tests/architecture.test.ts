import { z } from 'zod'
import { catalog } from '../src/entries/catalog.ts'
import { expect, test } from 'bun:test'
import { readdirSync, readFileSync } from 'node:fs'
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
  'paths',
  'brains',
  'paths-check',
  'skills-check',
  'trade-check',
  'maps-check',
  'talk',
  'sequences',
  'journal',
  'tips',
  'difficulty',
]
const layers = [...features, ...features.map((name) => 'ui-' + name), 'entries']

test('extensions import only lower layers and use the shell through its kit', () => {
  expect(layerProblems(source, layers)).toEqual([])
  for (const file of readdirSync(source, { recursive: true, encoding: 'utf8' })) {
    if (!/\.(ts|svelte)$/.test(file)) continue
    const text = readFileSync(join(source, file), 'utf8')
    expect(text).not.toMatch(/@automataframework\/shell(?!\/kit['"])/)
  }
})

test('each catalog name has its own typed export and the shell is optional', () => {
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
  for (const name of [...names, 'catalog'])
    expect(metadata.exports['./' + name]).toEqual({
      types: `./dist/entries/${name}.d.ts`,
      import: `./dist/entries/${name}.js`,
    })
})
