import { test, expect } from 'bun:test'
import { readdirSync, readFileSync } from 'node:fs'
import { join, relative, resolve } from 'node:path'
import { layerProblems } from '../../../tests/lib/layers.ts'
import manifest from '../package.json' with { type: 'json' }
const layers =
  'frame-targets render-graph tier-table dynamic-resolution gpu-timing sun-sky image-light height-fog exposure tone-map motion-vectors fxaa water-low water bloom ambient-occlusion temporal-aa pbr-shaders pbr-shaders-low material-settings shadow-filter light-clusters forward-lights shadow-cascades pbr-surface skinned-pbr skinned-splats lightmaps irradiance-volumes look'.split(
    ' ',
  )
test('RST-45 and RST-85 Modern imports only lower layers and the two runtime packages', () => {
  const root = join(import.meta.dir, '../src')
  expect(readdirSync(join(root, 'features'))).not.toContain('colour-tables')
  expect(layerProblems(root, layers)).toEqual([])
  expect(readdirSync(root).toSorted()).toEqual(['features', 'index.ts'])
  expect(manifest.dependencies).toEqual({
    '@automataframework/core': 'workspace:*',
    '@automataframework/3d': 'workspace:*',
  })
  expect(readdirSync(join(root, 'features')).toSorted()).toEqual(layers.toSorted())
  for (const file of readdirSync(root, { recursive: true, encoding: 'utf8' }).filter((name) => name.endsWith('.ts'))) {
    const text = readFileSync(join(root, file), 'utf8')
    expect(text).not.toMatch(
      /getExtension|\b(document|window|navigator)\b|node:|vintage-3d|@automataframework\/(physics|worlds|extensions)/,
    )
    for (const [, path] of text.matchAll(/(?:from\s*|import\s*\(?)['"]([^'"]+)/g)) {
      if (!path!.startsWith('.'))
        expect(['@automataframework/core', '@automataframework/3d', '@automataframework/3d/scene']).toContain(path!)
      else expect(relative(root, resolve(root, file, '..', path!))).not.toStartWith('..')
    }
  }
})
