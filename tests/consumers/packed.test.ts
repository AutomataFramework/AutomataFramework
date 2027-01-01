import { afterAll, beforeAll, expect, test } from 'bun:test'
import { execFile, execFileSync } from 'node:child_process'
import { cpSync, existsSync, mkdtempSync, readFileSync, realpathSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { promisify } from 'node:util'
import type { ExtensionManifest } from '@automataframework/tools/sync'
import { packedGame, watchGoal } from './game.ts'

const root = resolve(import.meta.dir, '../..')
const outside = mkdtempSync(join(tmpdir(), 'consumers-'))
const compiler = join(root, 'node_modules/typescript/bin/tsc')
const extension = join(outside, 'external-extension')
let inspection: ExtensionManifest

afterAll(() => rmSync(outside, { recursive: true, force: true, maxRetries: 3 }))

const execute = promisify(execFile)

beforeAll(async () => {
  const packages = [
    'core',
    '2d',
    '3d',
    'extensions',
    'tools',
    'art',
    'shell',
    'base-figures',
    'characters',
    'world-builder',
  ].values()
  async function packNext() {
    for (const name of packages) {
      const cwd = join(root, 'packages', name)
      // oxlint-disable-next-line no-await-in-loop -- each worker packs one tarball at a time.
      const { stdout } = await execute('pnpm', ['pack', '--pack-destination', outside, '--json'], { cwd })
      renameSync(JSON.parse(stdout).filename, join(outside, name + '.tgz'))
    }
  }
  // Let every writer finish before cleanup, even when one pack fails.
  const results = await Promise.allSettled(Array.from({ length: 4 }, packNext))
  for (const result of results) if (result.status === 'rejected') throw result.reason
  for (const name of ['2d', '3d']) cpSync(join(import.meta.dir, name), join(outside, name), { recursive: true })
  cpSync(join(root, 'tests/fixtures/external-extension'), extension, { recursive: true })
  writeFileSync(
    join(extension, 'folder.ts'),
    `import { memoryFolder } from '@automataframework/core'
import { type FolderFiles, folderSync } from '@automataframework/tools/sync'
const folder: FolderFiles = memoryFolder()
void folderSync(folder, new Map())
`,
  )
  // Published dependencies name versions. Keep every framework edge on the tarballs under test.
  writeFileSync(
    join(outside, 'pnpm-workspace.yaml'),
    `packages: ['2d', '3d', 'external-extension']
overrides:
  '@automataframework/3d': file:./3d.tgz
  '@automataframework/base-figures': file:./base-figures.tgz
  '@automataframework/world-builder': file:./world-builder.tgz
  '@automataframework/core': file:./core.tgz
  '@automataframework/art': file:./art.tgz
`,
  )
  execFileSync('pnpm', ['install', '--prefer-offline', '--ignore-scripts'], { cwd: outside })
  inspection = JSON.parse(run('inspect.ts'))
}, 90_000)

test('the installed 2D game lists both core palettes in its manifest', async () => {
  const folder = join(outside, '2d')
  const coreFolder = join(folder, 'node_modules/@automataframework/core')
  const { loadGame, palette } = await import(pathToFileURL(join(coreFolder, 'dist/index.js')).href)
  const content = ['automata56', 'resurrect64'].map((id) => ({
    id,
    kind: 'palette',
    path: 'presets/palettes/' + id + '.json',
  }))
  const manifest = {
    format: 1,
    id: 'game',
    name: 'Game',
    start: 'play',
    languages: ['en'],
    size: [320, 180],
    content,
    assets: [],
  }
  const result = await loadGame(
    async (path: string) =>
      path === 'automata.json' ? JSON.stringify(manifest) : readFileSync(join(coreFolder, path), 'utf8'),
    undefined,
    { kinds: { palette } },
  )
  expect(result.ok, JSON.stringify(result.problems)).toBe(true)
  expect(Object.keys(result.value.files).toSorted()).toEqual(['automata56', 'resurrect64'])
})

async function compile(folder: string, resolution: string, ...files: string[]) {
  const module = resolution === 'nodenext' ? 'nodenext' : 'esnext'
  const args = [
    compiler,
    '--noEmit',
    '--strict',
    '--skipLibCheck',
    'false',
    '--target',
    'es2024',
    '--module',
    module,
    '--moduleResolution',
    resolution,
    ...(folder === extension ? ['--types', 'node'] : []),
    '--allowImportingTsExtensions',
    ...files,
  ]
  // Six concurrent compilers would otherwise each use every available core.
  const child = Bun.spawn(['node', ...args], {
    cwd: folder,
    env: { ...process.env, GOMAXPROCS: '1' },
    stdout: 'pipe',
    stderr: 'pipe',
  })
  const [status, stdout, stderr] = await Promise.all([
    child.exited,
    Bun.readableStreamToText(child.stdout),
    Bun.readableStreamToText(child.stderr),
  ])
  return { status, stdout, stderr }
}

test('the extension manifest points to the module exported by the package', () => {
  const manifest = JSON.parse(readFileSync(join(extension, 'package.json'), 'utf8'))
  const description = JSON.parse(readFileSync(join(extension, manifest.automata.extension), 'utf8'))
  expect(description.kind).toBe('extension')
  expect(description.files.module).toBe(manifest.exports['.'])
  for (const [name, source] of Object.entries(manifest.dependencies)) {
    if (!name.startsWith('@automataframework/')) continue
    expect(source).toBe('file:../' + name.split('/')[1] + '.tgz')
    const installed = realpathSync(join(extension, 'node_modules', name))
    expect(installed.startsWith(realpathSync(outside))).toBe(true)
    expect(existsSync(join(installed, 'dist'))).toBe(true)
    expect(existsSync(join(installed, 'src'))).toBe(false)
  }
})

for (const resolution of ['nodenext', 'bundler']) {
  for (const name of ['2d', '3d', 'external-extension']) {
    test.concurrent(
      `${name} compiles against installed declarations with ${resolution}`,
      async () => {
        const folder = join(outside, name)
        const result = await compile(
          folder,
          resolution,
          ...(folder === extension
            ? ['play.ts', 'tools.ts', 'frame.ts', 'actions.ts', 'inspect.ts', 'state.ts', 'folder.ts']
            : ['game.ts']),
        )
        expect(result.status, result.stdout + result.stderr).toBe(0)
      },
      name === 'external-extension' ? 60_000 : 30_000,
    )
  }
}

test('the extension cannot import a shipped file outside core exports', async () => {
  const internal = '@automataframework/core/dist/engine/keys.js'
  const file = realpathSync(join(extension, 'node_modules', internal))
  expect(file.startsWith(realpathSync(outside))).toBe(true)
  expect(existsSync(file.replace(/\.js$/, '.d.ts'))).toBe(true)
  writeFileSync(join(extension, 'internal.ts'), `import { shared } from '${internal}'\nvoid shared\n`)
  const result = await compile(extension, 'nodenext', 'internal.ts')
  expect(result.status).not.toBe(0)
  expect(result.stdout).toContain(`TS2307: Cannot find module '${internal}'`)
}, 30_000)

test('the installed extension earns one point per tick, hears its own event, and replays to the same hash', () => {
  const output = execFileSync('node', ['play.ts'], {
    cwd: extension,
    encoding: 'utf8',
    env: { ...process.env, NODE_ENV: 'production' },
  })
  const [first, replay, inspectedHash] = JSON.parse(output)
  expect(first).toEqual({ points: 4, last: 4, hash: expect.any(String) })
  expect(replay).toEqual(first)
  expect(inspectedHash).toBe(first.hash)
})

test('the installed 3D and core entry declarations keep the GPU library behind the render subpath', () => {
  for (const name of ['core', '3d']) {
    const entry = join(outside, '3d', 'node_modules', '@automataframework', name, 'dist', 'index.d.ts')
    expect(readFileSync(entry, 'utf8')).not.toContain('three/webgpu')
  }
})

function run(...args: string[]) {
  return execFileSync('node', args, { cwd: extension, encoding: 'utf8', env: { ...process.env, NODE_ENV: 'test' } })
}

test('the action carries annotated parameters and runs from a rule and a sequence', () => {
  run('actions.ts')
})

test('the saved score restores after load and eight corrected ticks and is refused without the module', () => {
  run('state.ts', 'save')
})

test('the presentation flags agree, preserve recorded hashes and reject a retained renderer during ticks', () => {
  const { flags } = inspection
  expect(flags).toEqual([{ id: 'score:stars', label: 'stars', default: true }])
  expect(JSON.parse(run('state.ts', 'flags'))).toEqual(flags)
})

test('tick systems cannot read presentation flags through a simulation', async () => {
  writeFileSync(
    join(extension, 'tick.ts'),
    `import {createEngine, presentationFlagOn} from '@automataframework/core'
  createEngine().systems({onTick:[simulation => {presentationFlagOn(simulation, 'score:stars')}]})`,
  )
  const result = await compile(extension, 'nodenext', 'tick.ts')
  expect(result.status).not.toBe(0)
  expect(result.stdout).toMatch(/TS2345: Argument of type 'Simulation/)
}, 30_000)

test('the packed 3D frame traces the sky node and filter and toggles only the stars', () => {
  const result = JSON.parse(run(join(import.meta.dir, 'frame.ts')))
  const { offers } = inspection
  expect(result.shaders).toEqual(offers.shaders)
  expect(result.trace).toContain(offers.nodes![0])
  expect(result.trace).toContain('filter:stars')
  expect(result.sky).toEqual([128])
  expect(result.lights.toSorted()).toEqual([0, 255])
  expect(result.dark && result.stable).toBe(true)
}, 60_000)

test('the inspector lists metadata before loading the extension and streams a tick through Remote', () => {
  const { monitors, inspectorActions } = inspection
  expect(monitors).toEqual([{ id: 'score:points', label: 'Points', type: 'graph', unit: 'count' }])
  expect(inspectorActions).toEqual([
    { on: 'scoreGoal', id: 'reset', label: 'Reset goal', set: [{ path: ['points'], to: 1 }] },
  ])
  const game = packedGame(extension)
  game.cli(['--help'])
  run('inspect.ts', 'remote', pathToFileURL(join(game.cwd, 'extensions/index.ts')).href)
}, 30_000)

test('the packed MCP server searches and reads its own documentation outside the workspace', () => {
  const game = packedGame(extension)
  game.write('docs/cheatsheet.md', 'wrong version')
  function call(input: object) {
    const request = { jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: 'search_docs', arguments: input } }
    const reply = JSON.parse(game.cli(['mcp'], 0, JSON.stringify(request) + '\n')).result
    expect(reply.isError).toBe(false)
    return reply.content[0].text
  }
  expect(call({ action: 'search', query: 'cheatsheet' })).toContain('cheatsheet.md')
  expect(call({ action: 'read', path: 'cheatsheet.md' })).toBe(readFileSync('docs/cheatsheet.md', 'utf8'))
}, 30_000)

test('CLI and MCP discover and remove the command together and export lists the contributed target', () => {
  const game = packedGame(extension)
  expect(game.cli(['--help'])).toContain('show-score')
  expect(game.tools()).toContain('show_score')
  expect(game.cli(['export', '--help'])).toContain('scoreboard')
  rmSync(join(game.cwd, 'extensions/score'), { recursive: true })
  expect(game.cli(['--help'])).not.toContain('show-score')
  expect(game.tools()).not.toContain('show_score')
  expect(game.cli(['export', '--help'])).not.toContain('scoreboard')
}, 30_000)

const goal = 'public/goals/target.json'
test('check validates score goals, includes them in the graph and undoes one inspector op byte for byte', () => {
  const game = packedGame(extension)
  game.cli(['check', '--write'])
  const before = game.read(goal)
  const graph = JSON.parse(game.cli(['check', '--graph']).split('score-goal full\n').at(-1)!)
  expect(graph.nodes).toContainEqual(
    expect.objectContaining({ kind: 'scoreGoal', id: 'target', file: 'goals/target.json' }),
  )
  const change = JSON.parse(game.cli(['press', 'goals/target.json', '[]', 'reset']).split('\n').at(-1)!)
  expect(change.ops).toHaveLength(1)
  expect(JSON.parse(game.read(goal)).points).toBe(1)
  game.cli(['edit', '--ops', JSON.stringify(change.undo)])
  expect(game.read(goal)).toBe(before)
  game.write('score/points.txt', '0')
  expect(game.cli(['check'], 1)).toMatch(/target.json.*points/i)
}, 30_000)

test('web strips the score code and files and reports a scene that needs the extension', () => {
  const game = packedGame(extension)
  game.cli(['check', '--write'])
  game.write('public/assets/extensions/score/stamp.txt', 'score-stamp')
  const project = JSON.parse(game.read('public/automata.json'))
  const kept = JSON.parse(game.cli(['export', 'web', '--out', 'dist/kept']))
  expect(game.read('dist/kept/assets/extensions/score/stamp.txt')).toBe('score-stamp')
  expect(
    kept.files.some(
      ({ path }: { path: string }) => path.endsWith('.js') && game.read('dist/kept/' + path).includes('score.stars'),
    ),
  ).toBe(true)
  project.extensionTargets = { web: { score: 'strip' } }
  game.write('public/automata.json', JSON.stringify(project))
  game.cli(['check', '--write'])
  const report = JSON.parse(game.cli(['export', 'web']))
  expect(report.files.length).toBeGreaterThan(0)
  for (const { path } of report.files) {
    expect(path).not.toMatch(/stamp.txt|target.json|points.txt/)
    expect(game.read('dist/web/' + path)).not.toMatch(
      /score-stamp|scoreMarker|scoreGoal|score\.stars|score:run|score\.bonus/,
    )
  }
  const scene = JSON.parse(game.read('public/content/yard.json'))
  scene.objects[0].components = { scoreMarker: {} }
  game.write('public/content/yard.json', JSON.stringify(scene))
  game.cli(['check', '--write'])
  expect(game.cli(['export', 'web'], 1)).toMatch(/yard.json.*scoreMarker/)
}, 30_000)

test('full builds precede check and export, and dev watches inputs without rebuilding its own output', async () => {
  const game = packedGame(extension)
  expect(game.cli(['check', '--write'])).toContain('score-goal full')
  const first = game.read(goal)
  expect(JSON.parse(first).points).toBe(5)
  expect(game.cli(['show-score'])).toBe('5')
  rmSync(join(game.cwd, goal))
  game.cli(['export', 'scoreboard'])
  expect(game.read(goal)).toBe(first)
  expect(JSON.parse(game.read('dist/scoreboard/scoreboard.json'))).toEqual(JSON.parse(first))
  expect(await watchGoal(game)).toEqual(['score-goal full', 'score-goal score/points.txt'])
  expect(JSON.parse(game.read(goal)).points).toBe(8)
}, 30_000)
