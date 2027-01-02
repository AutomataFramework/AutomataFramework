import { describe, expect, test } from 'bun:test'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join, relative, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import config from '../../playwright.config.ts'
import webkit from '../../playwright.webkit.config.ts'
import { mergeTimes } from '../../scripts/browser-times.ts'
import { localBrowser3DPackages } from '../../scripts/package-graph.ts'
import {
  alone,
  defaultWorkers,
  estimate,
  gather,
  pack,
  packBySum,
  pairKey,
  playwrightOrder,
  reachedBy,
  reportPairs,
  select,
  splitAlone,
  startCost,
  type Input,
  type Manifest,
  type PackageJson,
  type Pair,
  type Readers,
} from '../../scripts/select-browser-tests.ts'

const root = fileURLToPath(new URL('../..', import.meta.url))

// The workspace's own package.json files, so the reach the tests check is the repo's real one.
const packages: Record<string, PackageJson> = Object.fromEntries(
  readdirSync(join(root, 'packages')).map((name) => [
    name,
    JSON.parse(readFileSync(join(root, 'packages', name, 'package.json'), 'utf8')) as PackageJson,
  ]),
)

function specFiles(folder: string): string[] {
  return readdirSync(folder, { withFileTypes: true }).flatMap((entry) => {
    const path = join(folder, entry.name)
    if (entry.isDirectory()) return entry.name === 'node_modules' ? [] : specFiles(path)
    return entry.name.endsWith('.spec.ts') ? [path] : []
  })
}
const packagesRoot = join(root, 'packages')
const files = specFiles(packagesRoot)
  .map((path) => relative(packagesRoot, path).replaceAll(sep, '/'))
  .toSorted()
// Use the same project filters as Playwright so deleted files and profiles cannot keep stale weights.
function matches(file: string, patterns: typeof config.testMatch) {
  const list = Array.isArray(patterns) ? patterns : [patterns]
  return list.some((pattern) => (typeof pattern === 'string' ? new Bun.Glob(pattern).match(file) : pattern?.test(file)))
}
const pairs: Pair[] = files.flatMap((file) =>
  config
    .projects!.filter(
      (project) => matches(file, project.testMatch ?? config.testMatch) && !matches(file, project.testIgnore),
    )
    .map((project) => ({ project: project.name!, file })),
)
const keys = pairs.map(pairKey).toSorted()
const isAloneKey = (key: string) => (key.split(' › ')[1] ?? '') in alone

function input(changed: string[], more: Partial<Input> = {}): Input {
  return {
    event: 'pull_request',
    parents: 2,
    changed,
    pairs,
    onlyChanged: [],
    packages,
    times: {},
    errors: [],
    pieces: 6,
    ...more,
  }
}

// The packages whose specs a manifest chose.
const chosenPackages = (manifest: Manifest) =>
  [...new Set(manifest.pairs.map((key) => key.split(' › ')[1]?.split('/')[0]))].toSorted()
const specsOf = (name: string) => keys.filter((key) => key.includes(` › ${name}/`))

test('hall content selects the three example profiles', () => {
  const result = select(input(['packages/examples-3d/sectors/public/content/hall.json']))
  expect(result.pairs).toEqual(specsOf('examples-3d'))
  expect(result.pairs.filter((key) => key.endsWith('/sectors.spec.ts'))).toHaveLength(3)
})

const broken = () => {
  throw new Error('it broke')
}

function everything(manifest: Manifest) {
  expect(manifest.mode).toBe('all')
  expect(manifest.pairs).toEqual(keys)
}
const pieceWeight = (piece: string[], weights: Record<string, number>) =>
  piece.reduce((sum, key) => sum + (weights[key] ?? 0), 0)

test('the test list really holds specs from every package, so the cases below mean something', () => {
  expect([...new Set(pairs.map((pair) => pair.file.split('/')[0]))].toSorted()).toEqual([
    '2d',
    '3d',
    'characters',
    'core',
    'examples-3d',
    'extensions',
    'physics',
    'sample-3d',
    'shell',
    'tools',
    'world-builder',
    'worlds',
  ])
})

