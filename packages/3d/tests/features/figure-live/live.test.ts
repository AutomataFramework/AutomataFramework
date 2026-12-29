import { fixtureRenderer } from '../../lib/renderer.ts'
import { test, expect } from 'bun:test'
import { createSimulationHost, newState } from '@automataframework/core'
import { registerFigure, updateFigure, releaseFigure } from '../../../src/scene.ts'
import { bendy, bendyFull, heroFiles } from '../../lib/figure-fixture.ts'
import { bake, json, options } from '../bake/fixture.ts'
import { glb } from '../../lib/glb.ts'
import { drawing3D } from '../../../src/draw/draw.ts'
import { compose, isFigureBatch as sceneGuard } from '../../../src/scene.ts'
import { drawBox, drawFigure, isFigureBatch } from '../../../src/index.ts'
import { draws } from '../../../src/figure-draw/submit.ts'
import { loadFigureDraws3D } from '../../../src/figure-draw/figures.ts'
import { liveFigures3D } from '../../../src/figure-draw/prepare.ts'
import { registry3D } from '../../../src/figure-draw/api.ts'
import { referenceBackend3D } from '../../lib/reference-backend.ts'
import { settings } from '../figures/game.ts'
import { reader } from '../figures/files.ts'
import { mesh, cloud, rig, move, pose, origin } from './parts.ts'

function loadCapsules(colliders: unknown) {
  const model = bendy()
  Reflect.deleteProperty(model.source.meshes[0]!.primitives[0]!, 'material')
  Object.assign(model.source, { extras: { automataClothColliders: colliders } })
  return loadHero(heroFiles('mesh', false).set('bendy.glb', glb(model)))
}

async function loadHero(files: ReturnType<typeof heroFiles>) {
  const read = async (path: string) => new Blob([new Uint8Array(files.get(path)!)])
  const own = createSimulationHost()
  try {
    await loadFigureDraws3D(referenceBackend3D(), { manifest: settings, read }, own)
    const hero = draws(own).get('hero')!
    return { order: hero.order, jointCount: hero.rig!.joints.length }
  } finally {
    own.destroy()
  }
}

test('the figure loader rejects malformed, excessive and out-of-range cloth capsules', async () => {
  const capsule = { shape: 'capsule', joint: 0, radius: 1, offset3D: [0, 0, 0], tail3D: [0, 1, 0] }
  await loadCapsules(Array.from({ length: 32 }, () => ({ ...capsule })))
  await expect(loadCapsules(Array.from({ length: 33 }, () => ({ ...capsule })))).rejects.toThrow(
    'invalid cloth colliders',
  )
  await expect(loadCapsules([{ ...capsule, radius: 0 }])).rejects.toThrow('invalid cloth colliders')
  await expect(loadCapsules([{ ...capsule, joint: bendy().source.skins[0]!.joints.length }])).rejects.toThrow(
    'invalid cloth colliders',
  )
})

test('a subset skin validates capsule indices against the full rig', async () => {
  const files = heroFiles('splat').set('bendy.glb', glb(bendyFull()))
  const baked = bake({ ...options, count: 101 })
  const source = JSON.parse(json(baked))
  const binary = baked.subarray(28 + baked.readUInt32LE(12))
  function load(joint: number) {
    const capsule = { shape: 'capsule', joint, radius: 1, offset3D: [0, 0, 0], tail3D: [0, 1, 0] }
    source.extras = { automataClothColliders: [capsule] }
    return loadHero(files.set('bendy.splat.glb', glb({ source, binary })))
  }
  const { order, jointCount } = await load(0)
  const joint = Math.max(...order)
  expect(joint).toBeGreaterThanOrEqual(order.length)
  await load(joint)
  await expect(load(jointCount)).rejects.toThrow('invalid cloth colliders')
})

