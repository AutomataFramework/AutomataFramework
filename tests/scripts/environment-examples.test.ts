import { readLightField } from '../../packages/3d/src/light/field.ts'
import { coarseBakeProfile } from '../../packages/world-builder/src/environment/build.ts'
import { afterEach, expect, test } from 'bun:test'
import { execFileSync } from 'node:child_process'
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { buildEnvironment, isBuiltFresh } from '../../packages/world-builder/src/index.ts'
import { needsPair, selectedFiles } from '../../scripts/playwright-setup-3d.ts'
import { bake } from '../../scripts/characterization/bakes.ts'
import { buildExamples, prepareCrate, prepareGallery } from '../../scripts/environment-examples.ts'

test('plain Node loads environment and crate sources before core is built', () => {
  const run = `
    import { registerHooks } from 'node:module'
    registerHooks({
      resolve(name, context, next) {
        if (name === '@automataframework/core') throw Error('core has no dist')
        return next(name, context)
      },
    })
    const { prepareCrate } = await import('./scripts/environment-examples.ts')
    process.stdout.write(typeof prepareCrate)
  `
  expect(execFileSync('node', ['--input-type=module', '-e', run], { encoding: 'utf8' })).toBe('function')
})

for (const route of ['camera', 'orbit'])
  test(route + ' prepares the pair even when its journey runs alone', () => {
    const file = join(import.meta.dirname, '../../packages/examples-3d', route, 'tests', route + '.spec.ts')
    expect(needsPair(file)).toBe(true)
  })

const roots: string[] = []
afterEach(() => {
  for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true })
})
const content = [{ kind: 'sectors3D', id: 'yard', path: 'content/yard.json' }]
function temporary() {
  const root = mkdtempSync(join(tmpdir(), 'sectors-'))
  roots.push(root)
  return root
}
function game(root: string, name: string) {
  const cwd = join(root, name)
  mkdirSync(join(cwd, 'public/content'), { recursive: true })
  writeFileSync(join(cwd, 'public/automata.json'), JSON.stringify({ content }))
  writeFileSync(join(cwd, 'public/content/yard.json'), readFileSync('docs/examples/sectors3D.json'))
  return cwd
}
const folder = (cwd: string) => join(cwd, 'public/built/yard')
function snapshot(cwd: string) {
  return Object.fromEntries(
    readdirSync(folder(cwd))
      .toSorted()
      .map((name) => [name, readFileSync(join(folder(cwd), name))]),
  )
}

test('RST-18 all five files reproduce across rebuilds, processes and folder depths', () => {
  const root = temporary()
  const a = game(root, 'a'),
    b = game(root, 'x/y/z')
  expect(buildEnvironment(a)).toEqual({ ok: true, value: ['yard'] })
  const first = snapshot(a)
  expect(Object.keys(first)).toEqual(['colliders.json', 'light.bin', 'manifest.json', 'shell.glb', 'world.json'])
  const manifest = JSON.parse(first['manifest.json']!.toString())
  expect(manifest.sources[0].path).toBe('public/content/yard.json')
  expect(manifest.outputs.map((output: { path: string }) => output.path).toSorted()).toEqual(
    Object.keys(first)
      .filter((name) => name !== 'manifest.json')
      .map((name) => 'public/built/yard/' + name),
  )
  expect(buildEnvironment(a)).toEqual({ ok: true, value: [] })
  rmSync(folder(a), { recursive: true })
  expect(buildEnvironment(a).ok).toBe(true)
  expect(snapshot(a)).toEqual(first)
  for (const cwd of [a, b]) {
    rmSync(folder(cwd), { recursive: true, force: true })
    execFileSync(process.execPath, [
      '-e',
      `import {buildEnvironment} from './packages/world-builder/src/index.ts'; if(!buildEnvironment(process.argv[1]).ok)process.exit(1)`,
      cwd,
    ])
    expect(snapshot(cwd)).toEqual(first)
  }
}, 180000)

test('invalid plans and linked output directories cannot write files', () => {
  const root = temporary(),
    cwd = game(root, 'game')
  const path = join(cwd, 'public/automata.json')
  writeFileSync(path, JSON.stringify({ content: [...content, { ...content[0], id: 'wrong' }] }))
  expect(buildEnvironment(cwd).ok).toBe(false)
  expect(existsSync(folder(cwd))).toBe(false)
  symlinkSync(root, join(cwd, 'public/built'), 'junction')
  expect(buildEnvironment(cwd, 'yard').ok).toBe(false)
  expect(existsSync(join(root, 'yard'))).toBe(false)
})

