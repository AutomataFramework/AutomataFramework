import { afterEach, expect, test } from 'bun:test'
import { hash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { coreKinds, firstUid, writeContent } from '@automataframework/core'
import { encodePng, glbPictures } from '@automataframework/art'
import { crate, glb, splatFile } from '../../../../3d/tests/lib/glb.ts'
import { assetSettings, exportKind } from '../../../src/index.ts'
import { asWritten, mcp, templateGame } from '../../lib/tools.ts'

const roots: string[] = []
afterEach(() => {
  for (const folder of roots.splice(0)) rmSync(folder, { recursive: true, force: true })
})
function game() {
  const cwd = templateGame()
  roots.push(cwd)
  const path = (file: string) => join(cwd, 'public', file)
  const read = (file: string) => readFileSync(path(file), 'utf8')
  const write = (file: string, data: Uint8Array | string) => {
    mkdirSync(dirname(path(file)), { recursive: true })
    writeFileSync(path(file), data)
  }
  const manifest = JSON.parse(read('automata.json'))
  const save = () => write('automata.json', writeContent(coreKinds.manifest, manifest))
  function add(id: string, file: string, bytes: Uint8Array) {
    const kind = file.endsWith('png') ? 'image' : 'model3D'
    const uid = firstUid(kind, id)
    manifest.assets.push({ id, kind, path: file, uid, sha256: hash('sha256', bytes), bytes: bytes.length })
    write(file, bytes)
    save()
    return uid
  }
  const link = (name: string) => {
    const folder = join(cwd, 'node_modules/@automataframework')
    mkdirSync(folder, { recursive: true })
    symlinkSync(join(import.meta.dirname, '../../../../' + name), join(folder, name), 'junction')
  }
  const run = (...args: string[]) => asWritten(cwd, args)
  return { cwd, manifest, save, add, write, read, run, path, link }
}
function raw() {
  const pixels = new Uint8Array(64 * 64 * 4)
  for (let index = 0; index < 2000; index++) pixels.set([index >> 8, index, 42, 255], index * 4)
  return encodePng(64, 64, pixels)
}
test('A-32 detects 2000 colours without marks on a sprite and inside a GLB, then checks the cleaned bytes again', async () => {
  const { cwd, manifest, save, add, write, read, run, link } = game()
  link('3d')
  const picture = raw()
  add('hero', 'hero.png', picture)
  const model = crate()
  Object.assign(model.source.samplers[0]!, { magFilter: 9728 })
  Object.assign(model.source.images[0]!, { name: 'coat' })
  const bytes = glbPictures(glb(model)).replace(new Map([[0, picture]]))
  add('actor', 'actor.glb', bytes)
  const theme = { kind: 'theme', id: 'theme', uid: firstUid('theme', 'theme') }
  manifest.content.push({ ...theme, path: 'config/theme.json' })
  write('config/theme.json', JSON.stringify({ ...theme, format: 1, pixelArt: true }))
  const yard = JSON.parse(read('content/yard.json'))
  yard.objects[0].components = { sprite2D: { picture: 'hero' } }
  write('content/yard.json', JSON.stringify(yard))
  save()
  const first = await run('check', '--write')
  expect(first.code).toBe(1)
  for (const label of ['hero.png', 'actor.glb image coat']) {
    expect(first.said).toContain(label + ' is drawn as pixel art and has no settings')
    expect(first.said).toContain(label + ' The picture has 2000 colours.')
  }
  const made = await run('asset', 'prepare', 'hero.png')
  expect(made.code, made.said).toBe(0)
  const embedded = await mcp(cwd, 'asset_prepare', { file: 'actor.glb' })
  expect(embedded.error, embedded.said).toBe(false)
  const clean = await run('check')
  expect(clean.code, clean.said).toBe(0)
  const meta = 'content/assets/actor.meta.json'
  const settings = JSON.parse(read(meta))
  expect(settings.images[0].pixelArt).toMatchObject({ origin: 'unknown', rawSha256: hash('sha256', picture) })
  settings.images = { coat: { pixelArt: { origin: 'hand', maxColours: 16 } } }
  write(meta, writeContent(assetSettings, settings))
  write('actor.glb', bytes)
  write('hero.png', picture)
  const again = await run('check')
  expect(again.said).toContain('2000 colours. The limit is 16')
  expect(again.said).toContain('hero.png The picture has 2000')
}, 30000)

test('A-32 repairs a unique digest move without changing author settings or guessing between copies', async () => {
  const { add, write, run, read, path, link } = game()
  link('3d')
  const bytes = glb()
  const uid = add('crate', 'crate.glb', bytes)
  const file = 'content/assets/crate.meta.json'
  write(
    file,
    writeContent(assetSettings, {
      format: 1,
      kind: 'assetSettings',
      id: 'crate',
      uid,
      sha256: hash('sha256', bytes),
      class: 'prop',
      budget: { triangles: 12 },
      compression: { quality: 80 },
      overrides: { web: { scale: 2 } },
    }),
  )
  const before = read(file)
  renameSync(path('crate.glb'), path('moved.glb'))
  write('copy.glb', bytes)
  expect((await run('check', '--write')).code).toBe(1)
  expect(JSON.parse(read('automata.json')).assets[0].path).toBe('crate.glb')
  rmSync(path('copy.glb'))
  const stale = await run('export', 'web', '--check')
  expect(stale.said).toContain('crate.glb moved to moved.glb')
  const fixed = await run('check', '--write')
  expect(fixed.code, fixed.said).toBe(0)
  expect(JSON.parse(read('automata.json')).assets[0]).toMatchObject({ path: 'moved.glb', uid })
  expect(read(file)).toBe(before)
}, 30000)

test('A-32 check and export enforce the strictest enabled target, asset and class budgets', async () => {
  const { cwd, manifest, add, save, write, run, link } = game()
  link('3d')
  const bytes = glb()
  const uid = add('crate', 'crate.glb', bytes)
  const entry = { id: 'distribution', kind: 'export', uid: firstUid('export', 'distribution') }
  manifest.content.push({ ...entry, path: exportKind.path })
  const targets = {
    web: { enabled: true, limits: { triangles: 12 } },
    itch: {
      enabled: true,
      limits: {
        triangles: 10,
        gpuMegabytes: 0.0001,
        textureMegabytes: 0.00001,
        fileMegabytes: 0.0001,
        totalMegabytes: 0.0002,
      },
    },
  }
  const publish = () => write(exportKind.path, writeContent(exportKind, { format: 1, ...entry, targets }))
  publish()
  save()
  for (const args of [['check'], ['check', '--target', 'itch'], ['export', 'itch', '--check'], ['export', 'itch']]) {
    // oxlint-disable-next-line no-await-in-loop -- inspect each command against the same project
    const result = await run(...args)
    expect(result.code).toBe(1)
    expect(result.said).toContain('crate uses 12 triangles. The limit is 10 (target itch). Simplify the mesh.')
    expect(result.said).toContain('16 texture bytes. The limit is 10')
    expect(result.said).toContain('260 GPU bytes. The limit is 100')
    expect(result.said).toContain(bytes.length + ' bytes. The limit is 100')
    expect(result.said).toContain('The limit is 200 (target itch)')
  }
  expect(existsSync(join(cwd, 'dist'))).toBe(false)
  const web = await run('export', 'web', '--check')
  expect(web.code, web.said).toBe(0)
  targets.itch.enabled = false
  publish()
  expect((await run('check')).code).toBe(0)
  write(
    'content/assets/crate.meta.json',
    writeContent(assetSettings, { format: 1, id: 'crate', kind: 'assetSettings', uid, budget: { triangles: 8 } }),
  )
  expect((await run('check', '--target', 'web')).said).toContain('limit is 8 (content/assets/crate.meta.json)')
  const points = glb(splatFile([0, 1, 2, 3, 4, 5]))
  add('dust', 'dust.glb', points)
  manifest.assets[1].surface = 'splat'
  save()
  writeFileSync(
    join(cwd, 'automata.config.ts'),
    "export default {modules:[{name:'console',targets:[{id:'console',tags:['console'],limits:{splats:1}}]}]}",
  )
  expect((await run('check', '--target', 'console')).said).toContain(
    'dust uses 2 splats. The limit is 1 (target console)',
  )
}, 30000)

test('A-32 a re-import applies the saved transform and preserves every author field and uid', async () => {
  const { cwd, write, read, run, link } = game()
  link('build-3d')
  mkdirSync(join(cwd, 'intake'))
  const source = join(cwd, 'intake/box.glb')
  const original = glb()
  writeFileSync(source, original)
  const args = [
    'asset',
    'prepare',
    'intake/box.glb',
    'box',
    '--origin',
    'made by hand',
    '--clearance',
    'Cleared 2026-12-21',
  ]
  const first = await run(...args, '--class', 'prop', '--scale', '1')
  expect(first.code, first.said).toBe(0)
  const file = 'content/assets/box.meta.json'
  const settings = JSON.parse(read(file))
  expect(settings.sha256).toBe(hash('sha256', original))
  expect(settings.uid).toEqual(JSON.parse(read('automata.json')).assets[0].uid)
  const old = JSON.parse(read('models/box/manifest.json'))
  Object.assign(settings, {
    up: 'y',
    scale: 1.25,
    pivot3D: { x: 1, y: 0, z: 0 },
    camera: 'props',
    materials: { gone: { material: 'blue' } },
    meshes: { lost: { hidden: true, collider: 'box', tags: ['red'] } },
    clips: { run: { clip: 'jog' } },
    levels: { near: 100, middle: 50 },
    boneMap: { hips: 'pelvis' },
    images: {
      0: { pixelArt: { origin: 'hand', cell: 1, maxColours: 8, originSign: 'drawn', rawSha256: settings.sha256 } },
    },
    compression: 'lossless',
    overrides: { itch: { quality: 2 } },
    import: { quality: 3 },
    budget: { triangles: 20, splats: 2, textureMegabytes: 4 },
  })
  write(file, writeContent(assetSettings, settings))
  const before = read(file)
  const model = crate()
  Object.assign(model.source.materials[0]!, { name: 'stone' })
  writeFileSync(source, glb(model))
  const conflict = await run(...args, '--scale', '2')
  expect(conflict.code).toBe(1)
  expect(conflict.said).toContain('--scale is 2 but box.meta.json sets 1.25')
  expect(JSON.parse(read('models/box/manifest.json'))).toEqual(old)
  const again = await run(...args)
  expect(again.code, again.said).toBe(0)
  expect(again.said).toContain('Unused meshes setting: lost')
  expect(again.said).toContain('New materials name: stone')
  expect(read(file)).toBe(before)
  const updated = JSON.parse(read('models/box/manifest.json'))
  expect(updated).toMatchObject({ scale: 1.25, camera: 'props', size: [2.5, 2.5, 2.5] })
  expect(updated.source.sha256).not.toBe(old.source.sha256)
  expect(JSON.parse(read('automata.json')).assets[0]).toMatchObject({
    uid: settings.uid,
    sha256: updated.outputs[0].sha256,
  })
  expect((await run('check')).said).toContain('boneMap.hips names unknown joint pelvis')
}, 30000)

test('A-32 checks missing and repeated joints and refuses embedded JPEG on a nearest sampler', async () => {
  const { add, write, run, link } = game()
  link('3d')
  const model = crate(true)
  Object.assign(model.source.nodes[1]!, { name: 'root' })
  Object.assign(model.source.samplers[0]!, { magFilter: 9728 })
  model.source.images[0]!.mimeType = 'image/jpeg'
  const uid = add('rig', 'rig.glb', glb(model))
  write(
    'content/assets/rig.meta.json',
    writeContent(assetSettings, {
      format: 1,
      kind: 'assetSettings',
      id: 'rig',
      uid,
      boneMap: { hips: 'root', spine: 'root' },
    }),
  )
  const checked = await run('check')
  expect(checked.said).toContain('boneMap.head is missing')
  expect(checked.said).toContain('boneMap.spine uses root twice')
  expect(checked.said).toContain('JPEG')
})

test('A-32 reports the model class limit when the author permits more triangles', async () => {
  const { add, write, run, link } = game()
  link('3d')
  const model = crate()
  const primitive = model.source.meshes[0]!.primitives[1]!
  model.source.meshes[0]!.primitives = Array(151).fill(primitive)
  const uid = add('heavy', 'heavy.glb', glb(model))
  write(
    'content/assets/heavy.meta.json',
    writeContent(assetSettings, {
      format: 1,
      kind: 'assetSettings',
      id: 'heavy',
      uid,
      class: 'prop-small',
      budget: { triangles: 4000 },
    }),
  )
  expect((await run('check')).said).toContain('heavy uses 1510 triangles. The limit is 1500 (class prop-small)')
})

test('A-32 moving a prepared model keeps its identity even when both generated levels match its digest', async () => {
  const { cwd, read, run, path, link } = game()
  link('build-3d')
  mkdirSync(join(cwd, 'intake'))
  writeFileSync(join(cwd, 'intake/crate.glb'), glb())
  const made = await run(
    'asset',
    'prepare',
    'intake/crate.glb',
    'crate',
    '--class',
    'prop',
    '--origin',
    'made by hand',
    '--clearance',
    'Cleared 2026-12-21',
  )
  expect(made.code, made.said).toBe(0)
  const meta = 'content/assets/crate.meta.json'
  const before = read(meta)
  renameSync(path('models/crate/model.glb'), path('elsewhere.glb'))
  const repair = await run('check', '--write')
  expect(repair.code, repair.said).toBe(0)
  expect(JSON.parse(read('automata.json')).assets[0]).toMatchObject({
    uid: JSON.parse(before).uid,
    path: 'elsewhere.glb',
  })
  expect(read(meta)).toBe(before)
}, 30000)

test('A-32 the first figure import suggests known joints and retains a corrected map', async () => {
  const { cwd, read, write, run, link } = game()
  link('build-3d')
  const figure = crate(true)
  Object.assign(figure.source.nodes[1]!, { name: 'hips' })
  mkdirSync(join(cwd, 'intake'))
  writeFileSync(join(cwd, 'intake/dancer.glb'), glb(figure))
  const args = [
    'asset',
    'prepare',
    'intake/dancer.glb',
    'dancer',
    '--class',
    'figure',
    '--origin',
    'made by hand',
    '--clearance',
    'Cleared 2026-12-21',
  ]
  const made = await run(...args)
  expect(made.code, made.said).toBe(0)
  const path = 'content/assets/dancer.meta.json'
  const first = JSON.parse(read(path))
  expect(first.boneMap).toEqual({ hips: 'hips' })
  const corrected = writeContent(assetSettings, { ...first, boneMap: { spine: 'hips' } })
  write(path, corrected)
  const again = await run(...args)
  expect(again.code, again.said).toBe(0)
  expect(read(path)).toBe(corrected)
}, 30000)
