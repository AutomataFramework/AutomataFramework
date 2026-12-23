import { shaderPipeline3D } from '../../../src/stage/pipeline.ts'
import { plainLook3D } from '../../../src/look/plain.ts'
import { fixtureRenderer } from '../../lib/renderer.ts'
import { expect, test } from 'bun:test'
import { createContext, drawFrame, provide, newState } from '@automataframework/core'
import { automataLook3D, type Native3D } from '../../../src/index.ts'
import { attachNative3D } from '../../../src/gpu/native.ts'
import { drawing3D } from '../../../src/draw/draw.ts'
import { loadFigureDraws3D } from '../../../src/figure-draw/figures.ts'
import { selectPipeline3D } from '../../../src/stage/pipeline.ts'
import { projection3D } from '../../../src/scene.ts'
import { referenceBackend3D } from '../../lib/reference-backend.ts'
import { settings } from '../figures/game.ts'
import { reader } from '../figures/files.ts'
import { game, owners } from './scene.ts'

const contexts: Native3D[] = [
  { kind: 'webgpu', device: {} as GPUDevice, context: {} as GPUCanvasContext },
  { kind: 'webgl2', gl: {} as WebGL2RenderingContext },
]
for (const native of contexts)
  test('RST-85 native handles, byte balance and three target readback for ' + native.kind, async () => {
    const backend = attachNative3D(() => ({ ...referenceBackend3D(), name: native.kind }), native)
    expect(backend.native()).toBe(native)
    backend.account(256)
    backend.account(32)
    expect(backend.gpuBytes()).toBe(288)
    backend.account(-256)
    expect(backend.gpuBytes()).toBe(32)
    backend.account(-32)
    expect(backend.gpuBytes()).toBe(0)

    const own = createContext()
    const frame = provide(own, () => drawing3D(fixtureRenderer(), backend))
    await loadFigureDraws3D(backend, { manifest: settings, read: reader('mesh') }, own)
    frame.begin()
    provide(own, () => drawFrame(game, newState(game, { players: 1, seed: 1 })))
    const shot = frame.drawing.shot
    const projection = projection3D(shot, settings.size, { left: 0, top: 0, right: 320, bottom: 180 })
    const list = frame.list(projection, () => {})
    async function check(look: typeof plainLook3D) {
      const pipeline = shaderPipeline3D(look)
      pipeline.open(backend, null, 1)
      pipeline.resize(...settings.size)
      const targets = pipeline.targets()
      expect(targets.owner).toBe('r16uint')
      const visits: string[] = []
      pipeline.draw(list, shot, {
        postSolid(current) {
          expect(current).toBe(targets)
          visits.push('solid')
        },
        beforePresent(current) {
          expect(current).toBe(targets)
          visits.push('present')
        },
      })
      expect(visits).toEqual(['solid', 'present'])
      const { colour, depth, owner } = await targets.read()
      expect(owners(owner)).toEqual([82, 4097])
      expect(depth[90 * 320 + 187]).toBeLessThan(depth[90 * 320 + 20]!)
      expect(colour.length).toBe(320 * 180 * 4)
      pipeline.close()
    }
    await check(plainLook3D)
    await check(automataLook3D)
  })

test('only the last requested pipeline opens, with the same scene and current quality', () => {
  const backend = attachNative3D(referenceBackend3D, contexts[0]!)
  const scene = { meshes: [] }
  const events: string[] = []
  function look(name: string) {
    return {
      ...shaderPipeline3D(plainLook3D),
      name,
      open(graphics: typeof backend, built: typeof scene | null, quality: number) {
        expect(graphics).toBe(backend)
        expect(built).toBe(scene)
        events.push(name + quality)
      },
      close: () => events.push('close ' + name),
    }
  }
  const pipelines = selectPipeline3D([look('first'), look('second')], 'first')
  pipelines.activate(backend, scene, 1)
  pipelines.look('second')
  pipelines.look('first')
  expect(pipelines.pending(1)).toBe(false)
  pipelines.look('second')
  expect(() => pipelines.look('missing')).toThrow('missing')
  expect(events).toEqual(['first1'])
  pipelines.activate(backend, scene, 2)
  expect(pipelines.pending(2)).toBe(false)
  pipelines.close()
  expect(events).toEqual(['first1', 'close first', 'second2', 'close second'])
})

