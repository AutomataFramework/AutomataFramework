import { expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { resolve, relative } from 'node:path'
import { layerProblems } from '../../../tests/lib/layers.ts'
import manifest from '../package.json' with { type: 'json' }

const source = resolve(import.meta.dir, '../src')
test('RST-85 Vintage uses only lower layers, core and 3d, without browser globals or extensions', () => {
  const layers = [
    'settings',
    'material-shaders',
    'geometry',
    'scene-shaders',
    'figure-shaders',
    'figure-splats',
    'transparency',
    'pipeline',
  ]
  expect(layerProblems(source, layers)).toEqual([])
  const packages = ['@automataframework/3d', '@automataframework/core']
  expect(Object.keys(manifest.dependencies).toSorted()).toEqual(packages)
  const scanner = new Bun.Transpiler({ loader: 'ts' })
  for (const file of new Bun.Glob('**/*').scanSync({ cwd: source, onlyFiles: true })) {
    const text = readFileSync(resolve(source, file), 'utf8')
    expect(text, file).not.toMatch(/getExtension|\b(?:document|window|navigator)\b/)
    const imports = scanner.scanImports(text).map((item) => item.path)
    for (const match of text.matchAll(/(?:from\s*|import\s*\(?\s*)['"]([^'"]+)['"]/g)) imports.push(match[1]!)
    for (const path of imports) {
      if (!path.startsWith('.')) expect(packages, file).toContain(path)
      else expect(relative(source, resolve(source, file, '..', path)), file).not.toStartWith('..')
    }
  }
})
