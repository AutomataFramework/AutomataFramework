import { expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { relative, resolve } from 'node:path'
import { layerProblems } from '../../../tests/lib/layers.ts'
import manifest from '../package.json' with { type: 'json' }

const source = resolve(import.meta.dir, '../src')
const levels = new Map([
  ['jpeg', 0],
  ['deflate', 0],
  ['pictures', 1],
  ['inspect-metrics', 2],
  ['inspect', 3],
  ['plan-schema', 0],
  ['plan-geometry', 1],
  ['plan-compile', 2],
  ['plan-check', 3],
  ['lightmap-unwrap', 4],
  ['surfaces', 5],
  ['colliders', 6],
  ['nav', 7],
  ['light-occlusion', 8],
  ['light-sky', 9],
  ['light-trace', 10],
  ['light-probes', 11],
  ['asset-read', 12],
  ['asset-collision', 13],
  ['asset-source', 14],
  ['asset-door', 15],
  ['splat-scatter', 16],
  ['build', 17],
  ['commands', 18],
  ['index.ts', 19],
])
const owner = (file: string) => file.replace(/^features\//, '').split('/')[0]!

test('build-3d has independent codecs below pictures, inspection and commands', () => {
  expect(
    layerProblems(source, [
      'jpeg',
      'deflate',
      'pictures',
      'inspect-metrics',
      'inspect',
      'plan-schema',
      'plan-geometry',
      'plan-compile',
      'plan-check',
      'lightmap-unwrap',
      'surfaces',
      'colliders',
      'nav',
      'light-occlusion',
      'light-sky',
      'light-trace',
      'light-probes',
      'asset-read',
      'asset-collision',
      'asset-source',
      'asset-door',
      'splat-scatter',
      'build',
      'commands',
    ]),
  ).toEqual([])
  expect(Object.keys(manifest.dependencies).toSorted()).toEqual([
    '@automataframework/3d',
    '@automataframework/core',
    'zod',
  ])
  const scanner = new Bun.Transpiler({ loader: 'ts' })
  for (const file of new Bun.Glob('**/*.ts').scanSync({ cwd: source })) {
    const path = resolve(source, file)
    const text = readFileSync(path, 'utf8')
    expect(
      file.endsWith('plan-schema/schema.ts')
        ? text.replace("z.enum(['open', 'step', 'door', 'window', 'partition'])", '')
        : text,
      file,
    ).not.toMatch(/\b(document|window|navigator)\b|node:zlib/)
    const from = owner(file)
    expect(levels.has(from), file).toBe(true)
    const imports = new Set(scanner.scan(text).imports.map((item) => item.path))
    // Include type-only references, which the runtime scanner drops.
    for (const match of text.matchAll(/(?:(?<!['"])from\s*|import\s*\(?\s*)['"]([^'"]+)['"]/g)) imports.add(match[1]!)
    for (const name of imports) {
      expect(name, file).not.toMatch(/^(?:node:)?zlib(?:\/|$)/)
      if (!name.startsWith('.')) {
        expect(name, file).toMatch(/^(?:node:|@automataframework\/(?:core|3d)(?:\/|$)|zod(?:\/|$))/)
        continue
      }
      const to = owner(relative(source, resolve(path, '..', name)))
      if (from !== to) expect(levels.get(to), file + ' imports ' + name).toBeLessThan(levels.get(from)!)
    }
  }
})
