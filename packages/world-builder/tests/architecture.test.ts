import { expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { isBuiltin } from 'node:module'
import { dirname, resolve, sep } from 'node:path'
import { references } from '../../../scripts/module-paths.ts'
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
    for (const { value } of references(path, text)) imports.add(value)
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

const clipImport = resolve(source, 'clip-import') + sep

function checkPageImports(entry: string, read: (file: string) => string) {
  const files = new Set([entry])
  for (const file of files) {
    if (!entry.startsWith(clipImport) && file.startsWith(clipImport)) throw Error(entry + ' reaches ' + file)
    for (const { value } of references(file, read(file))) {
      if (isBuiltin(value) || /^(?:node:|(?:navcat|math)(?:\/|$))/.test(value)) throw Error(file + ' imports ' + value)
      if (value.startsWith('.') || value.startsWith('@automataframework/'))
        files.add(Bun.resolveSync(value, dirname(file)))
    }
  }
}

const readSource = (file: string) => readFileSync(file, 'utf8')

test('the clip importer loads without Node and uses only deterministic math', () => {
  for (const file of new Bun.Glob('**/*.ts').scanSync({ cwd: clipImport })) {
    const path = resolve(clipImport, file)
    checkPageImports(path, readSource)
    expect(readSource(path), file).not.toMatch(/\bMath\b(?!\s*\.\s*(?:sqrt|floor|round)\s*\()/)
  }
})

test('kinds and pictures reject even type-only references to the clip importer', () => {
  for (const name of ['kinds', 'pictures']) {
    const entry = resolve(source, name + '.ts')
    const planted = (file: string) =>
      readSource(file) + (file === entry ? "\nexport type { BvhMotion } from './clip-import/bvh.ts'" : '')
    expect(() => checkPageImports(entry, planted)).toThrow(entry + ' reaches ' + resolve(clipImport, 'bvh.ts'))
  }
})

test('kinds and pictures load without Node, navcat or math', async () => {
  const entrypoints = ['kinds', 'pictures'].map((name) => {
    const entry = Bun.resolveSync('@automataframework/world-builder/' + name, import.meta.dir)
    expect(entry).toBe(resolve(source, name + '.ts'))
    checkPageImports(entry, readSource)
    return entry
  })
  const bundle = await Bun.build({ entrypoints, target: 'browser', metafile: true })
  expect(bundle.success).toBe(true)
  expect(
    Object.keys(bundle.metafile!.inputs).filter((path) => /node_modules[\\/](navcat|math)[\\/]/.test(path)),
  ).toEqual([])
  const scripts = await Promise.all(bundle.outputs.map((output) => output.text()))
  for (const script of scripts) expect(script).not.toMatch(/\bBuffer\b/)
})

test('pictures rejects a node:fs import planted in the palette parser', () => {
  const palette = resolve(source, 'picture-materials/palette.ts')
  const planted = (file: string) => readSource(file) + (file === palette ? "\nimport 'node:fs'" : '')
  expect(() => checkPageImports(resolve(source, 'pictures.ts'), planted)).toThrow(palette + ' imports node:fs')
})