function setup() {
  const own = createSimulationHost()
  let bytes = 0
  const backend = {
    ...referenceBackend3D(),
    account(change: number) {
      bytes += change
    },
    gpuBytes: () => bytes,
  }
  const live = liveFigures3D(own, backend, draws(own))
  return { own, backend, live }
}
test('RST-106 invalid registrations and updates leave the old figure intact', async () => {
  const { own, backend } = setup()
  const wrong = () => updateFigure(own, 'bird', { positions: move(mesh), normals: new Float32Array(6) })
  await loadFigureDraws3D(backend, { manifest: settings, read: reader('mesh') }, own)
  expect(() => registerFigure(own, 'hero', mesh, rig)).toThrow(/hero.*already/)
  expect(() => registerFigure(own, 'large', mesh, { joints: Array(129).fill(rig.joints[0]) })).toThrow(/128 joints/)
  expect(() =>
    registerFigure(own, 'missing', [mesh, { ...cloud, joints: new Uint16Array([0, 0, 1, 0]) }], rig),
  ).toThrow(/joint outside/)
  expect(backend.gpuBytes()).toBe(0)
  registerFigure(own, 'bird', [mesh, cloud], rig)
  expect(() => registerFigure(own, 'bird', cloud, rig)).toThrow(/bird.*already/)
  for (const part of [-1, 0.5, 2]) expect(() => updateFigure(own, 'bird', { part })).toThrow(/part/)
  expect(wrong).toThrow(RangeError)
  expect(wrong).toThrow(/bird.*9.*normals.*6/)
  expect(() => updateFigure(own, 'bird', { part: 1, normals: mesh.normals })).toThrow(/normals.*cloud/)
  for (const name of ['rotations', 'scales', 'opacity'] as const)
    expect(() => updateFigure(own, 'bird', { [name]: cloud[name] })).toThrow(new RegExp(name + '.*mesh'))
  expect(registry3D(own).figures.get('bird')!.parts[0]!.positions).toEqual(mesh.positions)
  releaseFigure(own, 'bird')
  expect(() => releaseFigure(own, 'bird')).toThrow(/bird.*not registered/)
  expect(() => updateFigure(own, 'bird', {})).toThrow(/bird.*not registered/)
  expect(backend.gpuBytes()).toBe(0)
})
test('RST-107 only the stage holds the copies and each dirty part uploads once', () => {
  const { own, backend, live } = setup()
  const state = newState(
    {
      init() {
        registerFigure(own, 'bird', [mesh, cloud], rig)
        return { score: 1 }
      },
      update: (current) => current,
    },
    { players: 1, seed: 7 },
    own,
  )
  const record = registry3D(own).figures.get('bird')!
  const uploads: number[] = []
  const upload = record.upload
  record.upload = (index) => {
    uploads.push(index)
    upload(index)
  }
  const positions = move(mesh)
  for (let i = 0; i < 100; i++) updateFigure(own, 'bird', { positions })
  updateFigure(own, 'bird', { part: 1, positions: move(cloud) })
  positions.fill(0)
  expect(uploads).toEqual([])
  live.flush()
  live.flush()
  expect(uploads).toEqual([0, 1])
  expect(record.parts[0]).toEqual({ ...mesh, positions: move(mesh), colors: new Uint8Array(12).fill(255) })
  expect(record.parts[1]).toEqual({ ...cloud, positions: move(cloud) })
  expect(state.game).toEqual({ score: 1 })
  expect(() => releaseFigure(createSimulationHost(), 'bird')).toThrow(/not registered/)
  expect(backend.gpuBytes()).toBe(328)
  live.close()
  expect(backend.gpuBytes()).toBe(0)
  expect(() => registerFigure(own, 'bird', mesh, rig)).toThrow(/Open/)
})

test('RST-106 positions and normals remain independent even when registered from the same array', () => {
  const { own, live } = setup()
  registerFigure(own, 'shared', { ...mesh, normals: mesh.positions }, rig)
  updateFigure(own, 'shared', { positions: move(mesh) })
  live.flush()
  const first = draws(own).get('shared')!.parts[0]!
  expect(first.vertices.slice(3, 6)).toEqual(mesh.positions.slice(0, 3))
  live.close()
})