test('RST-113 a missing retro adapter leaves the physical pipeline selected', () => {
  const modern = { ...shaderPipeline3D(plainLook3D), name: 'studio', lighting: 'physical' as const }
  const pipelines = selectPipeline3D([modern, plainLook3D], 'modern')
  pipelines.setLook3D({ mood: 'night', textures: 'palette' })
  const before = pipelines.look3D()
  expect(() => pipelines.look('vintage')).toThrow(
    'The look asks for "retro" lighting, but the game did not hand in vintageLook3D. Pass it to module3D({ looks: [...] }).',
  )
  expect(pipelines.look3D()).toBe(before)
  pipelines.look('plain')
  pipelines.look('modern')
  expect(pipelines.look3D()).toEqual(before)
})

test('Plain uploads built meshes once, refreshes opacity and releases every buffer on switch', () => {
  const backend = attachNative3D(referenceBackend3D, contexts[0]!)
  const createProgram = backend.createProgram
  let programs = 0
  backend.createProgram = (source) => {
    if (source.pass === 'mesh') programs++
    return createProgram(source)
  }
  let uploads = 0,
    releases = 0
  backend.createGeometry = (geometry) => {
    uploads++
    if (geometry.live)
      geometry.live.release = () => {
        releases++
      }
    return geometry
  }
  const mesh = {
    owner: 7,
    positions: new Float32Array([0, 0, 0, 1, 0, 0, 0, 1, 0]),
    normals: new Float32Array(9),
    tangents: new Float32Array(9),
    uv: new Float32Array(6),
    lightmapUV: new Float32Array(6),
    sky: new Uint8Array(3),
    bentNormals: new Int8Array(6),
  }
  let alpha = 1
  const scene = { meshes: [mesh], opacity: (owner: number) => (owner === 7 ? alpha : 1) }
  const pipelines = selectPipeline3D([plainLook3D, automataLook3D], 'plain')
  const frame = provide(createContext(), () => drawing3D(fixtureRenderer(), backend))
  const shot = frame.drawing.shot
  const list = frame.list(projection3D(shot, settings.size, { left: 0, top: 0, right: 320, bottom: 180 }), () => {})
  const seen: number[] = []
  backend.drawSurfaces = ({ draws }) => {
    expect(draws).toHaveLength(1)
    expect(draws[0]!.uniforms[35]).toBe(7)
    seen.push(draws[0]!.uniforms[19]!)
  }
  const initial = uploads
  const initialPrograms = programs
  const pipeline = pipelines.activate(backend, scene, 1)
  pipeline.resize(...settings.size)
  for (const value of [1, 0.5, 0]) {
    alpha = value
    pipeline.draw(list, shot, { postSolid() {}, beforePresent() {} })
  }
  expect(seen).toEqual([1, 0.5, 0])
  expect(uploads - initial).toBe(1)
  expect(backend.gpuBytes()).toBe(3 * 11 * 4)
  pipelines.look('automata')
  pipelines.activate(backend, null, 1)
  expect(releases).toBe(1)
  expect(backend.gpuBytes()).toBe(0)
  pipelines.look('plain')
  pipelines.activate(backend, scene, 1)
  expect(programs - initialPrograms).toBe(1)
  pipelines.close()
  expect(releases).toBe(2)
  expect(backend.gpuBytes()).toBe(0)
})

test('Plain sets the pixel floor for splats inheriting solid and faded programs', () => {
  const backend = attachNative3D(referenceBackend3D, contexts[0]!)
  const pipeline = shaderPipeline3D(plainLook3D)
  const frame = provide(createContext(), () => drawing3D(fixtureRenderer(), backend))
  const shot = frame.drawing.shot
  const list = frame.list(projection3D(shot, settings.size, { left: 0, top: 0, right: 320, bottom: 180 }), () => {})
  const program = { ...list.solid.program, pass: 'splat' as const }
  const solid = { geometry: { vertices: new Float32Array() }, uniforms: new Float32Array(40) }
  const faded = { ...solid, uniforms: new Float32Array(40) }
  list.solid = { ...list.solid, program, draws: [solid] }
  list.faded.push({ program, draws: [faded], distance: 2, owner: 1, weight: 0.5 })
  pipeline.open(backend, null, 1)
  pipeline.resize(256, 128)
  pipeline.draw(list, shot, { postSolid() {}, beforePresent() {} })
  for (const { uniforms } of [solid, faded]) expect(Array.from(uniforms.slice(30, 32))).toEqual([1.5 / 256, 1.5 / 128])
  pipeline.close()
})