test('RST-86 selected examples bake once and full setup skips fresh coarse profiles', () => {
  const packages = temporary()
  const a = game(packages, 'examples-3d/a'),
    b = game(packages, 'examples-3d/b')
  const spec = join(packages, 'play.spec.ts')
  writeFileSync(spec, "page.goto('/b/')")
  const list = join(packages, 'piece.txt')
  writeFileSync(list, '[computer] › play.spec.ts\n')
  const tests = () =>
    selectedFiles({ rootDir: packages }, ['test', '--test-list=' + list, '--workers=2', '--reporter=list,json'])
  expect(tests()).toEqual([spec])
  expect(buildExamples({ packages, tests: () => [] }).built).toBe(0)
  const cold = buildExamples({ packages, tests })
  expect(cold.built).toBe(1)
  expect(cold.elapsed).toBeLessThan(60_000)
  expect(existsSync(folder(a))).toBe(false)
  expect(isBuiltFresh(b, content, coarseBakeProfile)).toBe(true)
  const first = snapshot(b)
  expect(buildExamples({ packages, tests }).built).toBe(0)
  rmSync(folder(b), { recursive: true })
  expect(buildExamples({ packages, tests: () => undefined }).built).toBe(2)
  expect(snapshot(b)).toEqual(first)
  expect(buildExamples({ packages, tests: () => undefined }).built).toBe(0)
  const ticks = [0, 0, 1, 1, 60_001, 60_002]
  expect(() => buildExamples({ packages, tests: () => undefined, now: () => ticks.shift()! })).toThrow(
    '60000 ms with b',
  )
  const previewTicks = [0, 0, 1, 1, 60_000, 60_001]
  expect(() => buildExamples({ packages, preview: true, now: () => previewTicks.shift()! })).toThrow('60000 ms with b')
  expect(snapshot(b)).toEqual(first)
  const defaultTicks = [0, 0, 1, 1, 360_000, 360_001]
  expect(() => buildExamples({ packages, now: () => defaultTicks.shift()! })).toThrow('360000 ms with b')
  expect(isBuiltFresh(a, content)).toBe(true)
  expect(isBuiltFresh(b, content)).toBe(true)
}, 90000)

test('RST-86 reversed directory entries build alphabetically and ties keep the first example', () => {
  const packages = temporary()
  const a = game(packages, 'examples-3d/a')
  const b = game(packages, 'examples-3d/b')
  const entries = (directory: string) => {
    expect(directory).toBe(join(packages, 'examples-3d'))
    return ['b', 'a'].map((name) => ({ name, isDirectory: () => true }))
  }
  const ticks = [0, 0, 1, 1, 3, 3]
  const order: string[] = []
  function now() {
    for (const cwd of [a, b]) {
      if (!order.includes(cwd) && existsSync(join(folder(cwd), 'manifest.json'))) order.push(cwd)
    }
    return ticks.shift()!
  }
  const run = () => buildExamples({ packages, entries, tests: () => undefined, limit: 1, now })
  expect(run).toThrow('1 ms with b')
  expect(order).toEqual([a, b])
  ticks.push(0, 0, 1, 1, 2, 2)
  expect(run).toThrow('1 ms with a')
})

test('RST-86 made files and intake are untracked everywhere', () => {
  expect(
    execFileSync('git', ['ls-files', '-z'], { encoding: 'utf8' })
      .split('\0')
      .filter((path) => /(^|\/)(public\/built|intake)\//.test(path)),
  ).toEqual([])
  for (const file of [
    '.gitignore',
    'packages/create-automata/template/gitignore',
    'packages/create-automata/template-3d/gitignore',
  ])
    expect(readFileSync(file, 'utf8').split('\n')).toEqual(
      expect.arrayContaining([file === '.gitignore' ? '**/public/built/' : 'public/built/', 'intake/']),
    )
})

test('the harbour setup follows the example and ignores unrelated world specs', () => {
  const packages = temporary()
  const world = game(packages, 'examples-3d/world')
  const spec = join(packages, 'world.spec.ts')
  writeFileSync(spec, '')
  expect(buildExamples({ packages, tests: () => [spec] }).built).toBe(0)
  expect(buildExamples({ packages, tests: () => [join(world, 'tests/world.spec.ts')] }).built).toBe(1)
  expect(isBuiltFresh(world, content, coarseBakeProfile)).toBe(true)
})

const baseline = (name: string) => JSON.parse(readFileSync('tests/characterization/' + name + '.snap', 'utf8'))

test('absent means equal bytes for every baked example, including props and the starter', () => {
  const root = temporary()
  const digests = baseline('digests'),
    stamps = baseline('stamps')
  const lights = Object.keys(digests).filter((path) => path.endsWith('/light.bin'))
  expect(lights.length).toBeGreaterThan(0)
  for (const path of lights) {
    const [name, ...parts] = path.split('/')
    const cwd = join(root, name!)
    if (name === 'props') prepareCrate(cwd)
    else {
      const project = name === 'starter-3d' ? 'create-automata/template-3d' : 'examples-3d/' + name
      cpSync(join('packages', project, 'public'), join(cwd, 'public'), {
        recursive: true,
        filter: (file) => !file.endsWith('built'),
      })
      const result = name === 'tinted-glass' ? prepareGallery(cwd) : buildEnvironment(cwd, undefined, coarseBakeProfile)
      expect(result.ok, path).toBe(true)
    }
    const bytes = readFileSync(join(cwd, 'public', ...parts))
    expect(readLightField(bytes).reflectionProbes, path).toBeUndefined()
    expect(bake(path, bytes), path).toEqual({ digest: digests[path], stamps: stamps[path] })
  }
}, 120000)

test('a scene edit invalidates the light cache and undo restores the original environment bytes', () => {
  const cwd = game(temporary(), 'game')
  const stage = { kind: 'scene3D', id: 'stage', path: 'content/stage.json' }
  writeFileSync(join(cwd, 'public/automata.json'), JSON.stringify({ content: [...content, stage] }))
  const paint = (paintedLight?: unknown[]) => {
    writeFileSync(
      join(cwd, 'public', stage.path),
      JSON.stringify({ format: 2, id: stage.id, kind: stage.kind, objects: [], paintedLight }),
    )
    expect(buildEnvironment(cwd, undefined, coarseBakeProfile)).toEqual({ ok: true, value: ['yard'] })
    return snapshot(cwd)
  }
  const original = paint()
  const changed = paint([{ id: 'lamp', position3D: [0, 0, 0], radius: 5, strength: 1, colour: [2, 0, 0], mode: 'add' }])
  expect(changed['light.bin']).not.toEqual(original['light.bin'])
  expect(paint()).toEqual(original)
}, 30000)
