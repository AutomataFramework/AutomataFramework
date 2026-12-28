import { expect, test } from 'bun:test'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { cpSync, mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { restHeight, scene } from '../../../scripts/base-figure/figure.ts'
import { automataBase, automataTemplates } from '../src/index.ts'

const root = join(import.meta.dir, '..')
const read = (path: string) => readFileSync(join(root, path))
const clips = readdirSync(join(root, 'clips'), { recursive: true, withFileTypes: true })
  .filter((entry) => entry.isFile())
  .map((entry) =>
    join(entry.parentPath, entry.name)
      .slice(root.length + 1)
      .replaceAll('\\', '/'),
  )

test('the starter pack fits both figures at 60 Hz within 2 MB', () => {
  expect(clips.reduce((total, path) => total + read(path).length, 0)).toBeLessThanOrEqual(2_000_000)
  const gaits = ['idle', 'walk', 'run', 'walk-back', 'run-back', 'sidestep-walk', 'sidestep-run']
  expect(clips.filter((path) => path.endsWith('.glb'))).toHaveLength(14)
  for (const { id, asset } of automataBase) {
    const body = scene.readGlb(asset.path, read(asset.path))
    if (!body.ok) throw Error(body.problems[0]!.message)
    const models: Record<string, typeof body.value> = { [asset.id]: body.value }
    const bindings = gaits.map((name) => {
      const file = JSON.parse(read('clips/content/' + name + '.json').toString())
      expect(file).toMatchObject({
        id: name,
        kind: 'clip3D',
        loop: true,
        framesPerSecond: 60,
        source: { model: name + '-motion', clip: name },
      })
      const path = 'clips/' + id + '/' + name + '.glb'
      const bytes = read(path)
      const metadata = JSON.parse(bytes.toString('utf8', 20, 20 + bytes.readUInt32LE(12))).asset
      expect(metadata.copyright).toContain('Ian Mason')
      expect(metadata.extras.automataClip).toMatchObject({
        template: id,
        templateDigest: createHash('sha256').update(read(asset.path)).digest('hex'),
      })
      const motion = scene.readGlb(path, bytes)
      if (!motion.ok) throw Error(motion.problems[0]!.message)
      models[file.source.model] = motion.value
      return { id: name, name, ...file.source }
    })
    const figure = scene.figure({ format: 2, id, kind: 'figure3D', model: asset.id, clips: bindings })
    const loaded = scene.readFigure(figure, models, {})
    if (!loaded.ok) throw Error(loaded.problems[0]!.message)
    expect([...loaded.value.clips.keys()]).toEqual(gaits)
    for (const clip of loaded.value.clips.values()) {
      const translation = clip.tracks.find((track) => track.path === 'position3D')!
      expect(translation.values.slice(0, 3)).toEqual(translation.values.slice(-3))
      expect(translation.times[1]).toBeCloseTo(1 / 60, 7)
      expect(
        clip.tracks.some(
          (track) =>
            track.path === 'rotation3D' &&
            track.values.some((value, index) => Math.abs(value - track.values[index % 4]!) > 0.001),
        ),
      ).toBe(true)
    }
  }
})

const models = readdirSync(join(root, 'models'))
  .toSorted()
  .map((name) => 'models/' + name)

test('the manifest lists both generated figures and all four models', () => {
  expect(automataBase.map(({ id }) => id)).toEqual(['automata-boy', 'automata-girl'])
  expect(models).toEqual(automataBase.flatMap(({ asset, splat }) => [asset.path, splat]).toSorted())
  for (const { id, origin, content, asset, splat } of automataBase) {
    expect(origin).toBe('generated')
    expect({ id, kind: 'figure3D', path: `figures/${id}.json` }).toEqual(content)
    expect({ id: id + '-body', kind: 'model3D', role: 'figure', path: `models/${id}.glb` }).toEqual(asset)
    const figure = scene.figure(JSON.parse(read(content.path).toString()))
    expect(figure).toMatchObject({ id, model: asset.id, surface: 'mesh', clips: [] })
    expect(splat).toBe(`models/${id}.splat.glb`)
    const bytes = read(splat)
    const mark = JSON.parse(bytes.toString('utf8', 20, 20 + bytes.readUInt32LE(12))).asset.extras.automataBake
    expect(mark).toMatchObject({ format: 1, ...figure.bake, rig: figure.rig })
  }
})

for (const { id, asset } of automataBase) {
  test(
    id + ' passes the base figure gate at the approved rest height',
    () => {
      execFileSync('node', ['../../../scripts/check-base-figure-3d.ts', join(root, asset.path)], {
        cwd: import.meta.dir,
      })
      const model = scene.readGlb(asset.path, read(asset.path))
      if (!model.ok) throw new Error(model.problems[0]!.message)
      const skin = scene.readSkin(model.value, asset.path)
      if (!skin.ok) throw new Error(skin.problems[0]!.message)
      const rig = scene.readRig(model.value, asset.path, scene.boneNames('own'))
      if (!rig.ok) throw new Error(rig.problems[0]!.message)
      expect(restHeight(model.value, skin.value, rig.value)).toBeCloseTo(id === 'automata-boy' ? 1.76 : 1.64, 5)
    },
    30000,
  )
}

test('the published model ledger matches every byte count and SHA-256', () => {
  const rows = read('SOURCE.md')
    .toString()
    .split('\n')
    .filter((line) => line.startsWith('| models/'))
  expect(rows).toEqual(
    models.map((path) => {
      const bytes = read(path)
      return `| ${path} | ${bytes.length} | ${createHash('sha256').update(bytes).digest('hex')} |`
    }),
  )
})

test('the dependency-free package unpacks below 24 MB', () => {
  const folder = mkdtempSync(join(tmpdir(), 'base-figures-'))
  try {
    const manifest = JSON.parse(read('package.json').toString())
    for (const key of ['dependencies', 'peerDependencies', 'optionalDependencies'])
      expect(Object.keys(manifest[key] ?? {})).toEqual([])
    for (const path of ['package.json', 'README.md', 'SOURCE.md', 'figures', 'templates', 'models', 'clips'])
      cpSync(join(root, path), join(folder, path), { recursive: true })
    execFileSync(
      join(root, '../../node_modules/.bin/tsc'),
      ['-p', 'tsconfig.build.json', '--outDir', join(folder, 'dist')],
      { cwd: root },
    )
    const compiled = readFileSync(join(folder, 'dist/index.js'), 'utf8')
    expect(new Bun.Transpiler({ loader: 'js' }).scanImports(compiled)).toEqual(
      automataBase.map(({ template }) => ({ kind: 'import-statement', path: '../' + template })),
    )
    for (const [index, { template }] of automataBase.entries()) {
      expect(automataTemplates[index]).toEqual(JSON.parse(readFileSync(join(folder, template), 'utf8')))
    }
    const pack = execFileSync('npm', ['pack', '--offline', '--dry-run', '--json', '--ignore-scripts'], { cwd: folder })
    const [report] = JSON.parse(pack.toString())
    expect(report.unpackedSize).toBeLessThan(24_000_000)
    expect(report.files.map(({ path }: { path: string }) => path).toSorted()).toEqual(
      [
        'package.json',
        'README.md',
        'SOURCE.md',
        'dist/index.js',
        'dist/index.d.ts',
        ...automataBase.map(({ content }) => content.path),
        ...automataBase.map(({ template }) => template),
        ...models,
        ...clips,
      ].toSorted(),
    )
  } finally {
    rmSync(folder, { recursive: true, force: true })
  }
}, 30000)
