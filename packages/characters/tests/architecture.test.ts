import { expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { relative, resolve } from 'node:path'
import manifest from '../package.json' with { type: 'json' }

const source = resolve(import.meta.dir, '../src')
const draw = new Set(['cloth/draw.ts', 'cloth/secondary.ts', 'cloth/particle.ts'])
const plays = (file: string) => file.startsWith('gait/') || file.startsWith('motion/')
test('only author reaches recipe checks, sculpting and commands at runtime', () => {
  expect(Object.keys(manifest.dependencies).toSorted()).toEqual([
    '@automataframework/3d',
    '@automataframework/base-figures',
    '@automataframework/core',
    '@automataframework/world-builder',
    'zod',
  ])
  const scanner = new Bun.Transpiler({ loader: 'ts' })
  for (const file of new Bun.Glob('**/*.ts').scanSync({ cwd: source })) {
    const path = resolve(source, file)
    const text = readFileSync(path, 'utf8')
    const from = file.replaceAll('\\', '/')
    const visual = draw.has(from) || from === 'draw.ts'
    const author = from !== 'index.ts' && !plays(from) && !visual
    expect(text, file).not.toMatch(/\b(document|window|navigator)\b/)
    if (!author && from !== 'draw.ts')
      expect(text.replace(/\bMath\s*\.\s*(sqrt|floor)\b/g, ''), file).not.toMatch(/\bMath\b/)
    const runtime = new Set(scanner.scan(text).imports.map((item) => item.path))
    const imports = new Set(runtime)
    for (const match of text.matchAll(/(?:from\s*|import\s*\(?\s*)['"]([^'"]+)['"]/g)) imports.add(match[1]!)
    for (const name of imports) {
      if (name.startsWith('node:'))
        expect(
          [
            'texture-atlas/atlas.ts',
            'texture-atlas/pack.ts',
            'authoring/author.ts',
            'authoring/pose.ts',
            'authoring/commands.ts',
            'recipe/files.ts',
            'author.ts',
          ],
          file,
        ).toContain(from)
      else if (name === '@automataframework/world-builder') expect(author, file).toBe(true)
      else if (!name.startsWith('.'))
        expect(name, file).toMatch(/^(?:@automataframework\/(?:core|3d|base-figures)|zod)(?:\/|$)/)
      else if (!author) {
        const to = relative(source, resolve(path, '..', name)).replaceAll('\\', '/')
        if (!runtime.has(name) && ['recipe/schema.ts', 'recipe/controls.ts', 'index.ts'].includes(to)) continue
        expect(visual ? draw.has(to) : plays(to), file + ' imports ' + to).toBe(true)
      }
    }
  }
})
