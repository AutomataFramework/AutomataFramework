import { expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { relative, resolve } from 'node:path'
import { layerProblems } from '../../../tests/lib/layers.ts'
import manifest from '../package.json' with { type: 'json' }

const source = resolve(import.meta.dir, '../src')
const layers = ['palette', 'appearance-schema', 'commands', 'author.ts']
const owner = (file: string) => file.replace(/^features\//, '').split('/')[0]!

test('only author reaches the appearance schema, palette and command pack', () => {
  expect(layerProblems(source, [...layers, 'draw.ts'])).toEqual([])
  expect(Object.keys(manifest.dependencies).toSorted()).toEqual([
    '@automataframework/3d',
    '@automataframework/base-3d',
    '@automataframework/core',
    'zod',
  ])
  const scanner = new Bun.Transpiler({ loader: 'ts' })
  for (const file of new Bun.Glob('**/*.ts').scanSync({ cwd: source })) {
    const path = resolve(source, file)
    const text = readFileSync(path, 'utf8')
    const from = owner(file)
    const author = layers.includes(from)
    expect([...layers, 'index.ts', 'draw.ts'], file).toContain(from)
    expect(text, file).not.toMatch(/\b(document|window|navigator)\b/)
    if (!author && from !== 'draw.ts')
      expect(text.replace(/\bMath\s*\.\s*(sqrt|floor)\b/g, ''), file).not.toMatch(/\bMath\b/)
    const runtime = new Set(scanner.scan(text).imports.map((item) => item.path))
    const imports = new Set(runtime)
    for (const match of text.matchAll(/(?:from\s*|import\s*\(?\s*)['"]([^'"]+)['"]/g)) imports.add(match[1]!)
    for (const name of imports) {
      if (name.startsWith('node:')) expect(['commands', 'author', 'author.ts'], file).toContain(from)
      else if (!name.startsWith('.'))
        expect(name, file).toMatch(/^(?:@automataframework\/(?:core|3d|base-3d)|zod)(?:\/|$)/)
      else {
        const to = owner(relative(source, resolve(path, '..', name)))
        expect([...layers, 'index.ts', 'draw.ts'], file).toContain(to)
        if (!author && !runtime.has(name) && ['appearance-schema', 'index.ts'].includes(to)) continue
        if (from !== to) {
          expect(author, file).toBe(true)
          expect(layers, file).toContain(to)
          expect(layers.indexOf(to), file).toBeLessThan(layers.indexOf(from))
        }
      }
    }
  }
})