test('RST-103 and RST-108 figure defaults, overrides and tags belong to the queued draw', () => {
  const { own, backend, live } = setup()
  const frame = drawing3D(fixtureRenderer(own), backend)
  const list = () => frame.list(compose(origin), () => {}).solid.draws
  for (const layer of [-1, 32, 1.5, NaN])
    expect(() => registerFigure(own, 'bird', { ...mesh, layer }, rig)).toThrow(
      /^A figure layer must be a whole number from 0 to 31\.$/,
    )
  registerFigure(own, 'bird', [mesh, { ...cloud, layer: 31 }], rig)
  for (const layerMask of [-1, 2 ** 32, 1.5, NaN]) {
    const sentence = /^A figure layer mask must be a whole number from 0 to 4294967295\.$/
    expect(() => updateFigure(own, 'bird', { layerMask })).toThrow(sentence)
    expect(() => drawFigure(fixtureRenderer(own), 'bird', pose, { layerMask })).toThrow(sentence)
  }
  frame.begin()
  const tag = { label: 'wing' }
  drawFigure(fixtureRenderer(own), 'bird', pose, { tag })
  updateFigure(own, 'bird', { layerMask: 1 })
  drawFigure(fixtureRenderer(own), 'bird', pose, { layerMask: 0x80000000 })
  drawFigure(fixtureRenderer(own), 'bird', pose)
  drawFigure(fixtureRenderer(own), 'bird', pose, { layerMask: 0 })
  const batches = list().filter(isFigureBatch)
  expect(batches.map(({ layer, layerMask }) => [layer, layerMask])).toEqual([
    [0, 0xffffffff],
    [31, 0xffffffff],
    [31, 2 ** 31],
    [0, 1],
  ])
  expect(batches[0]!.tag).toBe(tag)
  expect(batches[1]!.tag).toBe(tag)
  expect(batches[2]!.tag).toBeUndefined()
  expect(batches.every(sceneGuard)).toBe(true)
  frame.begin()
  drawBox(fixtureRenderer(own), { position3D: origin })
  expect(isFigureBatch(list()[0]!)).toBe(false)
  live.close()
})

test('RST-108 manifest primitives carry their own layer in decoded order', async () => {
  const own = createSimulationHost()
  const input = bendy()
  const primitives = input.source.meshes[0]!.primitives
  const part = primitives[0]!
  Reflect.deleteProperty(part, 'material')
  primitives.push(Object.assign({}, part, { extras: { automataLayer: 31 } }))
  const files = heroFiles('mesh').set('bendy.glb', glb(input))
  const read = async (path: string) => new Blob([new Uint8Array(files.get(path)!)])
  await loadFigureDraws3D(referenceBackend3D(), { manifest: settings, read }, own)
  const hero = draws(own).get('hero')!
  expect(hero.parts.map((geometry) => geometry.layer)).toEqual([0, 31])
  expect(hero.layerMask).toBe(0xffffffff)
})

test('RST-104 live region bytes follow indexed corners, copy updates and release their storage', () => {
  const { own, backend, live } = setup()
  const frame = drawing3D(fixtureRenderer(own), backend)
  function batches() {
    frame.begin()
    drawFigure(fixtureRenderer(own), 'bird', pose)
    live.flush()
    return frame.list(compose(origin), () => {}).solid.draws.filter(isFigureBatch)
  }
  const regions = new Uint8Array([0, 128, 255])
  const short = new Uint8Array(2)
  const register = () => registerFigure(own, 'bird', { ...mesh, regions: short }, rig)
  expect(register).toThrow(RangeError)
  expect(register).toThrow(/bird.*3.*regions.*2/)
  registerFigure(own, 'bird', [{ ...mesh, indices: new Uint32Array([2, 0, 2]), regions }, cloud], rig)
  regions.fill(7)
  const before = batches()
  expect(before[0]!.regionBuffer).toEqual(new Uint8Array([255, 0, 255]))
  expect(before[1]!.regionBuffer).toBeUndefined()
  expect(backend.gpuBytes()).toBe(331)
  const update = () => updateFigure(own, 'bird', { part: 1, positions: move(cloud), regions: short })
  expect(update).toThrow(RangeError)
  expect(update).toThrow(/bird.*1.*regions.*2/)
  expect(registry3D(own).figures.get('bird')!.parts[1]!.positions).toEqual(cloud.positions)
  updateFigure(own, 'bird', { regions })
  updateFigure(own, 'bird', { part: 1, regions: regions.subarray(0, 1) })
  regions.fill(0)
  const after = batches()
  expect(after.map(({ regionBuffer }) => regionBuffer)).toEqual([new Uint8Array([7, 7, 7]), new Uint8Array([7])])
  expect(after[0]!.regionBuffer).toBe(after[0]!.geometry.regions)
  expect(backend.gpuBytes()).toBe(332)
  updateFigure(own, 'bird', { positions: move(mesh) })
  expect(batches()[0]!.regionBuffer).toBe(after[0]!.regionBuffer)
  releaseFigure(own, 'bird')
  expect(backend.gpuBytes()).toBe(0)
  live.close()
})

