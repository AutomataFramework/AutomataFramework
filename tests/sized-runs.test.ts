// The optional diff selector finds the browser tests a change reaches, by the workspace's package.json edges plus one written row
// (`scripts/select-browser-tests.ts`). This keeps that table honest: a file in one package that names another package
// it does not reach would let a change there skip tests that can break.
//
// Unit tests run on every change. The tools build the generated games, so check both templates
// against the packages reached by tools. The starter itself only copies these files.
import { expect, test } from 'bun:test'
import { readdirSync, readFileSync } from 'node:fs'
import { dirname, join, relative, resolve, sep } from 'node:path'
import { reaches, type PackageJson } from '../scripts/select-browser-tests.ts'

const root = join(import.meta.dirname, '..')
const packagesDir = join(root, 'packages')
const names = readdirSync(packagesDir, { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .map((entry) => entry.name)
const packages: Record<string, PackageJson> = Object.fromEntries(
  names.map((name) => [name, JSON.parse(readFileSync(join(packagesDir, name, 'package.json'), 'utf8')) as PackageJson]),
)

function sourceFiles(folder: string): string[] {
  return readdirSync(folder, { withFileTypes: true }).flatMap((entry) => {
    const path = join(folder, entry.name)
    if (entry.isDirectory()) return ['node_modules', 'dist'].includes(entry.name) ? [] : sourceFiles(path)
    return /\.(ts|svelte)$/.test(entry.name) && !entry.name.endsWith('.test.ts') ? [path] : []
  })
}
const template = /^create-automata\/template(?:-3d)?\//

/** Each workspace package a file's text names: by its npm name, or by a relative path into its folder. */
function namedPackages(path: string, text: string): string[] {
  const found = new Set<string>()
  for (const match of text.matchAll(/@automataframework\/([\w-]+)/g)) if (match[1]) found.add(match[1])
  for (const match of text.matchAll(/['"`](\.\.?\/[^'"`$]*)/g)) {
    const target = relative(packagesDir, resolve(dirname(path), match[1] ?? ''))
    const [name] = target.split(sep)
    if (!target.startsWith('..') && name !== undefined && names.includes(name)) found.add(name)
  }
  return [...found]
}

test("no package names a package it does not reach by the selector's table", () => {
  const reach = reaches(packages)
  const wrong: string[] = []
  for (const name of names)
    for (const path of sourceFiles(join(packagesDir, name))) {
      const reader = template.test(relative(packagesDir, path).replaceAll('\\', '/')) ? 'tools' : name
      const text = readFileSync(path, 'utf8')
      for (const other of namedPackages(path, text))
        if (names.includes(other) && !reach.get(reader)?.has(other))
          wrong.push(`${relative(root, path)} names ${other}, which ${reader} does not reach`)
    }
  expect(wrong).toEqual([])
})

test('the check sees both ways of naming a package', () => {
  const file = join(packagesDir, 'core/tests/features/world/example.ts')
  expect(namedPackages(file, "import { x } from '@automataframework/2d'")).toEqual(['2d'])
  expect(namedPackages(file, "const page = new URL('../../../../2d/src/index.ts', import.meta.url)")).toEqual(['2d'])
  expect(namedPackages(file, "import { world } from '../../../src/index.ts'")).toEqual(['core'])
})

test('tools reach the extension catalog and extensions reach core and the optional shell', () => {
  const reach = reaches(packages)
  expect(reach.get('tools')?.has('extensions')).toBe(true)
  expect(reach.get('extensions')?.has('core')).toBe(true)
  expect(reach.get('extensions')?.has('shell')).toBe(true)
})
