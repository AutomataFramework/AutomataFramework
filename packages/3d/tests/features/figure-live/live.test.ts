import { test, expect } from 'bun:test'
import { createContext, provide, newState } from '@automataframework/core'
import { registerFigure3D, updateFigure3D, releaseFigure3D } from '../../../src/scene.ts'
import { bendy, heroFiles } from '../../lib/figure-fixture.ts'
import { glb } from '../../lib/glb.ts'
import { drawing3D } from '../../../src/features/draw/draw.ts'
import { compose3D, isFigureBatch3D as sceneGuard } from '../../../src/scene.ts'
import { drawBox3D, drawFigure3D, isFigureBatch3D, type GraphicsBackend3D } from '../../../src/index.ts'
import { draws, loadFigureDraws3D } from '../../../src/features/figures/figures.ts'
import { liveFigures3D } from '../../../src/features/figure-live/prepare.ts'
import { registry3D } from '../../../src/features/figure-live/api.ts'
import { referenceBackend3D } from '../../lib/reference-backend.ts'
import { settings } from '../figures/game.ts'
import { reader } from '../figures/files.ts'
import { mesh, cloud, rig, move, pose, origin } from './parts.ts'

const wrong = () => updateFigure3D('bird', { positions: move(mesh), normals: new Float32Array(6) })
function setup() {
  const own = createContext()
  let bytes = 0
  const backend: GraphicsBackend3D = {
    ...referenceBackend3D(),
    account(change) {
      bytes += change
    },
    gpuBytes: () => bytes,
    native() {
      throw Error('Unexpected native access.')
    },
  }
  const live = liveFigures3D(own, backend, draws(own))
  return { own, backend, live }
}
test('RST-106 invalid registrations and updates leave the old figure intact', async () => {
  const { own, backend } = setup()
  await loadFigureDraws3D(backend, { manifest: settings, read: reader('mesh') }, own)
  provide(own, () => {
    expect(() => registerFigure3D('hero', mesh, rig)).toThrow(/hero.*already/)
    expect(() => registerFigure3D('large', mesh, { joints: Array(129).fill(rig.joints[0]) })).toThrow(/128 joints/)
    expect(() => registerFigure3D('missing', [mesh, { ...cloud, joints: new Uint16Array([0, 0, 1, 0]) }], rig)).toThrow(
      /joint outside/,
    )
    expect(backend.gpuBytes()).toBe(0)
    registerFigure3D('bird', [mesh, cloud], rig)
    expect(() => registerFigure3D('bird', cloud, rig)).toThrow(/bird.*already/)
    for (const part of [-1, 0.5, 2]) expect(() => updateFigure3D('bird', { part })).toThrow(/part/)
    expect(wrong).toThrow(RangeError)
    expect(wrong).toThrow(/bird.*9.*normals.*6/)
    expect(() => updateFigure3D('bird', { part: 1, normals: mesh.normals })).toThrow(/normals.*cloud/)
    for (const name of ['rotations', 'scales', 'opacity'] as const)
      expect(() => updateFigure3D('bird', { [name]: cloud[name] })).toThrow(new RegExp(name + '.*mesh'))
    expect(registry3D().figures.get('bird')!.parts[0]!.positions).toEqual(mesh.positions)
    releaseFigure3D('bird')
    expect(() => releaseFigure3D('bird')).toThrow(/bird.*not registered/)
    expect(() => updateFigure3D('bird', {})).toThrow(/bird.*not registered/)
    expect(backend.gpuBytes()).toBe(0)
  })
})
test('RST-107 only the stage holds the copies and each dirty part uploads once', () => {
  const { own, backend, live } = setup()
  provide(own, () => {
    const state = newState(
      {
        init() {
          registerFigure3D('bird', [mesh, cloud], rig)
          return { score: 1 }
        },
        update: (current) => current,
      },
      { players: 1, seed: 7 },
    )
    const record = registry3D().figures.get('bird')!
    const uploads: number[] = []
    const upload = record.upload
    record.upload = (index) => {
      uploads.push(index)
      upload(index)
    }
    const positions = move(mesh)
    for (let i = 0; i < 100; i++) updateFigure3D('bird', { positions })
    updateFigure3D('bird', { part: 1, positions: move(cloud) })
    positions.fill(0)
    expect(uploads).toEqual([])
    live.flush()
    live.flush()
    expect(uploads).toEqual([0, 1])
    expect(record.parts[0]).toEqual({ ...mesh, positions: move(mesh), colors: new Uint8Array(12).fill(255) })
    expect(record.parts[1]).toEqual({ ...cloud, positions: move(cloud) })
    expect(state.game).toEqual({ score: 1 })
    expect(() => provide(createContext(), () => releaseFigure3D('bird'))).toThrow(/not registered/)
    expect(backend.gpuBytes()).toBe(328)
    live.close()
    expect(backend.gpuBytes()).toBe(0)
    expect(() => registerFigure3D('bird', mesh, rig)).toThrow(/Open/)
  })
})

test('RST-106 positions and normals remain independent even when registered from the same array', () => {
  const { own, live } = setup()
  provide(own, () => {
    registerFigure3D('shared', { ...mesh, normals: mesh.positions }, rig)
    updateFigure3D('shared', { positions: move(mesh) })
    live.flush()
    const first = draws().get('shared')!.parts[0]!
    expect(first.vertices.slice(3, 6)).toEqual(mesh.positions.slice(0, 3))
    live.close()
  })
})

test('RST-103 and RST-108 figure defaults, overrides and tags belong to the queued draw', () => {
  const { own, backend, live } = setup()
  provide(own, () => {
    const frame = drawing3D(backend)
    const list = () => frame.list(compose3D(origin), () => {}).solid.draws
    for (const layer of [-1, 32, 1.5, NaN])
      expect(() => registerFigure3D('bird', { ...mesh, layer }, rig)).toThrow(
        /^A figure layer must be a whole number from 0 to 31\.$/,
      )
    registerFigure3D('bird', [mesh, { ...cloud, layer: 31 }], rig)
    for (const layerMask of [-1, 2 ** 32, 1.5, NaN]) {
      const sentence = /^A figure layer mask must be a whole number from 0 to 4294967295\.$/
      expect(() => updateFigure3D('bird', { layerMask })).toThrow(sentence)
      expect(() => drawFigure3D('bird', pose, { layerMask })).toThrow(sentence)
    }
    frame.begin()
    const tag = { label: 'wing' }
    drawFigure3D('bird', pose, { tag })
    updateFigure3D('bird', { layerMask: 1 })
    drawFigure3D('bird', pose, { layerMask: 0x80000000 })
    drawFigure3D('bird', pose)
    drawFigure3D('bird', pose, { layerMask: 0 })
    const batches = list().filter(isFigureBatch3D)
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
    drawBox3D({ position3D: origin })
    expect(isFigureBatch3D(list()[0]!)).toBe(false)
    live.close()
  })
})

test('RST-108 manifest primitives carry their own layer in decoded order', async () => {
  const own = createContext()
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
