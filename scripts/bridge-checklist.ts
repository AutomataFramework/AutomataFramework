import { execFileSync, spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { cpSync, mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { basename, dirname, join, resolve, sep } from 'node:path'
import { isDeepStrictEqual } from 'node:util'
import { tarballs } from '../packages/create-automata/src/lib/tarballs.ts'
import { exportGame } from '../tests/consumers/bridge-export.ts'
import { references } from './module-paths.ts'

const root = realpathSync(resolve(import.meta.dirname, '..'))
const groups = {
  'Render looks': ['B1', 'B2', 'B3', 'B4', 'B5', 'B6'],
  'Palettes and atlases': ['B7', 'B8'],
  'Character and damage extensions': ['B9', 'B10', 'B11', 'B12', 'B13', 'B14', 'B15', 'B16'],
}

export function report(commit: string, passed: Set<string>, date = new Date()) {
  const revision = /^[0-9a-f]{40}$/.test(commit) ? commit : 'unavailable'
  return [
    'Commit: ' + revision,
    'Date: ' + date.toISOString().slice(0, 10),
    ...Object.entries(groups).map(
      ([name, claims]) => name + ': ' + claims.filter((claim) => passed.has(claim)).length + ' of ' + claims.length,
    ),
  ].join('\n')
}

function independent(ids: string[]) {
  const scan = spawnSync('git', ['grep', '--untracked', '-I', '-F', '-o', '-f', '-', '--', 'packages'], {
    cwd: root,
    encoding: 'utf8',
    input: ids.join('\n') + '\n',
  })
  if (scan.status === 1) return true
  if (scan.status !== 0) return false
  const allowed = new Map([
    ['packages/3d/tests/engine/extend-look.test.ts:sample.edge', 6],
    ['packages/3d/tests/features/render-graph/second-views.ts:sample.edge', 2],
    ['packages/3d/tests/features/render-graph/second-views.spec.ts:sample.edge', 1],
  ])
  return scan.stdout
    .trim()
    .split(/\r?\n/)
    .every((row) => {
      const remaining = allowed.get(row) ?? 0
      allowed.set(row, remaining - 1)
      return remaining > 0
    })
}

function run(folder: string, command: string, args: string[], input = '') {
  return execFileSync(command, args, { cwd: folder, encoding: 'utf8', stdio: 'pipe', input, timeout: 240_000 })
}

function verify(folder: string, passed: Set<string>) {
  const read = (file: string) => readFileSync(join(folder, file), 'utf8')
  const { name } = JSON.parse(read('package.json'))
  const { id, offers, flags, targets } = JSON.parse(read('extension.json'))
  if (!/^[a-z][a-z0-9-]*$/.test(id)) throw Error('Invalid extension id.')
  const ids = [...offers.nodes, ...offers.shaders, ...offers.state, flags[0].id, id + '.dent']
  if (independent([...ids, name])) passed.add('B15')
  const sources = readdirSync(folder, { recursive: true, encoding: 'utf8' })
    .filter((file) => !file.split(sep).includes('node_modules') && /\.[cm]?[jt]s$/.test(file))
    .map((file) => ({ file, text: read(file) }))
  const compiler = join(root, 'node_modules/typescript/bin/tsc')
  for (const resolution of ['nodenext', 'bundler'])
    run(folder, 'node', [
      compiler,
      '--noEmit',
      '--strict',
      '--skipLibCheck',
      'false',
      '--module',
      resolution === 'bundler' ? 'esnext' : resolution,
      '--moduleResolution',
      resolution,
    ])
  if (sources.length && sources.every(({ text }) => !/\bany\b/.test(text))) passed.add('B1')
  if (
    sources.length &&
    sources.every(({ file, text }) =>
      references(file, text).every(({ value }) => {
        if (value.includes('/src/') || value.startsWith('../') || value.startsWith('/')) return false
        if (value.startsWith('./') || value.startsWith('node:')) return true
        const parts = value.split('/')
        const entry = parts.splice(0, value.startsWith('@') ? 2 : 1).join('/')
        const path = entry === name ? 'package.json' : 'node_modules/' + entry + '/package.json'
        const { exports } = JSON.parse(read(path))
        return Object.hasOwn(exports, ['.', ...parts].join('/'))
      }),
    )
  )
    passed.add('B2')

  const pictures = [id + '-colours.json', id + '-atlas.png']
  function generate(runtime: string) {
    const paths = pictures.map((file) => join(folder, 'public', file))
    for (const file of paths) rmSync(file, { force: true })
    run(folder, runtime, ['build.ts'])
    const colours = JSON.parse(read('public/' + pictures[0])).colours
    if (new Set(colours).size !== 8) throw Error('Expected eight swatches.')
    return paths.map((file) => createHash('sha256').update(readFileSync(file)).digest('hex'))
  }
  const equal = isDeepStrictEqual(generate('node'), generate('bun'))
  run(folder, 'pnpm', ['exec', 'vite', 'build'])
  if (read('dist/index.html').includes('assets/')) passed.add('B3')

  const replay = (runtime: string, flag: string) => JSON.parse(run(folder, runtime, ['run.ts', flag]))
  const on = replay('node', 'on')
  const off = replay('node', 'off')
  const other = replay('bun', 'on')
  if (
    [on, off, other].every(
      (result) =>
        result.marks.length &&
        result.detached.length &&
        isDeepStrictEqual(result.marks, on.marks) &&
        isDeepStrictEqual(result.detached, on.detached),
    )
  )
    passed.add('B11')
  if (on.bursts.length && !off.bursts.length && on.hashes.length === 300 && isDeepStrictEqual(on.hashes, off.hashes))
    passed.add('B12')
  const frames: string[] = JSON.parse(
    run(folder, 'node', [join(import.meta.dirname, 'bridge-frames.ts')], JSON.stringify(on.hashes)),
  )
  for (const claim of frames) {
    if (claim === 'B7' && !equal) continue
    if (claim === 'B13' && !isDeepStrictEqual(on.hashes, other.hashes)) continue
    passed.add(claim)
  }
  const game = exportGame(folder, id)
  if (
    targets.web === 'strip' &&
    game.built &&
    game.index.includes(id) &&
    game.code.length &&
    !game.paths.some((path) => [...pictures, 'sample.txt'].some((file) => path.endsWith(file))) &&
    ids.every((value) => !game.code.includes(value))
  )
    passed.add('B16')
}

const status = () =>
  run(root, 'git', ['status', '--porcelain', '--untracked-files=all']) + run(root, 'git', ['diff', 'HEAD'])

export function checklist(source: string) {
  const passed = new Set<string>()
  let commit = ''
  const outside = mkdtempSync(join(tmpdir(), 'bridge-check-'))
  try {
    const before = status()
    const consumer = realpathSync(source)
    if (consumer === root || consumer.startsWith(root + sep)) throw Error('Use an outside copy.')
    const packed = tarballs(dirname(consumer))
    commit = packed.commit
    const folder = join(outside, 'consumer')
    cpSync(consumer, folder, {
      recursive: true,
      filter: (path) => !['node_modules', '.git', 'dist', 'sample-game'].includes(basename(path)),
    })
    const overrides = ["packages: ['consumer']", 'overrides:']
    for (const [name, file] of packed.files) {
      cpSync(file, join(outside, basename(file)))
      overrides.push("  '" + name + "': file:./" + basename(file))
    }
    writeFileSync(join(outside, 'pnpm-workspace.yaml'), overrides.join('\n') + '\n')
    run(outside, 'pnpm', ['install', '--offline', '--ignore-scripts'])
    verify(folder, passed)
    if (status() === before) passed.add('B14')
  } catch {
    // Consumer diagnostics may contain private names, paths or source text.
  } finally {
    rmSync(outside, { recursive: true, force: true })
  }
  return {
    text: report(commit, passed),
    ok: Object.values(groups)
      .flat()
      .every((key) => passed.has(key)),
  }
}

if (import.meta.main) {
  try {
    if (process.argv.length !== 3) throw Error('Expected one consumer folder.')
    const result = checklist(process.argv[2]!)
    console.log(result.text)
    if (!result.ok) process.exitCode = 1
  } catch {
    console.log(report('', new Set()))
    process.exitCode = 1
  }
}
