import { afterAll, beforeAll, expect, test } from 'bun:test'
import { execFileSync, spawnSync } from 'node:child_process'
import { cpSync, existsSync, mkdtempSync, readFileSync, realpathSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { pack } from '../../scripts/publish-preview.ts'

const root = resolve(import.meta.dir, '../..')
const outside = mkdtempSync(join(tmpdir(), 'consumers-'))
const compiler = join(root, 'node_modules/typescript/bin/tsc')
const extension = join(outside, 'external-extension')

afterAll(() => rmSync(outside, { recursive: true, force: true, maxRetries: 3 }))

beforeAll(() => {
  for (const name of ['core', '2d', '3d']) {
    const { tarball } = pack(join(root, 'packages', name), outside)
    renameSync(tarball, join(outside, name + '.tgz'))
  }
  for (const name of ['2d', '3d']) cpSync(join(import.meta.dir, name), join(outside, name), { recursive: true })
  cpSync(join(root, 'tests/fixtures/external-extension'), extension, { recursive: true })
  // Both renderers depend on core by version. Resolve those edges to the same tarball as the games.
  writeFileSync(
    join(outside, 'pnpm-workspace.yaml'),
    `packages: ['2d', '3d', 'external-extension']
overrides:
  '@automataframework/core': file:./core.tgz
`,
  )
  execFileSync('pnpm', ['install', '--prefer-offline', '--ignore-scripts'], { cwd: outside })
}, 90_000)

function compile(folder: string, resolution: string, file: string) {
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
    file,
  ]
  return spawnSync('node', args, { cwd: folder, encoding: 'utf8' })
}

test('the extension manifest points to the module exported by the package', () => {
  const manifest = JSON.parse(readFileSync(join(extension, 'package.json'), 'utf8'))
  const description = JSON.parse(readFileSync(join(extension, manifest.automata.extension), 'utf8'))
  expect(description.kind).toBe('extension')
  expect(description.files.module).toBe(manifest.exports)
})

for (const resolution of ['nodenext', 'bundler']) {
  for (const name of ['2d', '3d', 'external-extension']) {
    test(`${name} compiles against installed declarations with ${resolution}`, () => {
      const folder = join(outside, name)
      const result = compile(folder, resolution, folder === extension ? 'play.ts' : 'game.ts')
      expect(result.status, result.stdout + result.stderr).toBe(0)
    }, 30_000)
  }
}

test('the extension cannot import a shipped file outside core exports', () => {
  const internal = '@automataframework/core/dist/engine/keys.js'
  const file = realpathSync(join(extension, 'node_modules', internal))
  expect(file.startsWith(realpathSync(outside))).toBe(true)
  expect(existsSync(file.replace(/\.js$/, '.d.ts'))).toBe(true)
  writeFileSync(join(extension, 'internal.ts'), `import { shared } from '${internal}'\nvoid shared\n`)
  const result = compile(extension, 'nodenext', 'internal.ts')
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
  expect(first).toEqual({ points: 2, last: 2, hash: expect.any(String) })
  expect(replay).toEqual(first)
  expect(inspectedHash).toBe(first.hash)
})

test('the installed 3D and core entry declarations keep the GPU library behind the render subpath', () => {
  for (const name of ['core', '3d']) {
    const entry = join(outside, '3d', 'node_modules', '@automataframework', name, 'dist', 'index.d.ts')
    expect(readFileSync(entry, 'utf8')).not.toContain('three/webgpu')
  }
})
