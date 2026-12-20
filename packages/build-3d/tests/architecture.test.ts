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
  ['index.ts', 2],
])
const owner = (file: string) => file.replace(/^features\//, '').split('/')[0]!

test('build-3d has two independent codecs below pictures and the entry', () => {
  expect(layerProblems(source, ['jpeg', 'deflate', 'pictures'])).toEqual([])
  expect(Object.keys(manifest.dependencies).toSorted()).toEqual([
    '@automataframework/3d',
    '@automataframework/core',
    'zod',
  ])
  const scanner = new Bun.Transpiler({ loader: 'ts' })
  for (const file of new Bun.Glob('**/*.ts').scanSync({ cwd: source })) {
    const path = resolve(source, file)
    const text = readFileSync(path, 'utf8')
    expect(text, file).not.toMatch(/\b(document|window|navigator)\b|node:zlib/)
    const from = owner(file)
    expect(levels.has(from), file).toBe(true)
    const imports = new Set(scanner.scan(text).imports.map((item) => item.path))
    // Include type-only references, which the runtime scanner drops.
    for (const match of text.matchAll(/(?:from\s*|import\s*\(?\s*)['"]([^'"]+)['"]/g)) imports.add(match[1]!)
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
