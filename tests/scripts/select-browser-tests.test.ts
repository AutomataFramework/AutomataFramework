import { describe, expect, test } from 'bun:test'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import {
  alone,
  gather,
  pack,
  pairKey,
  reachedBy,
  select,
  splitAlone,
  type Input,
  type Manifest,
  type PackageJson,
  type Pair,
  type Readers,
} from '../../scripts/select-browser-tests.ts'

const root = new URL('../..', import.meta.url).pathname

// The workspace's own package.json files, so the reach the tests check is the repo's real one.
const packages: Record<string, PackageJson> = Object.fromEntries(
  readdirSync(join(root, 'packages')).map((name) => [
    name,
    JSON.parse(readFileSync(join(root, 'packages', name, 'package.json'), 'utf8')) as PackageJson,
  ]),
)

// Every browser spec on disk, on the profiles playwright.config.ts gives it: small-phone runs every spec, the shell's
// journeys and the newcomer journey also run on tablet and computer, look and moves on phone-webkit.
function specFiles(folder: string): string[] {
  return readdirSync(folder, { withFileTypes: true }).flatMap((entry) => {
    const path = join(folder, entry.name)
    if (entry.isDirectory()) return entry.name === 'node_modules' ? [] : specFiles(path)
    return entry.name.endsWith('.spec.ts') ? [path] : []
  })
}
const files = specFiles(join(root, 'packages')).map((path) => path.slice(join(root, 'packages').length + 1))
const pairs: Pair[] = files.flatMap((file) => {
  const projects = ['small-phone']
  if (/^shell\/tests\/journeys\/(look|moves)\.spec\.ts$/.test(file)) projects.push('phone-webkit')
  else if (file.startsWith('shell/tests/journeys/') || file === 'tools/tests/journeys/newcomer.spec.ts')
    projects.push('tablet', 'computer')
  return projects.map((project) => ({ project, file }))
})
const keys = pairs.map(pairKey).toSorted()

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

function everything(manifest: Manifest) {
  expect(manifest.mode).toBe('all')
  expect(manifest.pairs).toEqual(keys)
}
const pieceWeight = (piece: string[], weights: Record<string, number>) =>
  piece.reduce((sum, key) => sum + (weights[key] ?? 0), 0)

test('the test list really holds specs from every package, so the cases below mean something', () => {
  expect([...new Set(pairs.map((pair) => pair.file.split('/')[0]))].toSorted()).toEqual([
    '2d',
    'art',
    'core',
    'shell',
    'tools',
  ])
})

describe('sized: a change runs the specs that reach it (AC1)', () => {
  test('a shell src file gives every shell and tools spec and no core, 2d or art spec', () => {
    const manifest = select(input(['packages/shell/src/features/start/start.ts']))
    expect(manifest.mode).toBe('some')
    expect(chosenPackages(manifest)).toEqual(['shell', 'tools'])
    expect(manifest.pairs).toEqual([...specsOf('shell'), ...specsOf('tools')].toSorted())
    expect(manifest.why.join('\n')).toContain('packages/shell/src/features/start/start.ts')
  })

  test('a 2d src file gives every 2d, shell and tools spec and no core or art spec', () => {
    const manifest = select(input(['packages/2d/src/index.ts']))
    expect(manifest.mode).toBe('some')
    expect(chosenPackages(manifest)).toEqual(['2d', 'shell', 'tools'])
    expect(manifest.pairs).toEqual([...specsOf('2d'), ...specsOf('shell'), ...specsOf('tools')].toSorted())
  })

  test('a core src file gives everything but art', () => {
    const manifest = select(input(['packages/core/src/index.ts']))
    expect(manifest.mode).toBe('some')
    expect(manifest.pairs).toEqual(keys.filter((key) => !key.includes(' › art/')))
  })

  test("an art src file gives only art's spec", () => {
    const manifest = select(input(['packages/art/src/index.ts']))
    expect(manifest.mode).toBe('some')
    expect(manifest.pairs).toEqual(specsOf('art'))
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
    const manifest = select(input(['packages/shell/tests/features/formats/toml.test.ts']))
    expect(manifest).toMatchObject({ mode: 'none', pairs: [] })
    expect(manifest.pieces.every((piece) => piece.length === 0)).toBe(true)
    expect(manifest.why.join('\n')).toContain('toml.test.ts')
  })

  test('the shell fixture gives every shell journey and the newcomer journey', () => {
    const manifest = select(input(['packages/shell/tests/lib/fixture.ts']))
    expect(manifest.mode).toBe('some')
    for (const wanted of keys.filter((key) => key.includes(' › shell/tests/journeys/') || key.includes('newcomer')))
      expect(manifest.pairs).toContain(wanted)
  })

  test("whatever Playwright's own import graph reaches is always added", () => {
    const extra = { project: 'small-phone', file: 'core/tests/features/world/world.spec.ts' }
    const manifest = select(input(['packages/art/src/index.ts'], { onlyChanged: [extra] }))
    expect(manifest.pairs).toEqual([...specsOf('art'), pairKey(extra)].toSorted())
    expect(manifest.why.join('\n')).toContain("Playwright's import graph")
  })

  test('notes beside code change nothing', () => {
    const manifest = select(input(['docs/superpowers/queue.md', 'CLAUDE.md', 'packages/art/src/index.ts']))
    expect(manifest.pairs).toEqual(specsOf('art'))
  })

  test('the reach table: who reaches each package', () => {
    const reach = reachedBy(packages)
    const sorted = (name: string) => [...(reach.get(name) ?? [])].toSorted()
    expect(sorted('core')).toEqual(['2d', 'core', 'shell', 'tools'])
    expect(sorted('2d')).toEqual(['2d', 'shell', 'tools'])
    expect(sorted('shell')).toEqual(['shell', 'tools'])
    expect(sorted('create-automata')).toEqual(['create-automata', 'tools'])
    expect(sorted('tools')).toEqual(['tools'])
    expect(sorted('art')).toEqual(['art'])
  })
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
      const manifest = select(input([file, 'packages/art/src/index.ts']))
      everything(manifest)
      expect(manifest.why.join('\n')).toContain(file)
    })

  test('a head with one parent runs everything', () => {
    const manifest = select(input(['packages/art/src/index.ts'], { parents: 1 }))
    everything(manifest)
    expect(manifest.why.join('\n')).toContain('parent')
  })

  test('an empty diff runs everything', () => {
    everything(select(input([])))
  })

  test('a src change that reaches no test runs everything', () => {
    const manifest = select(
      input(['packages/create-automata/src/index.ts'], {
        pairs: pairs.filter((pair) => !pair.file.startsWith('tools/')),
      }),
    )
    expect(manifest.mode).toBe('all')
    expect(manifest.why.join('\n')).toContain('reaches no browser test')
  })

  test('a src change that reaches no test runs everything, even beside a change that chooses some', () => {
    const manifest = select(
      input(['packages/create-automata/src/index.ts', 'packages/shell/tests/journeys/look.spec.ts'], {
        pairs: pairs.filter((pair) => !pair.file.startsWith('tools/')),
      }),
    )
    expect(manifest.mode).toBe('all')
    expect(manifest.why.join('\n')).toContain('create-automata/src/index.ts')
    expect(manifest.why.join('\n')).toContain('reaches no browser test')
  })

  test('an error from any input runs everything', () => {
    everything(select(input(['packages/art/src/index.ts'], { errors: ['git diff: bad revision'] })))
  })

  const readers: Readers = {
    event: () => 'pull_request',
    parents: () => 2,
    changed: () => ['packages/art/src/index.ts'],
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
      const broken: Readers = {
        ...readers,
        [name]: () => {
          throw new Error('it broke')
        },
      }
      const manifest = select(gather(broken, 6))
      everything(manifest)
      expect(manifest.why.join('\n')).toContain(`${name}: it broke`)
    })
  test('without the test list nothing can be chosen, so it throws and the piece fails', () => {
    const broken: Readers = {
      ...readers,
      pairs: () => {
        throw new Error('no list')
      },
    }
    expect(() => gather(broken, 6)).toThrow('no list')
  })
})

