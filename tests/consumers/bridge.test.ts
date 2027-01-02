import { afterAll, beforeAll, expect, test } from 'bun:test'
import { execFileSync, spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { readFileSync, readdirSync, statSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { inflateSync } from 'node:zlib'
import { references } from '../../scripts/module-paths.ts'
import { installBridge, root } from './bridge.ts'
import { exportGame } from './bridge-export.ts'

const status = () => execFileSync('git', ['status', '--porcelain'], { cwd: root, encoding: 'utf8' })
let before: string
let bridge: ReturnType<typeof installBridge>
const read = (path: string) => readFileSync(join(bridge.folder, path), 'utf8')

beforeAll(() => {
  before = status()
  bridge = installBridge()
}, 180_000)

afterAll(() => {
  bridge?.cleanup()
  expect(status(), 'B14 the repository did not change').toBe(before)
}, 30_000)

for (const resolution of ['nodenext', 'bundler']) {
  test(
    'B1 the installed declarations type check under ' + resolution,
    () => {
      bridge.run(
        'node',
        join(root, 'node_modules/typescript/bin/tsc'),
        '--noEmit',
        '--strict',
        '--skipLibCheck',
        'false',
        '--module',
        resolution === 'bundler' ? 'esnext' : 'nodenext',
        '--moduleResolution',
        resolution,
      )
    },
    90_000,
  )
}

test('B1 and B2 every source is typed and uses only published entries', () => {
  const source = join(root, 'tests/fixtures/external-bridge')
  const files = readdirSync(source, { recursive: true, encoding: 'utf8' }).filter((file) =>
    statSync(join(source, file)).isFile(),
  )
  expect(files).toContain('index.ts')
  for (const file of files) {
    const text = read(file)
    expect(text.split('\n').length - Number(text.endsWith('\n')), file).toBeLessThan(300)
    if (!file.endsWith('.ts')) continue
    if (file === 'index.ts') expect(text).not.toMatch(/three\/webgpu|@automataframework\/core\/render/)
    expect(text, file).not.toMatch(/\bany\b|\busing\s|\/src\//)
    for (const { value: fileName } of references(file, text)) {
      if (fileName.startsWith('./') || fileName.startsWith('node:')) continue
      const segments = fileName.split('/')
      const name = segments.splice(0, fileName.startsWith('@') ? 2 : 1).join('/')
      const path = name === 'external-bridge' ? 'package.json' : 'node_modules/' + name + '/package.json'
      const { exports } = JSON.parse(read(path))
      expect(Object.keys(exports), fileName).toContain(['.', ...segments].join('/'))
    }
  }
})

test('B3 the installed fixture builds for the browser', () => {
  bridge.build()
  expect(read('dist/index.html')).toContain('assets/')
}, 90_000)

function generate(runtime: string) {
  const files = ['public/sample-colours.json', 'public/sample-atlas.png']
  for (const file of files) rmSync(join(bridge.folder, file), { force: true })
  bridge.run(runtime, 'build.ts')
  expect(new Set(JSON.parse(read(files[0]!)).colours).size).toBe(8)
  const png = readFileSync(join(bridge.folder, files[1]!))
  expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([32, 32])
  const rows = inflateSync(png.subarray(41, 41 + png.readUInt32BE(33)))
  const pixel = (x: number, y: number) => rows.readUInt32BE(y * 129 + 1 + x * 4)
  const swatches = new Set<number>()
  for (const x of [0, 16])
    for (const y of [0, 16]) {
      const first = pixel(x, y)
      const next = pixel(x + 4, y)
      expect(pixel(x + 4, y + 4)).toBe(first)
      expect(pixel(x, y + 4)).toBe(next)
      swatches.add(first)
      swatches.add(next)
    }
  expect(swatches.size).toBe(8)
  return files.map((file) =>
    createHash('sha256')
      .update(readFileSync(join(bridge.folder, file)))
      .digest('hex'),
  )
}

test('B7 both runtimes write the same eight colours and four checker tiles', () => {
  expect(generate('node')).toEqual(generate('bun'))
}, 90_000)

function replay(runtime: string, enabled: boolean) {
  const result = JSON.parse(bridge.run(runtime, 'run.ts', enabled ? 'on' : 'off'))
  expect(result.marks).toEqual([{ x: 0.61, y: 0.13, z: 0.18 }])
  expect(result.detached).toEqual([{ figure: 'sample-figure', region: 'sample-arm', index: 2 }])
  expect(result.bursts).toEqual(enabled ? [12] : [])
  expect(result.hashes).toHaveLength(300)
  return result.hashes
}

test('B11 through B13 hits reload and sparks leave every simulation tick unchanged', () => {
  const on = replay('node', true)
  expect(replay('node', false)).toEqual(on)
  expect(replay('bun', true)).toEqual(on)
}, 120_000)

test('B15 package code is independent of the outside fixture', () => {
  const ids = ['sample.edge', 'sample.lines', 'sample.dent', 'sample:marks', 'sample:sparks', 'external-bridge']
  const scan = spawnSync(
    'git',
    ['grep', '--untracked', '-I', '-F', '-o', ...ids.flatMap((id) => ['-e', id]), '--', 'packages'],
    { cwd: root, encoding: 'utf8' },
  )
  expect(scan.status === 0 || scan.status === 1, scan.stderr).toBe(true)
  // Pre-existing public seam tests may drop their edge examples, but cannot add new ones.
  const remaining = new Map([
    ['packages/3d/tests/engine/extend-look.test.ts:sample.edge', 6],
    ['packages/3d/tests/features/render-graph/second-views.ts:sample.edge', 2],
    ['packages/3d/tests/features/render-graph/second-views.spec.ts:sample.edge', 1],
  ])
  for (const row of scan.stdout.split(/\r?\n/).filter(Boolean)) {
    const count = remaining.get(row) ?? 0
    expect(count, row).toBeGreaterThan(0)
    remaining.set(row, count - 1)
  }
}, 30_000)

test('B16 the web target strips the module, extension assets and build outputs', () => {
  const game = exportGame(bridge.folder)
  expect(game.index).toContain('sample')
  expect(game.built).toBe(true)
  expect(game.code.length).toBeGreaterThan(0)
  expect(game.paths.join('\n')).not.toMatch(/sample\.txt|sample-colours\.json|sample-atlas\.png/)
  expect(game.code).not.toMatch(/sample\.edge|sample\.lines|sample:marks|sample:sparks/)
}, 120_000)
