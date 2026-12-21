import { expect, test } from 'bun:test'
import { createContext, drawFrame, provide, newState } from '@automataframework/core'
import { automataLook3D, framePipeline3D, plainLook3D, type Native3D } from '../../../src/index.ts'
import { attachNative3D } from '../../../src/features/backend-native/native.ts'
import { drawing3D } from '../../../src/features/draw/draw.ts'
import { loadFigureDraws3D } from '../../../src/features/figures/figures.ts'
import { pipelineSwitch3D } from '../../../src/features/frame-pipeline/pipeline.ts'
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
    const frame = provide(own, () => drawing3D(backend))
    await loadFigureDraws3D(backend, { manifest: settings, read: reader('mesh') }, own)
    frame.begin()
    provide(own, () => drawFrame(game, newState(game, { players: 1, seed: 1 })))
    const shot = frame.drawing.shot
    const projection = projection3D(shot, settings.size, { left: 0, top: 0, right: 320, bottom: 180 })
    const list = frame.list(projection, () => {})
    async function check(look: typeof plainLook3D) {
      const pipeline = framePipeline3D(look)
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
      ...framePipeline3D(plainLook3D),
      name,
      open(graphics: typeof backend, built: typeof scene | null, quality: number) {
        expect(graphics).toBe(backend)
        expect(built).toBe(scene)
        events.push(name + quality)
      },
      close: () => events.push('close ' + name),
    }
  }
  const pipelines = pipelineSwitch3D([look('first'), look('second')], 'first')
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
  const modern = { ...framePipeline3D(plainLook3D), name: 'studio', lighting: 'physical' as const }
  const pipelines = pipelineSwitch3D([modern, plainLook3D], 'modern')
  pipelines.setLook3D({ mood: 'night', textures: 'palette' })
  const before = pipelines.look3D()
  expect(() => pipelines.look('vintage')).toThrow(
    'The look asks for "retro" lighting, but the game did not hand in vintageLook3D. Pass it to openStage3D({ looks: [...] }).',
  )
  expect(pipelines.look3D()).toBe(before)
  pipelines.look('plain')
  pipelines.look('modern')
  expect(pipelines.look3D()).toEqual(before)
})
