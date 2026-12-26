// The diff selectors find the tests a change reaches by the workspace's package.json edges plus the written tables in
// `scripts/package-graph.ts`. This keeps those tables honest: a file in one package that names another package it does
// not reach would let a change there skip tests that can break. The unit tests of a package may also read what its
// `unitReads` row lists, and the root tests what their `rootReads` row lists (`scripts/select-unit-tests.ts`).
//
// The tools build the generated games, so check both templates against the packages reached by tools. The starter
// itself only copies these files.
import { expect, test } from 'bun:test'
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { dirname, join, relative, resolve, sep } from 'node:path'
import { reaches, readPackages, readsFile, unitReads } from '../scripts/package-graph.ts'
import { isGuard, noteReaders, rootReads } from '../scripts/select-unit-tests.ts'

const root = join(import.meta.dirname, '..')
const packagesDir = join(root, 'packages')
const packages = readPackages(root)
const names = Object.keys(packages)
const reach = reaches(packages)

function sourceFiles(folder: string): string[] {
  return readdirSync(folder, { withFileTypes: true }).flatMap((entry) => {
    const path = join(folder, entry.name)
    if (entry.isDirectory()) return ['node_modules', 'dist'].includes(entry.name) ? [] : sourceFiles(path)
    return /\.(ts|svelte)$/.test(entry.name) ? [path] : []
  })
}
const isUnitTest = (path: string) => path.endsWith('.test.ts')
const posix = (path: string) => path.replaceAll('\\', '/')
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
  const wrong: string[] = []
  for (const name of names)
    for (const path of sourceFiles(join(packagesDir, name)).filter((file) => !isUnitTest(file))) {
      const reader = template.test(posix(relative(packagesDir, path))) ? 'tools' : name
      const text = readFileSync(path, 'utf8')
      for (const other of namedPackages(path, text))
        if (names.includes(other) && !reach.get(reader)?.has(other))
          wrong.push(`${relative(root, path)} names ${other}, which ${reader} does not reach`)
    }
  expect(wrong).toEqual([])
})

// A comment that names a file reads nothing. Only whole lines count, so a `//` inside a string hides no name.
const withoutComments = (text: string) => text.replace(/^\s*(?:\/\/|\/?\*).*$/gm, '')

// This one resolves any package name for a bundle, so the names in its text are no edges of its own.
const resolver = join(root, 'tests/lib/bundle.ts')

/**
 * Each file under `packages/` that a unit test names beyond `entries`: by an npm name, by a relative path, or for a root
 * test, by a path from the root. Follows the files it names under `tests/` and `scripts/`, and the ones an entry with a
 * path covers, because such an entry does not stand for what those files import.
 */
