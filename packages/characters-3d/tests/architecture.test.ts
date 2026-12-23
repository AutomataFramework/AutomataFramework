import { expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { relative, resolve } from 'node:path'
import { parted } from '../../../scripts/check-line-budgets.ts'
import { layerProblems } from '../../../tests/lib/layers.ts'
import manifest from '../package.json' with { type: 'json' }

const draw = ['secondary', 'cloth-draw']
const source = resolve(import.meta.dir, '../src')
const play = [
  'motion-intent',
  'gait',
  'body-motion',
  'hands',
  'face-motion',
  'actions',
  'motion-layer',
  'speech',
  'live-pair',
  'troupe',
]
const parts = [
  ...play,
  'outfit-schema',
  'appearance-schema',
  'palette',
  'body-shape',
  'face-shape',
  'garment-panels',
  'garment-fit',
  'garment-seams',
  'secondary',
  'flexion',
  'cloth-bind',
  'cloth-draw',
  'garment-drape',
  'cloth-tube',
  'garment-envelope',
  'boot-last',
  'garment-bind',
  'garment-patch',
  'garment-cast',
  'garment-fitting',
  'garment-pattern',
  'garment-tailor',
  'garment-trim',
  'garment-collar',
  'footwear',
  'garment-finish',
  'hair-texture',
  'scalp',
  'hair-build',
  'skin-paint',
  'atlas',
  'body-cover',
  'outfit',
  'author',
  'commands',
]
const layers = [...parts, 'author.ts', 'draw.ts']
const owner = (file: string) =>
  file
    .replaceAll('\\', '/')
    .replace(/^features\//, '')
    .split('/')[0]!

test('only author reaches recipe checks, sculpting and commands at runtime', () => {
  expect(parted['characters-3d']!.map(({ name }) => name)).toEqual([...parts, 'rest'])
  expect([...new Bun.Glob('features/*').scanSync({ cwd: source, onlyFiles: false })].map(owner).toSorted()).toEqual(
    parts.toSorted(),
  )
  expect(layerProblems(source, layers)).toEqual([])
  expect(Object.keys(manifest.dependencies).toSorted()).toEqual([
    '@automataframework/3d',
    '@automataframework/base-3d',
    '@automataframework/build-3d',
    '@automataframework/core',
    'zod',
  ])
  const scanner = new Bun.Transpiler({ loader: 'ts' })
  for (const file of new Bun.Glob('**/*.ts').scanSync({ cwd: source })) {
    const path = resolve(source, file)
    const text = readFileSync(path, 'utf8')
    const from = owner(file)
    const visual = draw.includes(from) || from === 'draw.ts'
    const author = layers.includes(from) && !play.includes(from) && !visual
    expect([...layers, 'index.ts', 'draw.ts'], file).toContain(from)
    expect(text, file).not.toMatch(/\b(document|window|navigator)\b/)
    if (!author && from !== 'draw.ts')
      expect(text.replace(/\bMath\s*\.\s*(sqrt|floor)\b/g, ''), file).not.toMatch(/\bMath\b/)
    const runtime = new Set(scanner.scan(text).imports.map((item) => item.path))
    const imports = new Set(runtime)
    for (const match of text.matchAll(/(?:from\s*|import\s*\(?\s*)['"]([^'"]+)['"]/g)) imports.add(match[1]!)
    for (const name of imports) {
      if (name.startsWith('node:')) expect(['atlas', 'author', 'commands', 'author.ts'], file).toContain(from)
      else if (name === '@automataframework/build-3d') expect(author, file).toBe(true)
      else if (!name.startsWith('.'))
        expect(name, file).toMatch(/^(?:@automataframework\/(?:core|3d|base-3d)|zod)(?:\/|$)/)
      else {
        const to = owner(relative(source, resolve(path, '..', name)))
        expect([...layers, 'index.ts', 'draw.ts'], file).toContain(to)
        if (!author && !runtime.has(name) && ['appearance-schema', 'index.ts'].includes(to)) continue
        if (from !== to) {
          if (!author) expect(visual ? draw : play, file).toContain(to)
          if (from === 'index.ts') continue
          expect(layers, file).toContain(to)
          expect(layers.indexOf(to), file).toBeLessThan(layers.indexOf(from))
        }
      }
    }
  }
})
