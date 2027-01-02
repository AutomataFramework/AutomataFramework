import { describe, expect, test } from 'bun:test'
import { execFileSync, spawnSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { reachedBy, readPackages } from '../../scripts/package-graph.ts'
import {
  gather,
  isGuard,
  noteReaders,
  parseShardArgs,
  partitionFiles,
  resolveRunPaths,
  rootReads,
  select,
  testPaths,
  type Input,
  type Readers,
  type Selection,
} from '../../scripts/select-unit-tests.ts'
import {
  discoverTestFiles,
  needsStarter,
  orderTestFiles,
  shouldSchedule,
  slowSuites,
  suiteDurations,
  testArguments,
  testEnvironment,
  testParallelism,
  testTimeout,
  testTimings,
  testTurns,
} from '../../scripts/test.ts'

const packages = readPackages()
const files = [...new Bun.Glob('{packages,tests}/**/*.test.ts').scanSync('.')]
  .map((path) => path.replaceAll('\\', '/'))
  .filter((path) => !path.includes('/node_modules/'))
  .toSorted()
const guards = files.filter(isGuard)

function input(changed: string[], more: Partial<Input> = {}): Input {
  return { event: 'pull_request', parents: 2, changed, files, packages, errors: [], ...more }
}
const testsOf = (name: string) => files.filter((file) => file.startsWith(`packages/${name}/`))
const chosenPackages = ({ files: chosen }: Selection) =>
  [...new Set(chosen.filter((file) => file.startsWith('packages/')).map((file) => file.split('/')[1]))].toSorted()

const broken = () => {
  throw new Error('it broke')
}

function everything(selection: Selection, why: string) {
  expect(selection.mode).toBe('all')
  expect(selection.files).toEqual(files)
  expect(selection.why.join('\n')).toContain(why)
}

describe('a push and any doubt run every unit test', () => {
  const change = ['packages/worlds/src/index.ts']

  test('a push to main or an unknown event, whatever changed', () => {
    for (const event of ['push', 'workflow_dispatch', 'unknown']) everything(select(input(change, { event })), event)
  })

  test('a commit that is not a merge of two, an empty diff or an input that could not be read', () => {
    everything(select(input(change, { parents: 1 })), '1 parent')
    everything(select(input(change, { parents: 3 })), '3 parent')
    everything(select(input([])), 'nothing in the diff')
    everything(select(input(change, { errors: ['changed: it broke'] })), 'it broke')
  })

  for (const file of [
    'package.json',
    'pnpm-lock.yaml',
    'AGENTS.md',
    '.github/workflows/ci.yml',
    'scripts/preview.ts',
    'tests/gate.test.ts',
    'tests/lib/bundle.ts',
    'docs/examples/sectors3D.json',
    'packages/nothing/src/index.ts',
    'packages/core',
  ])
    test(`${file}, even beside a package change`, () => {
      everything(select(input([...change, file])), file)
    })

  test('a reader that throws, named', () => {
    const readers: Readers = { parents: () => 2, changed: () => change, files: () => files, packages: () => packages }
    expect(select(gather('pull_request', readers)).mode).toBe('some')
    for (const name of ['parents', 'changed', 'files', 'packages'] as const) {
      const selection = select(gather('pull_request', { ...readers, [name]: broken }))
      expect(selection.mode).toBe('all')
      expect(selection.why.join('\n')).toContain(`${name}: it broke`)
    }
  })
})

describe('notes run the root guards', () => {
  test('and nothing slower', () => {
    const selection = select(input(['docs/queue.md', 'docs/superpowers/features.md', 'CLAUDE.md']))
    expect(selection).toMatchObject({ mode: 'some', files: guards })
    expect(guards).toContain('tests/gate.test.ts')
    expect(guards.some((file) => /^tests\/(scripts|consumers)\//.test(file))).toBe(false)
  })

  test('a changelog entry runs the guard that reads it, and leaves a package change sized', () => {
    expect(select(input(['CHANGELOG.md']))).toMatchObject({ mode: 'some', files: guards })
    expect(guards).toContain('tests/changelog.test.ts')
    const change = ['packages/worlds/src/index.ts']
    const sized = select(input([...change, 'CHANGELOG.md']))
    expect(sized.mode).toBe('some')
    expect(sized.files).toEqual(select(input(change)).files)
  })

  test('plus the test that reads the changed note', () => {
    for (const [note, reader] of Object.entries(noteReaders)) {
      expect(existsSync(note)).toBe(true)
      const changed = note.endsWith('/') ? `${note}a.md` : note
      expect(select(input([changed])).files).toEqual([...guards, reader].toSorted())
    }
  })

  test('a reader that is gone runs everything', () => {
    const [[note = '', reader = ''] = []] = Object.entries(noteReaders)
    const left = files.filter((file) => file !== reader)
    expect(select(input([note], { files: left }))).toMatchObject({ mode: 'all', files: left })
  })
})

describe('a package change runs the tests of every package that reaches it', () => {
  test('with the root guards, for each package', () => {
    for (const name of Object.keys(packages)) {
      const selection = select(input([`packages/${name}/src/index.ts`, 'docs/queue.md']))
      expect(selection.mode).toBe('some')
      for (const reacher of reachedBy(packages).get(name) ?? [])
        for (const file of testsOf(reacher)) expect(selection.files).toContain(file)
      for (const guard of guards) expect(selection.files).toContain(guard)
    }
  })

  test('and leaves out the packages that cannot see it', () => {
    const worlds = select(input(['packages/worlds/src/index.ts']))
    for (const name of ['core', '2d', 'shell', 'extensions', 'rooms'])
      expect(chosenPackages(worlds)).not.toContain(name)
    const example = select(input(['packages/examples-3d/looks/src/main.ts']))
    expect(chosenPackages(example)).toEqual(['3d', 'art', 'characters', 'cloth', 'tools', 'world-builder'])
  })

  test('a file that one unit test reads across packages runs that test, and its neighbours do not', () => {
    for (const [file, runs] of [
      ['tools/src/check-look/contrast.ts', true],
      ['create-automata/template/public/screens/flow.json', true],
      ['tools/src/bin.ts', false],
    ] as const)
      expect(chosenPackages(select(input([`packages/${file}`]))).includes('shell'), file).toBe(runs)
  })
})

describe('the other root tests run for the packages they check', () => {
  test('each has a row, and each row a file', () => {
    expect(Object.keys(rootReads).toSorted()).toEqual(
      files.filter((file) => file.startsWith('tests/') && !isGuard(file)).toSorted(),
    )
  })

  test('packed consumers run for all installed packages and the game template', () => {
    expect(select(input(['packages/create-automata/template/public/automata.json'])).files).toContain(
      'tests/consumers/packed.test.ts',
    )
    for (const [name, runs] of [
      ['core', true],
      ['2d', true],
      ['3d', true],
      ['worlds', false],
      ['examples-3d', false],
      ['create-automata', false],
      ['tools', true],
      ['shell', true],
      ['art', true],
      ['extensions', true],
    ] as const) {
      const chosen = select(input([`packages/${name}/src/index.ts`])).files
      expect(chosen.includes('tests/consumers/packed.test.ts'), name).toBe(runs)
    }
  })

  test('a test of the scripts alone waits for a change to them, and a file with no row always runs', () => {
    const chosen = select(
      input(['packages/core/src/index.ts'], { files: [...files, 'tests/scripts/new.test.ts'] }),
    ).files
    expect(chosen).not.toContain('tests/scripts/check-commit-authors.test.ts')
    expect(chosen).toContain('tests/scripts/new.test.ts')
  })
})

test('a package with every test chosen is passed as its folder, and one with a few as files', () => {
  const all = ['packages/a/tests/one.test.ts', 'packages/a/tests/two.test.ts', 'packages/b/tests/one.test.ts']
  expect(testPaths(['packages/a/tests/one.test.ts', 'packages/b/tests/one.test.ts'], all)).toEqual([
    './packages/a/tests/one.test.ts',
    './packages/b/tests/',
  ])
  expect(testPaths(['tests/gate.test.ts'], ['tests/gate.test.ts', 'tests/review.test.ts'])).toEqual([
    './tests/gate.test.ts',
  ])
})

describe('unit test pieces', () => {
  for (const [args, message] of [
    [['--piece', '0', '--pieces', '4'], '1 <= --piece <= --pieces'],
    [['--piece', '1'], 'Provide --piece and --pieces together'],
    [['--piece', '5', '--pieces', '4'], '1 <= --piece <= --pieces'],
    [['--piece', '0x1', '--pieces', '4'], '1 <= --piece <= --pieces'],
  ] as const)
    test(`the CLI refuses ${args.join(' ')} before reading Git`, () => {
      const result = spawnSync('node', ['scripts/select-unit-tests.ts', ...args], {
        encoding: 'utf8',
        env: { ...process.env, GIT_DIR: 'scripts/select-unit-tests.ts', GIT_TRACE: '1' },
      })
      expect(result.status).toBe(1)
      expect(result.stderr).toContain(message)
      expect(result.stderr).not.toContain('trace: built-in: git')
      expect(result.stdout).toBe('')
    })

  test('sharding requires exactly one pair of flags and no other arguments', () => {
    const pair = ['--piece', '1', '--pieces', '4']
    expect(parseShardArgs([])).toBeUndefined()
    expect(parseShardArgs(pair)).toEqual({ piece: 1, pieces: 4 })
    for (const args of [
      ['--piece', '1'],
      ['--pieces', '4'],
      [...pair, '--piece', '1'],
      [...pair, '--pieces', '4'],
      [...pair, '--unknown'],
      [...pair, 'extra'],
    ])
      expect(() => parseShardArgs(args), args.join(' ')).toThrow()
  })

  test('both flags require positive decimal integers in range', () => {
    for (const value of ['0', '-1', '1.5', '0x1', '1e0', ' 1 ', '01', '9007199254740992']) {
      expect(() => parseShardArgs(['--piece', value, '--pieces', '4']), value).toThrow()
      expect(() => parseShardArgs(['--piece', '1', '--pieces', value]), value).toThrow()
    }
    expect(() => parseShardArgs(['--piece', '5', '--pieces', '4'])).toThrow()
  })

  test('only an unsharded full run passes no paths to the test runner', () => {
    const data = input([], { files: ['c.test.ts', 'b.test.ts', 'a.test.ts'] })
    const selection = select(data)
    expect(selection.mode).toBe('all')
    expect(resolveRunPaths(selection, data)).toEqual([])
    expect(resolveRunPaths(selection, data, { piece: 1, pieces: 2 })).toEqual(['./a.test.ts', './c.test.ts'])
    expect(resolveRunPaths(selection, data, { piece: 2, pieces: 2 })).toEqual(['./b.test.ts'])
  })

  test('an unreadable file list cannot be split, even when the selection is empty', () => {
    const data = input([], { files: [], errors: ['changed: missing', 'files: it broke'] })
    expect(() => resolveRunPaths(select(data), data, { piece: 1, pieces: 4 })).toThrow(
      'Cannot split an unreadable test list.',
    )
    expect(resolveRunPaths(select(data), data)).toEqual([])
  })

  test('an empty piece skips the runner', () => {
    const data = input([], { files: ['a.test.ts'] })
    expect(resolveRunPaths(select(data), data, { piece: 2, pieces: 4 })).toBeUndefined()
  })

  test.each([1, 2, 4, 8])('%i pieces cover every selected file exactly once', (pieces) => {
    for (const selected of [[], files.slice(0, 1), files.slice(0, 3), files, select(input(['README.md'])).files]) {
      const shards = Array.from({ length: pieces }, (_, index) => partitionFiles(selected, index + 1, pieces))
      for (const shard of shards) expect(shard).toEqual(shard.toSorted())
      expect(shards.flat().toSorted()).toEqual(selected)
    }
  })

  test('weighted files break ties by filename then lowest worker index', () => {
    const weights = new Map([
      ['a', 6],
      ['b', 9],
      ['c', 3],
      ['d', 2],
      ['e', 2],
      ['f', 2],
    ])
    const selected = [...weights.keys()]
    for (const expected of [
      [selected],
      [
        ['b', 'd', 'f'],
        ['a', 'c', 'e'],
      ],
      [['b'], ['a'], ['c', 'f'], ['d', 'e']],
    ]) {
      const pieces = expected.length
      for (const order of [selected, selected.toReversed()]) {
        const shards = expected.map((_, index) => partitionFiles(order, index + 1, pieces, weights))
        expect(shards).toEqual(expected)
        expect(shards.flat().toSorted()).toEqual(selected)
      }
    }
  })

  test('the longest suites go first and unmeasured files keep their own rotation', () => {
    const weights = new Map([
      ['a', 9],
      ['b', 6],
      ['c', 3],
      ['d', 2],
      ['e', 2],
      ['x', 0],
      ['y', -1],
    ])
    const selected = ['z', 'e', 'd', 'x', 'c', 'b', 'y', 'a']
    expect(partitionFiles(selected, 1, 2, weights)).toEqual(['a', 'd', 'y', 'z'])
    expect(partitionFiles(selected, 2, 2, weights)).toEqual(['b', 'c', 'e', 'x'])
  })

  test('four workers split the longest suites and carry similar measured loads', () => {
    const shards = Array.from({ length: 4 }, (_, index) => partitionFiles(files, index + 1, 4))
    const worker = (file: string) => shards.findIndex((shard) => shard.includes(file))
    const longest = [
      'packages/characters/tests/template.test.ts',
      'packages/characters/tests/clearance.test.ts',
      'tests/scripts/figure.test.ts',
      'tests/scripts/preview.test.ts',
    ]
    expect(slowSuites.slice(0, 4)).toEqual(longest)
    expect(longest.map(worker)).toEqual([0, 1, 2, 3])
    expect(worker('tests/scripts/preview.test.ts')).not.toBe(worker('tests/scripts/figure.test.ts'))
    const characters = ['outfit', 'cloth', 'troupe'].map((name) => worker(`packages/characters/tests/${name}.test.ts`))
    expect(characters.toSorted()).toEqual([1, 2, 3])
    const loads = shards.map((shard) => shard.reduce((sum, file) => sum + (suiteDurations.get(file) ?? 0), 0))
    expect(Math.max(...loads) / Math.min(...loads)).toBeLessThan(1.15)
  })

  test('a characters-only run splits its four longest suites across four workers', () => {
    const shards = Array.from({ length: 4 }, (_, index) => partitionFiles(testsOf('characters'), index + 1, 4))
    const workers = ['template', 'clearance', 'outfit', 'author', 'troupe'].map((name) =>
      shards.findIndex((shard) => shard.includes(`packages/characters/tests/${name}.test.ts`)),
    )
    expect(workers).toEqual([0, 1, 2, 3, 3])
  })

  test('consecutive files in one package run on different workers', () => {
    expect(partitionFiles(['a', 'b', 'c', 'd', 'e', 'f'], 2, 4)).toEqual(['b', 'f'])
  })

  test('invalid piece numbers and counts fail even for an empty selection', () => {
    for (const invalid of [0, -1, 1.5, NaN, Infinity, Number.MAX_SAFE_INTEGER + 1]) {
      expect(() => partitionFiles([], invalid, 4)).toThrow()
      expect(() => partitionFiles([], 1, invalid)).toThrow()
    }
    expect(() => partitionFiles([], 5, 4)).toThrow()
  })
})

const run = (...args: string[]) => testArguments(args, (folder) => existsSync(folder))

describe('one package at a time', () => {
  test('--package becomes the test folders, and other arguments pass through', () => {
    expect(run('--package', 'core', 'shell', '--bail')).toEqual([
      './packages/core/tests',
      './packages/shell/tests',
      '--bail',
    ])
    expect(run('./tests/gate.test.ts', '-t', 'gate')).toEqual(['./tests/gate.test.ts', '-t', 'gate'])
    expect(run()).toEqual([])
  })

  test('no name, or a package with no unit tests, is refused instead of running everything', () => {
    expect(() => run('--package')).toThrow('Name a package')
    expect(() => run('--package', 'examples-3d')).toThrow('No unit tests under packages/ for examples-3d')
    const refused = spawnSync(process.execPath, ['scripts/test.ts', '--package', 'nothing'], { encoding: 'utf8' })
    expect(refused.status).toBe(1)
    expect(refused.stderr).toContain('nothing')
  })

  test('each package with unit tests has a test script that names it', () => {
    for (const [name, json] of Object.entries(packages)) {
      const { scripts } = json as { scripts?: Record<string, string> }
      const wanted = testsOf(name).length > 0 ? `bun ../../scripts/test.ts --package ${name}` : undefined
      expect(scripts?.test, name).toBe(wanted)
    }
  })
})

test('starter screens are prepared for unscoped runs and core paths on either platform', () => {
  expect(needsStarter([])).toBe(true)
  expect(needsStarter(['--path-ignore-patterns=tests/scripts/preview.test.ts'])).toBe(true)
  expect(needsStarter(['-t', 'survives a restore'])).toBe(true)
  expect(needsStarter(['--bail'])).toBe(true)
  expect(needsStarter(['packages\\core\\tests\\features\\rollback\\parity.test.ts'])).toBe(true)
  expect(needsStarter(['./packages/core/tests'])).toBe(true)
  expect(needsStarter(['./packages/shell/tests', '-t', 'gate'])).toBe(false)
})

test('test builds limit Rayon threads on Windows and CI unless the caller sets a limit', () => {
  expect(testEnvironment(false, {})).toEqual({ AUTOMATA_BUILT: '1' })
  expect(testEnvironment(false, { CI: 'true' })).toEqual({ CI: 'true', RAYON_NUM_THREADS: '2', AUTOMATA_BUILT: '1' })
  expect(testEnvironment(true, {}).RAYON_NUM_THREADS).toBe('4')
  expect(testEnvironment(true, { CI: 'true' }).RAYON_NUM_THREADS).toBe('4')
  for (const windows of [false, true])
    expect(testEnvironment(windows, { CI: 'true', RAYON_NUM_THREADS: '7' }).RAYON_NUM_THREADS).toBe('7')
})

test('Windows keeps two test workers even on larger hosts', () => {
  expect(testParallelism(true, 1)).toBe(2)
  expect(testParallelism(true, 8)).toBe(2)
})

test('other hosts use one test worker per available core, with a minimum of two and a maximum of four', () => {
  expect(testParallelism(false, 1)).toBe(2)
  expect(testParallelism(false, 3)).toBe(3)
  expect(testParallelism(false, 4)).toBe(4)
  expect(testParallelism(false, 8)).toBe(4)
})

test.each([0, -1, 2.5, NaN, Infinity])('a core count of %p yields two test workers', (cores) => {
  expect(testParallelism(false, cores)).toBe(2)
  expect(testParallelism(true, cores)).toBe(2)
})

describe('on Windows the two suites that share build locks take turns', () => {
  const preview = './tests/scripts/preview.test.ts'
  const figure = './tests/scripts/figure.test.ts'

  test('both named: each runs alone, then the other paths, with the options on every run', () => {
    expect(testTurns(['./packages/core/tests/', figure, preview, './tests/gate.test.ts', '--bail'], true)).toEqual([
      [preview, '--bail'],
      [figure, '--bail'],
      ['./packages/core/tests/', './tests/gate.test.ts', '--bail'],
    ])
  })

  test('both and nothing else: no last run, which would test everything', () => {
    expect(testTurns([preview, figure], true)).toEqual([[preview], [figure]])
  })

  test('one of them, or another system: one run, as given', () => {
    expect(testTurns([preview, './tests/gate.test.ts'], true)).toEqual([[preview, './tests/gate.test.ts']])
    expect(testTurns([figure, preview], false)).toEqual([[figure, preview]])
  })

  test('a package change that chooses both passes them in the form the turns look for', () => {
    const { files: chosen } = select(input(['packages/tools/src/bin.ts']))
    expect(testTurns(testPaths(chosen, files), true).slice(0, 2)).toEqual([[preview], [figure]])
  })
})

describe('slow suites start first on parallel workers', () => {
  const preview = './tests/scripts/preview.test.ts'
  const figure = './tests/scripts/figure.test.ts'
  const ordinary = ['./tests/gate.test.ts', './tests/clamps.test.ts']

  test('all priorities precede the other files, with no additions, losses or reordering of the rest', () => {
    const priority = slowSuites.map((path) => './' + path)
    const original = Object.freeze([ordinary[0]!, ...priority.toReversed(), ordinary[1]!])
    expect(orderTestFiles(original)).toEqual([...priority, ...ordinary])
    expect(orderTestFiles([...ordinary, figure])).toEqual([figure, ...ordinary])
  })

  test('only file arguments move, leaving folders, flags and their values in place', () => {
    const options = ['-t', 'gate', './packages/core/tests/', '--bail']
    expect(orderTestFiles([preview, ...options, figure])).toEqual([figure, ...options, preview])
    expect(orderTestFiles(options)).toEqual(options)
    for (const flag of ['-t', '--path-ignore-patterns']) {
      const filter = [flag, './match.test.ts']
      expect(orderTestFiles([...filter, preview, figure])).toEqual([...filter, figure, preview])
    }
    expect(testTurns([figure, ...options, preview], true)).toEqual([
      [preview, '-t', 'gate', '--bail'],
      [figure, '-t', 'gate', '--bail'],
      ['./packages/core/tests/', '-t', 'gate', '--bail'],
    ])
  })

  test('every measured suite is a tracked unit test', () => {
    const tracked = execFileSync('git', ['ls-files', '-z', '*.test.ts'], { encoding: 'utf8' }).split('\0')
    for (const file of suiteDurations.keys()) {
      expect(tracked).toContain(file)
      expect(files).toContain(file)
    }
  })

  test('Bun receives relative weights for ordinary files as well as slow suites', () => {
    const { files: weights } = testTimings([...ordinary, figure, preview, ...slowSuites])
    expect(slowSuites).toHaveLength(40)
    expect(weights[slowSuites[0]!]).toBe(307_500)
    expect(weights['tests/scripts/preview.test.ts']).toBe(124_400)
    expect(weights['tests/scripts/figure.test.ts']).toBe(130_400)
    expect(weights['tests/consumers/packed.test.ts']).toBe(113_400)
    expect(weights['packages/characters/tests/flexion.test.ts']).toBe(10_100)
    expect(weights['tests/gate.test.ts']).toBe(200)
    expect(weights['tests/scripts/figure.test.ts']!).toBeGreaterThan(weights['tests/scripts/preview.test.ts']!)
    expect(weights['tests/scripts/preview.test.ts']!).toBeGreaterThan(weights['tests/gate.test.ts']!)
    expect(weights['tests/gate.test.ts']).toBeGreaterThan(0)
  })

  test('package folders schedule their slow files without treating option values as paths', () => {
    const folders = testArguments(['--package', 'core'], () => true)
    expect(shouldSchedule(folders, false)).toBe(true)
    expect(shouldSchedule([...ordinary, ...folders], false)).toBe(true)
    expect(shouldSchedule([preview], false)).toBe(true)
    expect(shouldSchedule(folders, true)).toBe(false)
    expect(shouldSchedule([...folders, '--timings=mine.json'], false)).toBe(false)
    expect(shouldSchedule([figure, '--timings', 'mine.json'], false)).toBe(false)
    expect(shouldSchedule([...ordinary, '-t', 'gate'], false)).toBe(false)
    expect(shouldSchedule([...ordinary, '--test-name-pattern', preview], false)).toBe(false)
  })

  test('the full run finds every unit test and excludes browser specs and dependencies', () => {
    const discovered = discoverTestFiles()
    expect(discovered).toContain(preview)
    expect(discovered).toContain('./packages/core/tests/features/rollback/session.test.ts')
    expect(discovered.some((file) => file.endsWith('.spec.ts') || file.includes('/node_modules/'))).toBe(false)
    // Games in temp/ belong to no package, so only the full run takes them.
    const temporary = [...new Bun.Glob('temp/*/tests/**/*.test.ts').scanSync('.')]
    expect(discovered.toSorted()).toEqual([...files, ...temporary].map((file) => './' + file).toSorted())
  })
})

test('the default deadline accounts for compilation and child processes on each platform', () => {
  expect(testTimeout(false)).toBe('--timeout=15000')
  expect(testTimeout(true)).toBe('--timeout=30000')
})
