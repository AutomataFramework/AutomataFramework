import { describe, expect, test } from 'bun:test'
import { localBrowser3DPackages, readPackages } from '../../scripts/package-graph.ts'
import { browserArguments } from '../../scripts/test-browser.ts'

const packages = Object.keys(readPackages())
const run = (...args: string[]) => browserArguments(args, packages)

describe('pnpm test:browser:3d', () => {
  test('runs all six 3D packages when none is named', () => {
    expect(run('--3d')).toEqual([
      'packages/examples-3d/',
      'packages/3d/',
      'packages/sample-3d/',
      'packages/worlds/',
      'packages/physics/',
      'packages/characters-3d/',
    ])
  })

  test('runs only the packages named, once each, and passes options on', () => {
    expect(run('--3d', 'examples-3d', '3d', '3d', '--project=tablet')).toEqual([
      'packages/examples-3d/',
      'packages/3d/',
      '--project=tablet',
    ])
    expect(run('--3d', '--project=tablet')).toHaveLength(localBrowser3DPackages.length + 1)
  })

  test('refuses a package that CI already runs', () => {
    expect(() => run('--3d', 'shell')).toThrow('shell is not one of examples-3d')
  })
})

describe('pnpm test:browser:pkg', () => {
  test('runs any package named', () => {
    expect(run('--package', 'shell', 'worlds')).toEqual(['packages/shell/', 'packages/worlds/'])
  })

  test('refuses an unknown package, no package and no mode', () => {
    expect(() => run('--package', 'nothing')).toThrow('nothing is not one of')
    expect(() => run('--package', '--project=tablet')).toThrow('Name a package')
    expect(() => run('shell')).toThrow('Start with --3d or --package')
  })
})

test('each filter matches the specs of its own package alone', () => {
  const specs = ['packages/*/tests/**/*.spec.ts', 'packages/examples-3d/*/tests/**/*.spec.ts'].flatMap((pattern) =>
    Array.from(new Bun.Glob(pattern).scanSync('.'), (path) => path.replaceAll('\\', '/')),
  )
  for (const name of localBrowser3DPackages) {
    // Playwright reads a filter as a regular expression, matched anywhere in the path.
    const found = specs.filter((path) => new RegExp(run('--3d', name)[0] ?? '', 'gi').test(`/work/${path}`))
    expect(found.length).toBeGreaterThan(0)
    expect([...new Set(found.map((path) => path.split('/')[1]))]).toEqual([name])
  }
})
