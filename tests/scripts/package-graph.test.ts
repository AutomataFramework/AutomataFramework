import { describe, expect, test } from 'bun:test'
import {
  classifyChangedFile,
  localBrowser3DPackages,
  packageOf,
  reachedBy,
  reaches,
  readPackages,
  readsFile,
  unitReads,
} from '../../scripts/package-graph.ts'
import * as selector from '../../scripts/select-browser-tests.ts'

const packages = readPackages()

test('every folder under packages/ is read, and the browser selector shares this graph', () => {
  expect(Object.keys(packages)).toContain('core')
  expect(packages.core?.name).toBe('@automataframework/core')
  for (const name of localBrowser3DPackages) expect(Object.keys(packages)).toContain(name)
  expect(selector.reachedBy).toBe(reachedBy)
  expect(selector.classifyChangedFile).toBe(classifyChangedFile)
})

test('reaches and reachedBy are the same edges, read from either end', () => {
  const small = {
    base: { name: '@automataframework/base' },
    middle: { name: '@automataframework/middle', devDependencies: { '@automataframework/base': 'workspace:*' } },
    top: { name: '@automataframework/top', peerDependencies: { '@automataframework/middle': 'workspace:*' } },
  }
  expect([...(reaches(small).get('top') ?? [])].toSorted()).toEqual(['base', 'middle', 'top'])
  expect([...(reachedBy(small).get('base') ?? [])].toSorted()).toEqual(['base', 'middle', 'top'])
  expect([...(reachedBy(small).get('top') ?? [])]).toEqual(['top'])
})

test('a file belongs to a package only from inside its folder', () => {
  expect(packageOf('packages/core/README.md', packages)).toBe('core')
  for (const file of ['packages/core', 'packages/nothing/a.ts', 'packages/constructor/a.ts', 'scripts/core/a.ts'])
    expect(packageOf(file, packages)).toBeUndefined()
})

test('a changed file is a note, reach, one spec, a unit test or a doubt', () => {
  const kind = (file: string) => classifyChangedFile(file, packages)?.kind ?? 'note'
  expect(kind('docs/queue.md')).toBe('note')
  expect(kind('CLAUDE.md')).toBe('note')
  expect(kind('CHANGELOG.md')).toBe('note')
  expect(classifyChangedFile('packages/core/src/index.ts', packages)).toEqual({ kind: 'reach', name: 'core' })
  expect(kind('packages/shell/tests/lib/fixture.ts')).toBe('reach')
  expect(kind('packages/shell/tests/journeys/look.spec.ts')).toBe('spec')
  expect(kind('packages/shell/tests/fonts.test.ts')).toBe('unit')
  for (const file of ['AGENTS.md', 'docs/examples/sectors3D.json', 'packages/core/package.json', 'packages/core'])
    expect(kind(file)).toBe('all')
})

test('only the changelog and CLAUDE.md at the root are notes, not a file named like them', () => {
  for (const file of ['CHANGELOG.md.ts', 'packages/core/CHANGELOG.md', 'scripts/CHANGELOG.md', 'README.md'])
    expect(classifyChangedFile(file, packages)?.kind, file).toBe('all')
})

describe('what only the unit tests read', () => {
  const reach = reaches(packages)

  test('a package stands for all it reaches, and a path for the files under it alone', () => {
    expect(readsFile(['tools'], 'worlds/src/index.ts', reach)).toBe(true)
    expect(readsFile(['tools/src/check-look/'], 'tools/src/check-look/contrast.ts', reach)).toBe(true)
    expect(readsFile(['tools/src/check-look/'], 'tools/src/bin.ts', reach)).toBe(false)
    expect(readsFile(['tools/src/check-look/'], 'worlds/src/index.ts', reach)).toBe(false)
    expect(readsFile(['3d'], '2d-extra/src/index.ts', reach)).toBe(false)
  })

  test('adds no browser spec: an example still reaches its own specs alone', () => {
    expect(unitReads['world-builder']).toContain('examples-3d/')
    expect([...(reachedBy(packages).get('examples-3d') ?? [])]).toEqual(['examples-3d'])
  })
})