for (const surface of ['mesh', 'splat'])
  test('RST-104 manifest regions follow ' + surface + ' geometry order', async () => {
    const own = createSimulationHost()
    const { source, binary } = bendy()
    const part = source.meshes[0]!.primitives[0]!
    Reflect.deleteProperty(part, 'material')
    const count = source.accessors[part.attributes.POSITION!]!.count
    const regions = Buffer.alloc(count, 17)
    regions.set([255, 128, 0])
    const indices = Buffer.from([2, 0, 1, 0])
    function add(byteOffset: number, size: number) {
      const bufferView = source.bufferViews.push({ buffer: 0, byteOffset, byteLength: size }) - 1
      return source.accessors.push({ bufferView, count: size, type: 'SCALAR', componentType: 5121 }) - 1
    }
    part.attributes['_REGION'] = add(binary.length, count)
    Object.assign(part, { indices: add(binary.length + count, 3), extras: { automataLayer: 2 } })
    const data = Buffer.concat([binary, regions, indices])
    source.buffers[0]!.byteLength = data.length
    const input = glb({ source, binary: data })
    const files = heroFiles(surface).set('bendy.glb', input)
    if (surface === 'splat') files.set('bendy.splat.glb', bake({ ...options, count: 101 }, input))
    const read = async (path: string) => new Blob([new Uint8Array(files.get(path)!)])
    await loadFigureDraws3D(referenceBackend3D(), { manifest: settings, read }, own)
    const geometry = draws(own).get('hero')!.parts[0]!
    expect(geometry.layer).toBe(2)
    if (surface === 'mesh') expect(geometry.regions).toEqual(new Uint8Array([0, 255, 128]))
    else {
      expect(geometry.regions).toHaveLength(101)
      expect(new Set(geometry.regions)).toEqual(new Set([0, 128, 255]))
    }
  })

test('live splat edits rebuild region levels and release their exact allocation', () => {
  const { own, backend, live } = setup()
  const points = {
    ...cloud,
    positions: Float32Array.of(0, 0, 0, 1, 0, 0, 2, 0, 0, 3, 0, 0),
    colors: new Uint8Array(12).fill(255),
    scales: new Float32Array(12).fill(1),
    rotations: new Float32Array(16),
    weights: Float32Array.from({ length: 16 }, (_, i) => Number(i % 4 === 0)),
    joints: new Uint16Array(16),
    opacity: new Float32Array(4).fill(1),
  }
  registerFigure(own, 'panel', points, rig)
  expect(backend.gpuBytes()).toBe((4 + 2 + 1) * 96)
  updateFigure(own, 'panel', { regions: Uint8Array.of(1, 2, 3, 4) })
  live.flush()
  expect(backend.gpuBytes()).toBe(4 * 97)
  updateFigure(own, 'panel', { regions: Uint8Array.of(4, 4, 4, 4) })
  live.flush()
  expect(backend.gpuBytes()).toBe((4 + 2 + 1) * 97)
  releaseFigure(own, 'panel')
  expect(backend.gpuBytes()).toBe(0)
})