function unlisted(file: string, entries: readonly string[], text = readFileSync(file, 'utf8')): string[] {
  const wrong = new Set<string>()
  const seen = new Set<string>()
  const follow = (path: string, source: string) => {
    const content = withoutComments(source)
    const visit = (target: string) => {
      const inPackages = posix(relative(packagesDir, target))
      const isCode = existsSync(target) && statSync(target).isFile() && /\.m?ts$|\.mjs$/.test(target)
      if (inPackages.startsWith('..')) {
        if (isCode && /^(tests|scripts)\//.test(posix(relative(root, target))) && target !== resolver) enter(target)
        return
      }
      const owner = inPackages.split('/')[0] ?? ''
      if (!names.includes(owner)) return
      const whole = entries.filter((entry) => !entry.includes('/'))
      if (readsFile(whole, inPackages, reach)) return
      // A folder named whole counts as its files, so `examples-3d` is covered by `examples-3d/`.
      const covered = readsFile(entries, inPackages, reach) || readsFile(entries, `${inPackages}/`, reach)
      if (!covered) wrong.add(`${posix(relative(root, path))} names ${inPackages}`)
      else if (isCode) enter(target)
    }
    for (const match of content.matchAll(/@automataframework\/([\w-]+)/g)) visit(join(packagesDir, match[1] ?? ''))
    for (const match of content.matchAll(/['"`](\.\.?\/[^'"`$]*)/g)) visit(resolve(dirname(path), match[1] ?? ''))
    if (!path.startsWith(packagesDir))
      for (const match of content.matchAll(/['"`]((?:packages|tests|scripts)\/[^'"`$\s]*)/g))
        visit(join(root, match[1] ?? ''))
  }
  const enter = (path: string) => {
    if (seen.has(path)) return
    seen.add(path)
    follow(path, readFileSync(path, 'utf8'))
  }
  seen.add(file)
  follow(file, text)
  return [...wrong]
}

test("no unit test names a package outside its reach and its package's `unitReads` row", () => {
  const wrong = names.flatMap((name) =>
    sourceFiles(join(packagesDir, name))
      .filter(isUnitTest)
      .flatMap((path) => unlisted(path, [name, ...(unitReads[name] ?? [])])),
  )
  expect([...new Set(wrong)]).toEqual([])
})

test('no root test names a package outside its `rootReads` row', () => {
  const wrong = Object.entries(rootReads).flatMap(([file, entries]) =>
    entries === '*' ? [] : unlisted(join(root, file), entries).map((line) => `${file}: ${line}`),
  )
  expect(wrong).toEqual([])
})

test('the unit check fails on an unlisted package, however the test names it', () => {
  const file = join(packagesDir, 'core/tests/example.test.ts')
  const check = (text: string, entries: string[]) => unlisted(file, entries, text)
  expect(check("import { x } from '@automataframework/2d'", ['core'])).toHaveLength(1)
  expect(check("import { x } from '../../tools/src/bin.ts'", ['core'])).toHaveLength(1)
  expect(check("import { x } from '../../tools/src/bin.ts'", ['core', 'tools'])).toEqual([])
  // Reached through a helper under the root's `tests/`.
  expect(check("import { x } from '../../../tests/lib/prepared-content.ts'", ['core']).join()).toContain(
    'world-builder',
  )
  // A path covers its own files, but not a package that one of them imports.
  const game = "import { x } from '../../examples-3d/physics/src/game.ts'"
  expect(check(game, ['core', 'examples-3d/']).join()).toContain('names physics')
})

test('every note a package unit test reads is in `noteReaders`', () => {
  const read = names.flatMap((name) =>
    sourceFiles(join(packagesDir, name))
      .filter(isUnitTest)
      .flatMap((path) =>
        [...readFileSync(path, 'utf8').matchAll(/['"`](?:\.\.\/)+(docs\/[^'"`$]+\.md)['"`]/g)].map((match) => [
          match[1],
          posix(relative(root, path)),
        ]),
      ),
  )
  expect(read.length).toBeGreaterThan(0)
  expect(read.filter(([note = '', reader]) => noteReaders[note] !== reader)).toEqual([])
  for (const reader of Object.values(noteReaders)) expect(isGuard(reader)).toBe(false)
})

// The selector tests also pass paths as made-up changes, so there only a path handed to a file or path call is a read.
const pathsAsData = new Set(
  ['package-graph', 'select-browser-tests', 'select-unit-tests'].map((name) => `tests/scripts/${name}.test.ts`),
)

/** Each note or folder of notes under `docs/` that a root test reads. A folder ends in `/`. */
function notesRead(file: string, text: string): string[] {
  const quoted =
    /(\b(?:join|resolve|URL|file|\w+Sync|readFile|readdir)\(\s*(?:[\w.]+,\s*)?)?['"`](?:\.\.?\/)*(docs(?:\/[^'"`$]*)?)(?=['"`$])/g
  return [...withoutComments(text).matchAll(quoted)].flatMap(([, call, path = '']) => {
    if (call === undefined && pathsAsData.has(file)) return []
    if (path.endsWith('.md') || path.endsWith('/')) return [path]
    // Any other kind of file is not a note, so a change to it runs everything.
    return /\.\w+$/.test(path) ? [] : [`${path}/`]
  })
}
const unlistedNotes = (file: string, text: string) =>
  notesRead(file, text).filter(
    (path) => !Object.entries(noteReaders).some(([note, reader]) => reader === file && path.startsWith(note)),
  )

test('every note a root test outside the guards reads is in `noteReaders`', () => {
  const tests = sourceFiles(join(root, 'tests'))
    .map((path) => posix(relative(root, path)))
    .filter((path) => isUnitTest(path) && !isGuard(path))
  const read = tests.flatMap((file) => notesRead(file, readFileSync(join(root, file), 'utf8')))
  expect(read).toContain('docs/superpowers/flaky/')
  expect(tests.flatMap((file) => unlistedNotes(file, readFileSync(join(root, file), 'utf8')))).toEqual([])
})

test('the note check fails on an unlisted note, however the test names it', () => {
  const file = 'tests/looks/look.test.ts'
  for (const [text, path] of [
    ["readFileSync('docs/queue.md', 'utf8')", 'docs/queue.md'],
    ["const note = 'docs/queue.md'", 'docs/queue.md'],
    ["new URL('../../docs/queue.md', import.meta.url)", 'docs/queue.md'],
    ["join(root, 'docs/superpowers/flaky', record)", 'docs/superpowers/flaky/'],
    ['readFileSync(`docs/superpowers/flaky/${record}`)', 'docs/superpowers/flaky/'],
    ["join(root, 'docs', 'queue.md')", 'docs/'],
  ] as const)
    expect(unlistedNotes(file, text), text).toEqual([path])
  expect(unlistedNotes(file, "readFileSync('docs/examples/sectors3D.json')")).toEqual([])

  const selectorTest = 'tests/scripts/select-browser-tests.test.ts'
  expect(unlistedNotes(selectorTest, "select(input(['docs/queue.md']))")).toEqual([])
  expect(unlistedNotes(selectorTest, "join(root, 'docs/superpowers/flaky', record)")).toEqual([])
  expect(unlistedNotes(selectorTest, "existsSync(join(root, 'docs/queue.md'))")).toEqual(['docs/queue.md'])
})

test('the check sees both ways of naming a package', () => {
  const file = join(packagesDir, 'core/tests/features/world/example.ts')
  expect(namedPackages(file, "import { x } from '@automataframework/2d'")).toEqual(['2d'])
  expect(namedPackages(file, "const page = new URL('../../../../2d/src/index.ts', import.meta.url)")).toEqual(['2d'])
  expect(namedPackages(file, "import { world } from '../../../src/index.ts'")).toEqual(['core'])
})

test('tools reach the extension catalog and extensions reach core and the optional shell', () => {
  expect(reach.get('tools')?.has('extensions')).toBe(true)
  expect(reach.get('extensions')?.has('core')).toBe(true)
  expect(reach.get('extensions')?.has('shell')).toBe(true)
})
