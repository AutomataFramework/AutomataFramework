import { expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import manifest from '../package.json' with { type: 'json' }

const source = resolve(import.meta.dir, '../src')

test('world-builder uses only its declared dependencies and avoids browser APIs and native compression', () => {
  expect(Object.keys(manifest.dependencies).toSorted()).toEqual([
    '@automataframework/3d',
    '@automataframework/art',
    '@automataframework/core',
    'fflate',
    'math',
    'meshoptimizer',
    'navcat',
    'zod',
  ])
  const scanner = new Bun.Transpiler({ loader: 'ts' })
  for (const file of new Bun.Glob('**/*.ts').scanSync({ cwd: source })) {
    const path = resolve(source, file)
    const text = readFileSync(path, 'utf8')
    expect(text, file).not.toMatch(/\b(document|window|navigator|eval)\b|\bnew\s+Function\b|\bFunction\s*\(|node:zlib/)
    const imports = new Set(scanner.scan(text).imports.map((item) => item.path))
    // Include type-only references, which the runtime scanner drops.
    for (const match of text.matchAll(/(?:(?<!['"])from\s*|import\s*\(?\s*)['"]([^'"]+)['"]/g)) imports.add(match[1]!)
    for (const name of imports) {
      expect(name, file).not.toMatch(/^(?:node:)?zlib(?:\/|$)/)
      if (name === 'fflate' || name === 'meshoptimizer') {
        expect(file.replaceAll('\\', '/')).toBe(name === 'fflate' ? 'codecs/deflate.ts' : 'asset-shape/levels.ts')
      } else if (/^(?:math|navcat)(?:\/|$)/.test(name)) {
        expect(file.replaceAll('\\', '/')).toMatch(/^(?:navigation\/mesh|plan-compile\/ground)\.ts$/)
        expect(['math', 'navcat', 'navcat/blocks']).toContain(name)
      } else if (!name.startsWith('.')) {
        expect(name, file).toMatch(
          /^(?:node:|@automataframework\/(?:core|3d)(?:\/|$)|@automataframework\/art\/pixels$|zod(?:\/|$))/,
        )
      }
    }
  }
})