describe('main and the merge queue run everything (AC4)', () => {
  for (const event of ['push', 'merge_group', 'workflow_dispatch'])
    test(`${event} runs everything whatever changed`, () => {
      const manifest = select(input(['packages/shell/tests/features/formats/toml.test.ts'], { event }))
      expect(manifest.mode).toBe('all')
      expect(manifest.pairs).toEqual(keys)
    })
})

describe('Safari stays: every profile of a chosen file comes with it (AC8)', () => {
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
      const pieces = pack(chosen, weights, 6)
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

  test('a pair with no time weighs the median of the known ones', () => {
    const [a = '', b = '', c = '', d = ''] = keys
    // Known: 100, 200, 900; median 200. Heaviest first, each into the lightest piece: c, then b and d (200 each,
    // b first by name), then a joins b's piece, the first of the two lightest. Each piece lists its pairs by name.
    expect(pack([a, b, c, d], { [a]: 100, [b]: 200, [c]: 900 }, 3)).toEqual([[c], [a, b], [d]])
  })

  test('with no times every pair weighs the same, and a small run leaves pieces empty', () => {
    const pieces = pack(keys.slice(0, 3), {}, 6)
    expect(pieces.map((piece) => piece.length)).toEqual([1, 1, 1, 0, 0, 0])
  })

  test('a time that is not a number weighs the median, like a missing one', () => {
    const [a = '', b = '', c = '', d = ''] = keys
    const broken = { [a]: 100, [b]: 200, [c]: 900, [d]: 'slow' as unknown as number }
    expect(pack([a, b, c, d], broken, 3)).toEqual(pack([a, b, c, d], { [a]: 100, [b]: 200, [c]: 900 }, 3))
    expect(pack([a, b, c, d], { ...broken, [d]: Number.NaN }, 3)).toEqual(pack([a, b, c, d], broken, 3))
  })

  test('a manifest is packed from the recorded times', () => {
    const weights = Object.fromEntries(keys.map((key) => [key, key.includes('newcomer') ? 100_000 : 1_000]))
    const manifest = select(input(['packages/shell/src/index.ts'], { times: weights }))
    expect(manifest.pieces).toEqual(pack(manifest.pairs, weights, 6))
    // The three newcomer pairs are the heaviest, so each starts a piece of its own.
    expect(manifest.pieces.map((piece) => piece.filter((key) => key.includes('newcomer')).length)).toEqual([
      1, 1, 1, 0, 0, 0,
    ])
  })
})

describe('two workers, and the tests that must run alone', () => {
  test('the alone list names real spec files, each with its flaky record', () => {
    expect(Object.keys(alone)).toContain('shell/tests/journeys/menus.spec.ts')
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

  test('a piece with no alone file runs everything two at a time', () => {
    const piece = specsOf('art')
    expect(splitAlone(piece)).toEqual({ together: piece, alone: [] })
  })
})
