import { expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { relative, resolve } from 'node:path'
import { layerProblems } from '../../../tests/lib/layers.ts'
import manifest from '../package.json' with { type: 'json' }

const source = resolve(import.meta.dir, '../src')
const layers = [
  'jpeg',
  'deflate',
  'pictures',
  'picture-palette',
  'wav',
  'platform-decode',
  'expressions',
  'plan-schema',
  'plan-geometry',
  'plan-compile',
  'plan-check',
  'lightmap-unwrap',
  'surfaces',
  'plan-decals',
  'colliders',
  'nav',
  'materials',
  'kit-primitives',
  'kit-builder',
  'blueprint-schema',
  'blueprint-compile',
  'anatomy-snap',
  'anatomy-pack',
  'anatomy-audit',
  'asset-read',
  'asset-quadrics',
  'asset-simplify',
  'asset-impostor',
  'asset-collision',
  'asset-budget',
  'picture-classes',
  'picture-tiling',
  'picture-vintage',
  'loudness',
  'sound-shape',
  'sound-classes',
  'asset-source',
  'pixel-art',
  'asset-door',
  'asset-place',
  'splat-scatter',
  'light-occlusion',
  'light-sky',
  'light-trace',
  'lightmaps',
  'light-probes',
  'build',
  'inspect-metrics',
  'inspect',
  'measure',
  'asset-brief',
  'commands',
]
const levels = new Map([...layers, 'index.ts'].map((name, index) => [name, index]))
levels.set('deflate', levels.get('jpeg')!)
levels.set('kinds.ts', levels.get('plan-schema')! + 0.5)
const owner = (file: string) =>
  file
    .replaceAll('\\', '/')
    .replace(/^features\//, '')
    .split('/')[0]!

test('build-3d has independent codecs below pictures, inspection and commands', () => {
  expect(layerProblems(source, layers)).toEqual([])
  expect(Object.keys(manifest.dependencies).toSorted()).toEqual([
    '@automataframework/3d',
    '@automataframework/art',
    '@automataframework/core',
    'zod',
  ])
  const scanner = new Bun.Transpiler({ loader: 'ts' })
  for (const file of new Bun.Glob('**/*.ts').scanSync({ cwd: source })) {
    const path = resolve(source, file)
    const text = readFileSync(path, 'utf8')
    expect(
      file.replaceAll('\\', '/').endsWith('plan-schema/schema.ts')
        ? text.replace("z.enum(['open', 'step', 'door', 'window', 'partition'])", '')
        : text,
      file,
    ).not.toMatch(/\b(document|window|navigator|eval)\b|\bnew\s+Function\b|\bFunction\s*\(|node:zlib/)
    const from = owner(file)
    expect(levels.has(from), file).toBe(true)
    const imports = new Set(scanner.scan(text).imports.map((item) => item.path))
    // Include type-only references, which the runtime scanner drops.
    for (const match of text.matchAll(/(?:(?<!['"])from\s*|import\s*\(?\s*)['"]([^'"]+)['"]/g)) imports.add(match[1]!)
    for (const name of imports) {
      expect(name, file).not.toMatch(/^(?:node:)?zlib(?:\/|$)/)
      if (!name.startsWith('.')) {
        expect(name, file).toMatch(
          /^(?:node:|@automataframework\/(?:core|3d)(?:\/|$)|@automataframework\/art\/pixels$|zod(?:\/|$))/,
        )
        continue
      }
      const to = owner(relative(source, resolve(path, '..', name)))
      if (from !== to) expect(levels.get(to), file + ' imports ' + name).toBeLessThan(levels.get(from)!)
    }
  }
})
