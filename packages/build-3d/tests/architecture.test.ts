import { expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { relative, resolve } from 'node:path'
import { layerProblems } from '../../../tests/lib/layers.ts'
import manifest from '../package.json' with { type: 'json' }

const source = resolve(import.meta.dir, '../src')
const levels = new Map([
  ['jpeg', 0],
  ['deflate', 0],
  ['pictures', 2],
  ['inspect-metrics', 3],
  ['inspect', 4],
  ['expressions', 5],
  ['plan-schema', 6],
  ['plan-geometry', 7],
  ['plan-compile', 8],
  ['plan-check', 9],
  ['lightmap-unwrap', 10],
  ['surfaces', 11],
  ['colliders', 12],
  ['nav', 13],
  ['kit-primitives', 14],
  ['kit-builder', 15],
  ['blueprint-schema', 16],
  ['blueprint-compile', 17],
  ['light-occlusion', 18],
  ['light-sky', 19],
  ['light-trace', 20],
  ['light-probes', 21],
  ['splat-scatter', 22],
  ['build', 23],
  ['commands', 24],
  ['index.ts', 25],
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
      'expressions',
      'plan-schema',
      'plan-geometry',
      'plan-compile',
      'plan-check',
      'lightmap-unwrap',
      'surfaces',
      'colliders',
      'nav',
      'kit-primitives',
      'kit-builder',
      'blueprint-schema',
      'blueprint-compile',
      'light-occlusion',
      'light-sky',
      'light-trace',
      'light-probes',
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