describe('sized: a change runs the specs that reach it (AC1)', () => {
  test('a shell src file gives every 3d, characters, examples-3d, extensions, physics, sample-3d, shell, tools, world-builder and worlds spec and no core, 2d or art spec', () => {
    const manifest = select(input(['packages/shell/src/start/start.ts']))
    expect(manifest.mode).toBe('some')
    expect(chosenPackages(manifest)).toEqual([
      '3d',
      'characters',
      'examples-3d',
      'extensions',
      'physics',
      'sample-3d',
      'shell',
      'tools',
      'world-builder',
      'worlds',
    ])
    expect(manifest.pairs).toEqual(
      [
        ...specsOf('3d'),
        ...specsOf('characters'),
        ...specsOf('examples-3d'),
        ...specsOf('extensions'),
        ...specsOf('physics'),
        ...specsOf('sample-3d'),
        ...specsOf('shell'),
        ...specsOf('tools'),
        ...specsOf('world-builder'),
        ...specsOf('worlds'),
      ].toSorted(),
    )
    expect(manifest.why.join('\n')).toContain('packages/shell/src/start/start.ts')
  })

  test('a 2d src file gives every 2d, 3d, characters, examples-3d, extensions, physics, sample-3d, shell, tools, world-builder and worlds spec and no core or art spec', () => {
    const manifest = select(input(['packages/2d/src/index.ts']))
    expect(manifest.mode).toBe('some')
    expect(chosenPackages(manifest)).toEqual([
      '2d',
      '3d',
      'characters',
      'examples-3d',
      'extensions',
      'physics',
      'sample-3d',
      'shell',
      'tools',
      'world-builder',
      'worlds',
    ])
    expect(manifest.pairs).toEqual(
      [
        ...specsOf('2d'),
        ...specsOf('3d'),
        ...specsOf('characters'),
        ...specsOf('examples-3d'),
        ...specsOf('extensions'),
        ...specsOf('physics'),
        ...specsOf('sample-3d'),
        ...specsOf('shell'),
        ...specsOf('tools'),
        ...specsOf('world-builder'),
        ...specsOf('worlds'),
      ].toSorted(),
    )
  })

  test('a 3d source change selects the 3d, characters, examples-3d, physics, sample-3d, tools, world-builder and worlds browser specs', () => {
    expect(select(input(['packages/3d/src/index.ts'])).pairs).toEqual(
      [
        ...specsOf('3d'),
        ...specsOf('characters'),
        ...specsOf('examples-3d'),
        ...specsOf('physics'),
        ...specsOf('sample-3d'),
        ...specsOf('tools'),
        ...specsOf('world-builder'),
        ...specsOf('worlds'),
      ].toSorted(),
    )
  })

  test('worlds journeys follow the packages that supply routes, scenes and physics', () => {
    const journey = { project: 'small-phone', file: 'worlds/tests/journeys/world.spec.ts' }
    for (const name of ['core', '3d', 'extensions', 'physics', 'worlds']) {
      const result = select(input([`packages/${name}/src/index.ts`]))
      expect(result.pairs, name).toContain(pairKey(journey))
    }
  })

  test('physics changes select the 3D, characters, examples-3d, physics, sample-3d, tools, world-builder and worlds journeys', () => {
    expect(select(input(['packages/physics/src/index.ts'])).pairs).toEqual(
      [
        ...specsOf('3d'),
        ...specsOf('characters'),
        ...specsOf('examples-3d'),
        ...specsOf('physics'),
        ...specsOf('sample-3d'),
        ...specsOf('tools'),
        ...specsOf('world-builder'),
        ...specsOf('worlds'),
      ].toSorted(),
    )
  })

  test('a core src file gives every browser spec', () => {
    const manifest = select(input(['packages/core/src/index.ts']))
    expect(manifest.mode).toBe('some')
    expect(manifest.pairs).toEqual(keys)
  })

  test('art changes reach the browser journeys of its consumers', () => {
    const manifest = select(input(['packages/art/src/index.ts']))
    expect(manifest.mode).toBe('some')
    expect(manifest.pairs).toEqual(
      ['3d', 'characters', 'examples-3d', 'physics', 'sample-3d', 'tools', 'world-builder', 'worlds']
        .flatMap((name) => specsOf(name))
        .toSorted(),
    )
  })

  test('one changed spec gives that file on each of its profiles and nothing else', () => {
    const manifest = select(input(['packages/shell/tests/journeys/look.spec.ts']))
    expect(manifest.mode).toBe('some')
    expect(manifest.pairs).toEqual([
      '[phone-webkit] › shell/tests/journeys/look.spec.ts',
      '[small-phone] › shell/tests/journeys/look.spec.ts',
    ])
  })

  test('one changed unit test gives none, and says why', () => {
    const manifest = select(input(['packages/shell/tests/features/formats/page.test.ts']))
    expect(manifest).toMatchObject({ mode: 'none', pairs: [] })
    expect(manifest.pieces.every((piece) => piece.length === 0)).toBe(true)
    expect(manifest.why.join('\n')).toContain('page.test.ts')
  })

  test('the shell fixture gives every shell journey and the newcomer journey', () => {
    const manifest = select(input(['packages/shell/tests/lib/fixture.ts']))
    expect(manifest.mode).toBe('some')
    for (const wanted of keys.filter((key) => key.includes(' › shell/tests/journeys/') || key.includes('newcomer')))
      expect(manifest.pairs).toContain(wanted)
  })

  test("whatever Playwright's own import graph reaches is always added", () => {
    const extra = { project: 'small-phone', file: 'core/tests/features/world/world.spec.ts' }
    const manifest = select(input(['packages/examples-3d/sectors/public/content/hall.json'], { onlyChanged: [extra] }))
    expect(manifest.pairs).toEqual([...specsOf('examples-3d'), pairKey(extra)].toSorted())
    expect(manifest.why.join('\n')).toContain("Playwright's import graph")
  })

  test('notes beside code change nothing', () => {
    const manifest = select(
      input(['docs/queue.md', 'CLAUDE.md', 'packages/examples-3d/sectors/public/content/hall.json']),
    )
    expect(manifest.pairs).toEqual(specsOf('examples-3d'))
  })

  test('a changelog entry beside a package change leaves the run sized', () => {
    const manifest = select(input(['CHANGELOG.md', 'packages/worlds/src/index.ts']))
    expect(manifest.mode).toBe('some')
    expect(manifest.pairs).toEqual(select(input(['packages/worlds/src/index.ts'])).pairs)
  })

  test('notes alone give none, and say why', () => {
    for (const note of ['docs/superpowers/audits/gate-1/README.md', 'CHANGELOG.md', 'CLAUDE.md']) {
      const manifest = select(input([note]))
      expect(manifest).toMatchObject({ mode: 'none', pairs: [] })
      expect(manifest.pieces).toEqual(Array.from({ length: 6 }, () => []))
      expect(manifest.why.join('\n')).toContain(note)
    }
  })

  test('the reach table: who reaches each package', () => {
    const reach = reachedBy(packages)
    const sorted = (name: string) => [...(reach.get(name) ?? [])].toSorted()
    expect(sorted('core')).toEqual([
      '2d',
      '3d',
      'characters',
      'cloth',
      'core',
      'examples-3d',
      'extensions',
      'physics',
      'rooms',
      'rust-baker',
      'sample-3d',
      'shell',
      'tools',
      'world-builder',
      'worlds',
    ])
    expect(sorted('3d')).toEqual([
      '3d',
      'characters',
      'cloth',
      'examples-3d',
      'physics',
      'rust-baker',
      'sample-3d',
      'tools',
      'world-builder',
      'worlds',
    ])
    expect(sorted('physics')).toEqual([
      '3d',
      'characters',
      'cloth',
      'examples-3d',
      'physics',
      'rust-baker',
      'sample-3d',
      'tools',
      'world-builder',
      'worlds',
    ])
    expect(sorted('2d')).toEqual([
      '2d',
      '3d',
      'characters',
      'cloth',
      'examples-3d',
      'extensions',
      'physics',
      'rust-baker',
      'sample-3d',
      'shell',
      'tools',
      'world-builder',
      'worlds',
    ])
    expect(sorted('shell')).toEqual([
      '3d',
      'characters',
      'cloth',
      'examples-3d',
      'extensions',
      'physics',
      'rust-baker',
      'sample-3d',
      'shell',
      'tools',
      'world-builder',
      'worlds',
    ])
    expect(sorted('extensions')).toEqual([
      '3d',
      'characters',
      'cloth',
      'examples-3d',
      'extensions',
      'physics',
      'rust-baker',
      'sample-3d',
      'shell',
      'tools',
      'world-builder',
      'worlds',
    ])
    expect(sorted('cloth')).toEqual(['cloth', 'examples-3d'])
    expect(sorted('characters')).toEqual(['characters', 'examples-3d', 'sample-3d', 'tools'])
    expect(specsOf('examples-3d').some((path) => path.endsWith('props.spec.ts'))).toBe(true)
    for (const name of ['camera', 'orbit'])
      expect(specsOf('examples-3d').filter((path) => path.endsWith('/' + name + '.spec.ts'))).toHaveLength(3)
    expect(sorted('world-builder')).toEqual([
      '3d',
      'characters',
      'cloth',
      'examples-3d',
      'physics',
      'rust-baker',
      'sample-3d',
      'tools',
      'world-builder',
      'worlds',
    ])
    expect(sorted('create-automata')).toEqual(['create-automata', 'sample-3d', 'tools'])
    expect(sorted('worlds')).toEqual(['examples-3d', 'sample-3d', 'tools', 'worlds'])
    expect(sorted('tools')).toEqual(['sample-3d', 'tools'])
    expect(sorted('art')).toEqual([
      '3d',
      'art',
      'characters',
      'cloth',
      'examples-3d',
      'physics',
      'rust-baker',
      'sample-3d',
      'tools',
      'world-builder',
      'worlds',
    ])
    expect(sorted('rust-baker')).toEqual(['rust-baker'])
  })
})

