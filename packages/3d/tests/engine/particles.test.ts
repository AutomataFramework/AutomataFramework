import { drawBox } from '../../src/draw/commands.ts'
import { figureOffset } from '../../src/shaders/shared/layout.ts'
import { expect, test } from 'bun:test'
import { createSimulationHost, type Emitter } from '@automataframework/core'
import type { RenderOwner } from '@automataframework/core/render'
import { makeBuffer } from '../../../core/src/render/pictures/buffers.ts'
import { drawing3D } from '../../src/draw/draw.ts'
import { batchStore3D } from '../../src/geometry/batches.ts'
import { particleSeed } from '../../src/particles/compute/spawn.ts'
import { drawParticles } from '../../src/particles/draw.ts'
import { particleNodes } from '../../src/particles/nodes.ts'
import { createRenderGraph3D } from '../../src/render-graph/execution/graph.ts'
import { frame } from '../features/render-graph/frame.ts'
import { fixtureRenderer } from '../lib/renderer.ts'

const file: Emitter = {
  kind: 'emitter',
  format: 1,
  id: 'sparks',
  seed: 123,
  count: 2,
  life: 1,
  size: 1,
  direction: [0, 1, 0],
  speed: { least: 2, most: 2 },
  spread: 0,
  gravity: 0,
  fade: 'none',
  colours: ['#ffffff'],
  material: 'ember',
  lessMotion: 'still',
  gpu: { count: 8, bounce: 0.3, collide: 'none' },
}
const impact = { position3D: { x: 0, y: 1, z: 2 } }
const time = { startTick: 1, tick: 16, tickProgress: 0 }

const sequence = (seed: number) => Array.from({ length: 1000 }, (_, index) => particleSeed(seed, index))

test('spawn repeats on replay and separates births on the same tick', () => {
  const samples = sequence(0x7fffffff)
  expect(sequence(0x7fffffff)).toEqual(samples)
  expect(new Set(samples).size).toBe(1000)
  expect(particleSeed(123, 7, 1)).not.toBe(particleSeed(123, 7, 0))
  expect(sequence(0x7ffffffe)[32]).not.toBe(samples[32])
})

for (const api of ['webgpu', 'webgl2'])
  test(api + ' caps shared particle storage, respects motion and releases live bursts', () => {
    using host = createSimulationHost()
    const renderer = fixtureRenderer(host)
    const drawing = drawing3D(renderer, batchStore3D())
    let bytes = 0
    const buffer: RenderOwner['buffer'] = (name, use, data, size = 1) => {
      bytes += data.byteLength
      return makeBuffer(name, use, data, size, (held) => {
        bytes -= held.bytes
      })
    }
    const owner = {
      gpu: { api, features: new Set() },
      buffer,
      targets: { stencil() {} },
      renderer: {
        info: { frame: 1, render: { drawCalls: 0, triangles: 0 } },
        getRenderTarget() {},
        setRenderTarget() {},
        compute() {},
      },
    } as unknown as RenderOwner
    expect(particleNodes(0)).toEqual([])
    const nodes = particleNodes(10)
    expect(nodes[0]!.compute).toBe('optional')
    const graph = createRenderGraph3D(owner, nodes, () => 0)
    function show(source: Emitter, reduced: boolean) {
      const view = frame(64, 64)
      drawing.begin()
      const request = { file: source, time, impact }
      drawParticles(renderer, [request, { ...request, file: { ...source } }], api === 'webgpu' ? 10 : 0, reduced)
      const draws = drawing.list(view.draws.projection, () => {})
      graph.run({ ...view, draws })
      return draws.solid.draws
    }
    expect(show({ ...file, lessMotion: 'none' }, true)).toHaveLength(0)
    expect(bytes).toBe(0)
    const normal = show(file, false)
    expect(normal).toHaveLength(2)
    if (api === 'webgl2') {
      expect(graph.trace()[0]).toMatchObject({ skipped: true, reason: 'Compute needs WebGPU.' })
      expect(normal[0]!.instances![7]).toBe(1.5)
    } else {
      expect(graph.trace()[0]!.passes).toBe(4)
      expect(bytes).toBe(10 * 6 * 16)
    }
    const still = show(file, true)
    expect(still).toHaveLength(2)
    if (api === 'webgl2') expect(still[0]!.instances![7]).toBe(1)
    expect(bytes).toBe(api === 'webgpu' ? 10 * 6 * 16 : 0)
    graph.destroy()
    expect(bytes).toBe(0)
  })

test('all particles belong to the burst and leave the next draw its owner', () => {
  using host = createSimulationHost()
  const renderer = fixtureRenderer(host)
  const drawing = drawing3D(renderer, batchStore3D())
  drawing.begin()
  drawParticles(renderer, [{ file: { ...file, count: 24 }, time, impact }], 0, false)
  drawBox(renderer, impact)
  const [burst, next] = drawing.list(frame(64, 64).draws.projection, () => {}).solid.draws
  const owners = burst!.instances!.filter((_, index) => index % 16 === 15)
  expect(Array.from(owners)).toEqual(Array(24).fill(1))
  expect(next!.uniforms[figureOffset.owner]).toBe(2)
})

test('CPU bursts resume after the first lifetime and stay absent between repeats', () => {
  using host = createSimulationHost()
  const renderer = fixtureRenderer(host)
  const drawing = drawing3D(renderer, batchStore3D())
  function sample(tick: number) {
    drawing.begin()
    drawParticles(renderer, [{ file: { ...file, repeat: 2 }, time: { ...time, tick }, impact }], 8, false)
    return drawing.list(frame(64, 64).draws.projection, () => {}).solid.draws
  }
  expect(sample(61)).toHaveLength(0)
  const repeated = sample(136)
  expect(repeated).toHaveLength(1)
  expect(repeated[0]!.instances![7]).toBe(1.5)
})