test('every example is judged by its own folder: a spec is itself, and its game reaches the example specs', () => {
  for (const name of readdirSync(join(root, 'packages/examples-3d'), { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && entry.name !== 'node_modules')
    .map((entry) => entry.name)) {
    const example = `packages/examples-3d/${name}`
    for (const file of ['src/main.ts', 'public/automata.json', 'messages/en.json', 'index.html', 'tests/helper.ts'])
      expect(select(input([`${example}/${file}`])).pairs, `${name}/${file}`).toEqual(specsOf('examples-3d'))
    everything(select(input([`${example}/SOURCE.md`])))
  }
  expect(select(input(['packages/examples-3d/looks/tests/looks.spec.ts'])).pairs).toEqual(
    keys.filter((key) => key.endsWith('examples-3d/looks/tests/looks.spec.ts')),
  )
})

describe('any doubt runs everything (AC2)', () => {
  for (const file of [
    'pnpm-lock.yaml',
    'package.json',
    'packages/shell/package.json',
    '.github/workflows/ci.yml',
    'playwright.config.ts',
    'packages/shell/tests/fixtures/game/main.ts',
    'packages/shell/vite.config.ts',
    'packages/create-automata/template/src/main.ts',
    'tests/lib/bundle.ts',
    'scripts/preview.ts',
    'tsconfig.json',
    'packages/shell/README.md',
    'packages/shell/tests/golden/menu.png',
    'packages/nothing/src/index.ts',
    'packages/shell',
    'odd-file',
  ])
    test(`${file} runs everything, and says which file`, () => {
      const manifest = select(input([file, 'packages/examples-3d/sectors/public/content/hall.json']))
      everything(manifest)
      expect(manifest.why.join('\n')).toContain(file)
    })

  test('a head with one parent runs everything', () => {
    const manifest = select(input(['packages/examples-3d/sectors/public/content/hall.json'], { parents: 1 }))
    everything(manifest)
    expect(manifest.why.join('\n')).toContain('parent')
  })

  test('an empty diff runs everything', () => {
    everything(select(input([])))
  })

  test('a deleted spec that matches no pair runs everything, even beside a note or a unit test', () => {
    const deleted = 'packages/shell/tests/journeys/deleted.spec.ts'
    for (const beside of [[], ['docs/queue.md'], ['packages/shell/tests/features/formats/page.test.ts']])
      everything(select(input([deleted, ...beside])))
  })

  test('a src change that reaches no test runs everything', () => {
    const manifest = select(
      input(['packages/create-automata/src/index.ts'], {
        pairs: pairs.filter((pair) => !pair.file.startsWith('tools/') && !pair.file.startsWith('sample-3d/')),
      }),
    )
    expect(manifest.mode).toBe('all')
    expect(manifest.why.join('\n')).toContain('reaches no browser test')
  })

  test('a src change that reaches no test runs everything, even beside a change that chooses some', () => {
    const manifest = select(
      input(['packages/create-automata/src/index.ts', 'packages/shell/tests/journeys/look.spec.ts'], {
        pairs: pairs.filter((pair) => !pair.file.startsWith('tools/') && !pair.file.startsWith('sample-3d/')),
      }),
    )
    expect(manifest.mode).toBe('all')
    expect(manifest.why.join('\n')).toContain('create-automata/src/index.ts')
    expect(manifest.why.join('\n')).toContain('reaches no browser test')
  })

  test('an error from any input runs everything', () => {
    everything(
      select(input(['packages/examples-3d/sectors/public/content/hall.json'], { errors: ['git diff: bad revision'] })),
    )
  })

  const readers: Readers = {
    event: () => 'pull_request',
    parents: () => 2,
    changed: () => ['packages/examples-3d/sectors/public/content/hall.json'],
    pairs: () => pairs,
    onlyChanged: () => [],
    packages: () => packages,
    times: () => ({}),
  }
  test('the readers as they are give a sized run', () => {
    expect(select(gather(readers, 6)).mode).toBe('some')
  })
  for (const name of ['parents', 'changed', 'onlyChanged', 'packages', 'times'] as const)
    test(`a thrown error reading ${name} runs everything, and names it`, () => {
      const manifest = select(gather({ ...readers, [name]: broken }, 6))
      everything(manifest)
      expect(manifest.why.join('\n')).toContain(`${name}: it broke`)
    })
  test('without the test list nothing can be chosen, so it throws and the piece fails', () => {
    expect(() => gather({ ...readers, pairs: broken }, 6)).toThrow('it broke')
  })
})

const is3D = (key: string) => localBrowser3DPackages.some((name) => key.includes(` › ${name}/`))
const push = (changed: string[], more: Partial<Input> = {}) => select(input(changed, { event: 'push', ...more }))
describe('a merge into main is sized like a pull request (owner, 2026-12-23)', () => {
  test('a merge of two parents runs what a pull request with the same change runs', () => {
    for (const file of ['packages/worlds/src/index.ts', 'packages/shell/tests/journeys/look.spec.ts'])
      expect(push([file])).toEqual(select(input([file])))
    expect(push(['packages/worlds/src/index.ts']).mode).toBe('some')
  })

  test('a merge of notes alone runs no browser test, and an empty one runs everything', () => {
    expect(push(['docs/superpowers/audits/gate-1/README.md'])).toMatchObject({ mode: 'none', pairs: [] })
    everything(push([]))
  })

  test('a push that is not a merge, a root change or a reader error runs everything', () => {
    everything(push(['packages/worlds/src/index.ts'], { parents: 1 }))
    everything(push(['packages/worlds/src/index.ts'], { errors: ['changed: it broke'] }))
    for (const file of ['pnpm-lock.yaml', '.github/workflows/ci.yml', 'odd-file']) everything(push([file]))
  })

  test('the parents, the change and the import graph are read on a push, and an error in one runs everything', () => {
    const extra = { project: 'small-phone', file: 'core/tests/features/world/world.spec.ts' }
    const readers: Readers = {
      event: () => 'push',
      parents: () => 2,
      changed: () => ['packages/worlds/src/index.ts'],
      pairs: () => pairs,
      onlyChanged: () => [extra],
      packages: () => packages,
      times: () => ({}),
    }
    const manifest = select(gather(readers, 10))
    expect(manifest.mode).toBe('some')
    expect(manifest.pairs).toContain(pairKey(extra))
    for (const name of ['parents', 'changed', 'onlyChanged'] as const)
      everything(select(gather({ ...readers, [name]: broken }, 10)))
  })

  test('any other event runs everything whatever changed', () => {
    everything(push(['packages/shell/tests/features/formats/page.test.ts'], { event: 'workflow_dispatch' }))
  })
})

test('the Mac WebKit gate selects the camera journeys and sustained walkthroughs', () => {
  const journeys = JSON.parse(readFileSync(join(root, 'tests/characterization/journeys.snap'), 'utf8')) as string[]
  const selected = journeys.filter((title) =>
    webkit.projects!.some(
      (project) =>
        project.use?.browserName === 'webkit' &&
        matches(title.split(' / ')[0]!, project.testMatch) &&
        (!project.grep || [project.grep].flat().some((pattern) => pattern.test(title))),
    ),
  )
  expect(selected.filter((title) => title.includes('/radial-budget.spec.ts / '))).toHaveLength(8)
  expect(selected.filter((title) => title.includes('/radial-tiles.spec.ts / '))).toHaveLength(2)
  expect(selected.filter((title) => title.includes('/moving-camera.spec.ts / '))).toHaveLength(4)
  expect(selected.filter((title) => title.includes('sustained play in world'))).toHaveLength(7)
  expect(selected.filter((title) => title.includes('sustained play in figure'))).toHaveLength(7)
})

describe('the 3D packages are left out of CI (owner, 2026-12-23)', () => {
  const excludePackages = [...localBrowser3DPackages]
  const ci = (changed: string[], more: Partial<Input> = {}) =>
    select(input(changed, { event: 'push', excludePackages, pieces: 10, ...more }))

  const excluded = keys.filter(is3D)
  const kept = keys.filter((key) => !is3D(key))

  test('a full CI run keeps every pair outside the 3D packages', () => {
    expect(excluded.length).toBeGreaterThan(0)
    expect(kept.length).toBeGreaterThan(0)
    expect(excluded.length + kept.length).toBe(keys.length)
    expect(excluded).toContain('[small-phone] › 3d/tests/features/shaders/brick.spec.ts')
    expect(excluded).toContain('[small-phone] › 3d/tests/features/shaders/vintage.spec.ts')
    expect(excluded).toContain('[small-phone] › 3d/tests/features/shaders/outline.spec.ts')
    expect(excluded).toContain('[small-phone] › 3d/tests/features/shaders/modern.spec.ts')
    expect(excluded).toContain('[small-phone] › 3d/tests/features/render-graph/graph.spec.ts')
    expect(excluded).toContain('[small-phone] › 3d/tests/features/render-graph/occlusion.spec.ts')
    expect(excluded).toContain('[small-phone] › 3d/tests/features/render-graph/seams.spec.ts')
    expect(excluded).toContain('[small-phone] › 3d/tests/features/shading/shading.spec.ts')
    expect(excluded).toContain('[small-phone] › 3d/tests/features/sprites/stage.spec.ts')
    expect(excluded).toContain('[small-phone] › 3d/tests/features/sprites/harbour.spec.ts')
    expect(excluded).toContain('[small-phone] › 3d/tests/journeys/moving-camera.spec.ts')
    expect(excluded).toContain('[small-phone] › examples-3d/world/tests/sustained.spec.ts')
    const manifest = ci(['pnpm-lock.yaml'])
    expect(manifest.mode).toBe('all')
    expect(manifest.pairs).toEqual(kept)
    expect(manifest.pairs).toContain('[small-phone] › core/tests/features/audio/sources.spec.ts')
    expect(manifest.pairs).toContain('[small-phone] › extensions/tests/features/compass/facing.spec.ts')
    expect(manifest.pairs).toContain('[small-phone] › extensions/tests/journeys/tempo.spec.ts')
    expect(manifest.pairs).toContain('[small-phone] › tools/tests/journeys/export.spec.ts')
    for (const profile of ['small-phone', 'tablet', 'computer', 'phone-webkit'])
      expect(manifest.pairs).toContain(`[${profile}] › shell/tests/journeys/credits.spec.ts`)
    for (const profile of ['small-phone', 'tablet'])
      expect(manifest.pairs).toContain(`[${profile}] › world-builder/tests/clip-import/engines.spec.ts`)
    expect(manifest.pairs).toContain('[small-phone] › shell/tests/features/mixdown/mixdown.spec.ts')
    expect(manifest.pairs).toContain('[small-phone] › 2d/tests/features/run/planes.spec.ts')
    expect(manifest.pairs).toContain('[small-phone] › 2d/tests/features/run/ground-shadow.spec.ts')
    expect(manifest.pairs).toContain('[small-phone] › 2d/tests/features/run/radial-depth.spec.ts')
    expect(manifest.pairs).toContain('[small-phone] › 2d/tests/features/run/radial-beams.spec.ts')
    expect(manifest.pairs.filter((key) => key.endsWith('/radial-budget.spec.ts'))).toEqual([
      '[computer] › 2d/tests/features/run/radial-budget.spec.ts',
    ])
    expect(manifest.pairs).toContain('[small-phone] › 2d/tests/features/run/radial-tiles.spec.ts')
    expect(manifest.pairs).toContain('[small-phone] › shell/tests/journeys/host.spec.ts')
    expect(manifest.pairs).toContain('[small-phone] › 2d/tests/features/run/path.spec.ts')
    for (const profile of ['small-phone', 'tablet'])
      expect(manifest.pairs).toContain(`[${profile}] › core/tests/features/emitters/particles.spec.ts`)
    for (const name of ['owner', 'programs', 'shaders'])
      expect(manifest.pairs).toContain(`[small-phone] › core/tests/features/render/${name}.spec.ts`)
    expect(manifest.pieces.flat().toSorted()).toEqual(manifest.pairs)
    expect(manifest.why.join('\n')).toContain(`${excluded.length} pair(s)`)
  })

  test('a change that reaches only 3D specs runs nothing and says so, instead of everything', () => {
    for (const file of [
      'packages/examples-3d/looks/src/main.ts',
      'packages/examples-3d/looks/tests/looks.spec.ts',
      'packages/examples-3d/looks/tests/pace.ts',
      'packages/worlds/tests/journeys/world.spec.ts',
    ]) {
      const manifest = ci([file])
      expect(manifest).toMatchObject({ mode: 'none', pairs: [] })
      expect(manifest.pieces).toEqual(Array.from({ length: 10 }, () => []))
      expect(manifest.why.join('\n')).toContain('pnpm test:browser:3d')
    }
  })

  test('a change that reaches both kinds runs the rest of its reach', () => {
    const manifest = ci(['packages/3d/src/index.ts'])
    expect(manifest.mode).toBe('some')
    expect(manifest.pairs).toEqual([...specsOf('tools'), ...specsOf('world-builder')].toSorted())
  })

  test('a 3D spec that the import graph adds is left out too', () => {
    const extra = { project: 'small-phone', file: 'worlds/tests/journeys/world.spec.ts' }
    expect(ci(['packages/shell/tests/journeys/look.spec.ts'], { onlyChanged: [extra] }).pairs).toEqual([
      '[phone-webkit] › shell/tests/journeys/look.spec.ts',
      '[small-phone] › shell/tests/journeys/look.spec.ts',
    ])
  })

  test('a doubt beside a 3D change still runs every other spec', () => {
    for (const changed of [['packages/examples-3d/looks/src/main.ts', 'scripts/preview.ts'], []]) {
      const manifest = ci(changed)
      expect(manifest.mode).toBe('all')
      expect(manifest.pairs).toEqual(kept)
    }
  })
})

describe('Safari stays: every profile of a chosen file comes with it (AC8)', () => {
  test('the director journey runs on phone, tablet and computer', () => {
    const file = 'extensions/tests/journeys/director.spec.ts'
    expect(select(input(['packages/' + file])).pairs).toEqual(
      ['computer', 'small-phone', 'tablet'].map((project) => pairKey({ project, file })),
    )
  })

  test('each chosen file is chosen on every profile Playwright lists for it', () => {
    for (const changed of [
      'packages/shell/src/index.ts',
      'packages/2d/src/index.ts',
      'packages/shell/tests/journeys/moves.spec.ts',
      'packages/tools/tests/journeys/newcomer.spec.ts',
    ]) {
      const manifest = select(input([changed]))
      const chosenFiles = new Set(manifest.pairs.map((key) => key.split(' › ')[1]))
      for (const pair of pairs) if (chosenFiles.has(pair.file)) expect(manifest.pairs).toContain(pairKey(pair))
    }
    const shell = select(input(['packages/shell/src/index.ts'])).pairs
    expect(shell.some((key) => key.startsWith('[tablet]'))).toBe(true)
    expect(shell.some((key) => key.startsWith('[phone-webkit]'))).toBe(true)
  })
})

describe('even pieces (AC6)', () => {
  // The sum filling, which `pack` falls back on, still balances the sums; the replay is held to its own properties below.
  test('no piece is heavier than the lightest plus the heaviest pair, for many sets of weights', () => {
    let seed = 7
    const random = () => {
      seed = (seed * 1_103_515_245 + 12_345) % 2_147_483_648
      return seed / 2_147_483_648
    }
    for (let round = 0; round < 200; round++) {
      const count = 1 + Math.floor(random() * 60)
      const chosen = keys.slice(0, count)
      const weights = Object.fromEntries(chosen.map((key) => [key, Math.floor(random() * 30_000)]))
      const pieces = packBySum(chosen, weights, 6)
      expect(pieces).toHaveLength(6)
      expect(pieces.flat().toSorted()).toEqual([...chosen].toSorted())
      const loads = pieces.map((piece) => pieceWeight(piece, weights))
      const heaviestPair = Math.max(...Object.values(weights))
      expect(Math.max(...loads)).toBeLessThanOrEqual(Math.min(...loads) + heaviestPair)
    }
  })

  test('the same input gives the same pieces, whatever order it comes in', () => {
    const weights = Object.fromEntries(keys.map((key, index) => [key, (index % 7) * 1000]))
    const once = pack(keys, weights, 6)
    expect(pack([...keys].toReversed(), weights, 6)).toEqual(once)
  })

  test('a pair with no time weighs the 90th percentile of the known ones, not their median', () => {
    const [a = '', b = '', c = '', d = '', e = '', f = ''] = keys
    // Known: 100, 200, 300, 400 and 900. The 90th percentile is 900; the median is 300.
    const known = { [a]: 100, [b]: 200, [c]: 300, [d]: 400, [e]: 900 }
    expect(pack([a, b, c, d, e, f], known, 3)).toEqual(pack([a, b, c, d, e, f], { ...known, [f]: 900 }, 3))
    expect(pack([a, b, c, d, e, f], known, 3)).not.toEqual(pack([a, b, c, d, e, f], { ...known, [f]: 300 }, 3))
  })

  test('with no times every pair weighs the same, and a small run leaves pieces empty', () => {
    const pieces = pack(keys.slice(0, 3), {}, 6)
    expect(pieces.map((piece) => piece.length)).toEqual([1, 1, 1, 0, 0, 0])
  })

  test('a time that is not a number weighs the 90th percentile, like a missing one', () => {
    const [a = '', b = '', c = '', d = ''] = keys
    const unusable = { [a]: 100, [b]: 200, [c]: 900, [d]: 'slow' as unknown as number }
    expect(pack([a, b, c, d], unusable, 3)).toEqual(pack([a, b, c, d], { [a]: 100, [b]: 200, [c]: 900 }, 3))
    expect(pack([a, b, c, d], { ...unusable, [d]: Number.NaN }, 3)).toEqual(pack([a, b, c, d], unusable, 3))
  })

  test('a manifest is packed from the recorded times', () => {
    const weights = Object.fromEntries(keys.map((key) => [key, key.includes('newcomer') ? 100_000 : 1_000]))
    const manifest = select(input(['packages/shell/src/index.ts'], { times: weights }))
    expect(manifest.pieces).toEqual(pack(manifest.pairs, weights, 6, { order: pairs.map(pairKey) }))
    // The three newcomer pairs are the heaviest, so each starts a piece of its own.
    expect(manifest.pieces.map((piece) => piece.filter((key) => key.includes('newcomer')).length)).toEqual([
      1, 1, 1, 0, 0, 0,
    ])
  })
})

// More browser pieces (`docs/superpowers/specs/2026-12-08-more-browser-pieces-design.md`): a piece is filled by how
// long it will really take, replaying the way Playwright runs it.
describe('the estimate replays a piece the way Playwright runs it (AC1)', () => {
  const [first = '', second = '', third = ''] = keys.filter((key) => !isAloneKey(key))
  const together = [first, second, third]
  const seconds = (values: number[]) =>
    Object.fromEntries(together.map((key, index) => [key, (values[index] ?? 0) * 1000]))

  test('the start cost is the measured build of the test game, 8 s, and two workers are the default', () => {
    expect(startCost).toBe(8_000)
    expect(defaultWorkers).toBe(2)
  })

  test('pairs of 60, 30 and 30 s in that order take 76 s on two workers', () => {
    expect(estimate(together, together, seconds([60, 30, 30]), 2)).toBe(76_000)
  })

  test('the listed order is what counts, not a sorted one: 30, 30, 60 take 98 s', () => {
    expect(estimate(together, together, seconds([30, 30, 60]), 2)).toBe(98_000)
    // The same weights listed the other way round.
    expect(estimate(together, [third, second, first], seconds([60, 30, 30]), 2)).toBe(98_000)
  })

  test('one pair alone takes its time plus the start', () => {
    expect(estimate([first], together, seconds([45]), 2)).toBe(53_000)
  })

  test('alone pairs come after the rest, one at a time, after one more start', () => {
    const lone = keys.filter(isAloneKey)
    expect(lone.length).toBeGreaterThanOrEqual(2)
    const [a = '', b = ''] = lone
    const times = { ...seconds([60, 30, 30]), [a]: 20_000, [b]: 24_000 }
    expect(estimate([...together, a, b], [...together, a, b], times, 2)).toBe(76_000 + 8_000 + 44_000)
    // A piece of alone pairs only: one start, then each in a row.
    expect(estimate([a, b], [a, b], times, 2)).toBe(8_000 + 44_000)
  })

  test('an empty piece takes nothing', () => {
    expect(estimate([], together, seconds([60, 30, 30]), 2)).toBe(0)
  })

  test('a pair missing from the order comes after the listed ones, by name', () => {
    expect(estimate(together, [first], seconds([60, 30, 30]), 2)).toBe(
      estimate(together, together, seconds([60, 30, 30]), 2),
    )
  })
})

// A spec in a Playwright list report, with one test per project.
const listedSpec = (file: string, projects: string[]) => ({
  file,
  tests: projects.map((projectName) => ({ projectName })),
})

describe("Playwright's order: every pair of the first project, then the next", () => {
  test('pairs are ordered by the config’s projects, files kept in their listed order', () => {
    const listed: Pair[] = [
      { project: 'computer', file: 'a.spec.ts' },
      { project: 'small-phone', file: 'a.spec.ts' },
      { project: 'small-phone', file: 'b.spec.ts' },
      { project: 'tablet', file: 'b.spec.ts' },
      { project: 'unknown', file: 'c.spec.ts' },
    ]
    expect(playwrightOrder(listed, ['small-phone', 'tablet', 'computer']).map(pairKey)).toEqual([
      '[small-phone] › a.spec.ts',
      '[small-phone] › b.spec.ts',
      '[tablet] › b.spec.ts',
      '[computer] › a.spec.ts',
      '[unknown] › c.spec.ts',
    ])
  })

  test("a report's pairs come in that order when it names its projects", () => {
    const report = {
      config: { projects: [{ name: 'small-phone' }, { name: 'tablet' }] },
      suites: [
        { specs: [listedSpec('a.spec.ts', ['small-phone', 'tablet'])] },
        { specs: [listedSpec('b.spec.ts', ['small-phone'])] },
      ],
    }
    expect(reportPairs(report).map(pairKey)).toEqual([
      '[small-phone] › a.spec.ts',
      '[small-phone] › b.spec.ts',
      '[tablet] › a.spec.ts',
    ])
  })
})

// A fixed-seed generator, so the properties below see the same thousands of weights on every run.
function seeded(start: number) {
  let seed = start
  return () => {
    seed = (seed * 1_103_515_245 + 12_345) % 2_147_483_648
    return seed / 2_147_483_648
  }
}
const order = pairs.map(pairKey)
const highest = (pieces: string[][], weights: Record<string, number>, workers = 2) =>
  Math.max(0, ...pieces.map((piece) => estimate(piece, order, weights, workers)))

describe('filled by the replay: never worse, and the same everywhere (AC2)', () => {
  // Packing every seeded selection twice can take more than five seconds on a busy runner.
  test('for 1 to 12 pieces the highest estimate is never above the sum filling’s', () => {
    const random = seeded(11)
    for (let round = 0; round < 240; round++) {
      const count = 1 + (round % 12)
      const chosen = keys.filter(() => random() < 0.8)
      const weights = Object.fromEntries(chosen.map((key) => [key, Math.floor(random() * 80_000)]))
      const options = { order, workers: 2 }
      const replayed = pack(chosen, weights, count, options)
      const summed = packBySum(chosen, weights, count)
      expect(replayed).toHaveLength(count)
      expect(replayed.flat().toSorted()).toEqual([...chosen].toSorted())
      expect(highest(replayed, weights)).toBeLessThanOrEqual(highest(summed, weights))
      // The same input, in another order, gives the same pieces.
      expect(pack([...chosen].toReversed(), weights, count, options)).toEqual(replayed)
    }
  }, 30_000)

  test('a pair with no time weighs the 90th percentile of the known ones', () => {
    const chosen = keys.slice(0, 7)
    const [missing = '', ...known] = chosen
    const weights = Object.fromEntries(known.map((key, index) => [key, (index + 1) * 10_000]))
    const ninetieth = 60_000
    expect(pack(chosen, weights, 3, { order })).toEqual(
      pack(chosen, { ...weights, [missing]: ninetieth }, 3, { order }),
    )
  })

  test('the selector packs with the listed order and the workers it is given', () => {
    const weights = Object.fromEntries(keys.map((key, index) => [key, ((index * 7919) % 50) * 1000]))
    const manifest = select(input(['pnpm-lock.yaml'], { times: weights, pieces: 10, workers: 3 }))
    expect(manifest.pieces).toEqual(pack(manifest.pairs, weights, 10, { order, workers: 3 }))
    expect(select(input(['pnpm-lock.yaml'], { times: weights })).pieces).toEqual(
      pack(manifest.pairs, weights, 6, { order, workers: 2 }),
    )
  })
})

describe('browser timing baseline', () => {
  const baseline: Record<string, number> = JSON.parse(
    readFileSync(join(root, 'scripts/browser-times-baseline.json'), 'utf8'),
  )
  const baselineKeys = Object.keys(baseline)

  test('finite recordings win, including zero, without changing either input', () => {
    const recorded = Object.freeze({ current: 3, zero: 0, newPair: 7, invalid: Number.NaN, infinite: Infinity })
    const fallback = Object.freeze({ current: 12, zero: 10, missing: 9, invalid: 8, infinite: 6 })
    expect(mergeTimes(recorded, fallback)).toEqual({
      current: 3,
      zero: 0,
      missing: 9,
      invalid: 8,
      infinite: 6,
      newPair: 7,
    })
    expect(mergeTimes({}, fallback)).toEqual(fallback)
    expect(mergeTimes({ invalid: Number.NaN }, {})).toEqual({})
  })

  test('the 333 recorded pairs have sorted keys and positive integer milliseconds', () => {
    expect(baselineKeys).toHaveLength(333)
    expect(baselineKeys).toEqual(baselineKeys.toSorted())
    for (const [key, time] of Object.entries(baseline)) {
      expect(keys).toContain(key)
      expect(key).toMatch(/^\[[\w-]+\] › [\w./-]+\.spec\.ts$/)
      expect(Number.isSafeInteger(time) && time > 0).toBe(true)
    }
  })

  test('the pairs CI runs fit ten shards including the single-worker phase', () => {
    // Playwright lists a file when the first project that includes it runs.
    // Computer-only live-content therefore follows the files shared with the phone.
    const projects = ['small-phone', 'tablet', 'computer', 'phone-webkit']
    const ciKeys = baselineKeys.filter((key) => !is3D(key))
    const listed = projects.flatMap((project) => ciKeys.filter((key) => key.startsWith(`[${project}] › `)))
    const listedFiles = new Set(listed.map((key) => key.split(' › ')[1]!))
    const baselineOrder = projects.flatMap((project) =>
      [...listedFiles].map((file) => pairKey({ project, file })).filter((key) => key in baseline),
    )
    const pieces = pack(ciKeys, baseline, 10, { order: baselineOrder })
    expect(pieces).toHaveLength(10)
    expect(pieces.flat().toSorted()).toEqual(ciKeys)
    for (const piece of pieces)
      expect(estimate(piece, baselineOrder, baseline, defaultWorkers)).toBeLessThan(34 * 60_000)
  })
})

describe('better on the real times of one run (AC3)', () => {
  // Made with `node scripts/browser-times.ts <out> --reports <folder> --pieces 6` from the twelve piece reports of `main`
  // run 48160638366 (commit 254e5dc), the run the plan measured. The order is Playwright's: the config's projects in
  // turn, each project's files by path.
  const real = JSON.parse(
    readFileSync(join(root, 'tests/scripts/fixtures/browser-times-run-48160638366.json'), 'utf8'),
  ) as Record<string, number>
  const projects = [...readFileSync(join(root, 'playwright.config.ts'), 'utf8').matchAll(/name: '([\w-]+)'/g)].map(
    (match) => match[1] ?? '',
  )
  const realPairs = Object.keys(real).map((key) => {
    const [project = '', file = ''] = key.slice(1).split('] › ')
    return { project, file }
  })
  const realOrder = playwrightOrder(
    realPairs.toSorted((a, b) => (a.file < b.file ? -1 : a.file > b.file ? 1 : 0)),
    projects,
  ).map(pairKey)
  const realKeys = Object.keys(real).toSorted()
  const highestReal = (pieces: string[][]) =>
    Math.max(...pieces.map((piece) => estimate(piece, realOrder, real, defaultWorkers)))

  test('the fixture holds the whole run: 85 pairs on the four profiles', () => {
    expect(realKeys).toHaveLength(85)
    expect(projects).toEqual(['small-phone', 'tablet', 'computer', 'phone-webkit'])
  })

  test('at 6 pieces the slowest piece is quicker than by the sum', () => {
    const replayed = highestReal(pack(realKeys, real, 6, { order: realOrder }))
    const summed = highestReal(packBySum(realKeys, real, 6))
    expect(replayed).toBeLessThan(summed)
  })

  test('at 10 pieces the slowest piece is at least 15% quicker than by the sum', () => {
    const replayed = highestReal(pack(realKeys, real, 10, { order: realOrder }))
    const summed = highestReal(packBySum(realKeys, real, 10))
    expect(replayed).toBeLessThanOrEqual(summed * 0.85)
  })
})

describe('two workers, and the tests that must run alone', () => {
  test('the alone list names real spec files, each with its flaky record', () => {
    for (const name of [
      'camera',
      'figure',
      'looks',
      'modern',
      'orbit',
      'physics',
      'pose',
      'props',
      'sectors',
      'troupe',
      'world',
    ])
      expect(alone[`examples-3d/${name}/tests/${name}.spec.ts`]).toBe('2026-12-22-swiftshader-3d-two-workers.md')
    for (const file of [
      'camera/tests/controls',
      'capsule/tests/replay',
      'looks/tests/lighting',
      'looks/tests/presets',
      'modern/tests/switch',
      'orbit/tests/rendering',
      'pose/tests/reach',
      'world/tests/sustained',
    ])
      expect(alone[`examples-3d/${file}.spec.ts`]).toBe('2026-12-22-swiftshader-3d-two-workers.md')
    expect(alone['3d/tests/vintage/vintage-lights-shadows.spec.ts']).toBe('2026-12-22-swiftshader-3d-two-workers.md')
    expect(alone['3d/tests/vintage/vintage-surfaces.spec.ts']).toBe('2026-12-22-swiftshader-3d-two-workers.md')
    expect(alone['tools/tests/features/commands/packs.spec.ts']).toBe('2026-12-22-swiftshader-3d-two-workers.md')
    expect(alone['2d/tests/features/run/radial-budget.spec.ts']).toBe('2026-12-27-radial-budget.md')
    expect(Object.keys(alone)).toContain('shell/tests/journeys/menus.spec.ts')
    expect(Object.keys(alone)).toContain('shell/tests/journeys/online.spec.ts')
    for (const [file, record] of Object.entries(alone)) {
      expect(files).toContain(file)
      expect(existsSync(join(root, 'docs/superpowers/flaky', record))).toBe(true)
    }
  })

  test('a piece splits into the pairs run two at a time and the pairs run alone, losing none', () => {
    const piece = select(input(['packages/shell/src/index.ts'])).pairs
    const { together, alone: lone } = splitAlone(piece)
    expect([...together, ...lone].toSorted()).toEqual(piece)
    expect(lone.length).toBeGreaterThan(0)
    for (const key of lone) expect(Object.keys(alone)).toContain(key.split(' › ')[1] ?? '')
    for (const key of together) expect(Object.keys(alone)).not.toContain(key.split(' › ')[1] ?? '')
    // Every profile of an alone file runs alone, Safari's too.
    expect(lone.some((key) => key.startsWith('[tablet]'))).toBe(true)
  })

  test('the lighting budget runs apart from the other 2D journeys', () => {
    expect(splitAlone(specsOf('2d')).alone).toEqual(['[computer] › 2d/tests/features/run/radial-budget.spec.ts'])
  })

  test('a piece with no alone file runs everything two at a time', () => {
    const piece = specsOf('physics')
    expect(piece.length).toBeGreaterThan(0)
    expect(splitAlone(piece)).toEqual({ together: piece, alone: [] })
  })
})

test('each sample dependency runs the walk on all three profiles', () => {
  for (const name of ['3d', 'core', 'shell', 'extensions', 'worlds', 'physics', 'tools']) {
    const result = select(input(['packages/' + name + '/src/index.ts']))
    expect(result.pairs.filter((key) => key.includes('sample-3d/tests/journeys/walk.spec.ts'))).toHaveLength(3)
  }
})
