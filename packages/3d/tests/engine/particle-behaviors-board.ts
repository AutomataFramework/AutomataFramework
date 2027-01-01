import { assetDigest, createSimulationHost, type Emitter } from '@automataframework/core'
import { withOwner, type Api } from '../../../core/tests/lib/shader-fixture.ts'
import { drawing3D } from '../../src/draw/draw.ts'
import { instanceGeometry } from '../../src/figure-draw/render/geometry.ts'
import { batchStore3D } from '../../src/geometry/batches.ts'
import { modern, vintage } from '../../src/look.ts'
import { drawParticles } from '../../src/particles/draw.ts'
import { fixtureRenderer } from '../lib/renderer.ts'
import { courtyard, height, picture, width } from './courtyard.ts'
import { room } from './painted-board.ts'

const gpu = { count: 1, bounce: 0.6, collide: 'none' as const }
const spark: Emitter = {
  kind: 'emitter',
  format: 1,
  id: 'spark',
  seed: 7,
  count: 1,
  life: 2,
  size: 0.14,
  gravity: 0,
  spread: 0,
  speed: { least: 3, most: 3 },
  direction: [1, 0, 0],
  colours: ['#ff2200'],
  material: 'ember',
  fade: 'none',
  lessMotion: 'still',
  gpu,
}
const child: Emitter = { ...spark, id: 'flash', spread: 180, colours: ['#00ffff'], gpu: { ...gpu, count: 16 } }
const streak = { ...spark, gpu: { ...gpu, trail: { points: 6, width: 0.09 } } }
const fall = (collide: 'depth' | 'height'): Emitter => ({
  ...spark,
  direction: [0, -1, 0],
  spread: 7,
  gpu: { ...gpu, count: 8, collide },
})
const field = (strength: number): Emitter => ({
  ...spark,
  speed: { least: 2, most: 2 },
  spread: 180,
  gpu: { ...gpu, count: 64, pulls: [{ position3D: [-1, 1.55, 0], strength, radius: 4 }] },
})
export const board = (api: Api) =>
  withOwner(api, async (owner) => {
    using host = createSimulationHost()
    const renderer = fixtureRenderer(host)
    const drawing = drawing3D(renderer, batchStore3D())
    const scene = room('calibration', true)
    scene.built.meshes.splice(1)
    const { graph, selection, matrix, shot, problems } = await courtyard(owner, undefined, scene)
    graph.sync(selection, 'medium')
    graph.controls.resize(width, height)
    const results = []
    try {
      for (const lighting of ['physical', 'retro', 'painted'] as const) {
        const preset = lighting === 'physical' ? modern : vintage
        const medium = {
          ...preset.passes.medium,
          antiAliasing: 'off' as const,
          exposure: 'off' as const,
          bloom: 0,
          ambientOcclusion: 'off' as const,
          gpuParticles: 128,
        }
        selection.setLook3D({ ...preset, lighting, gridLines: 0, edges: false, passes: { ...preset.passes, medium } })
        const pending = new Map()
        function render(file: Emitter | undefined, tick: number, still = false) {
          drawing.begin()
          const requests = file
            ? [
                {
                  file,
                  time: { tick, startTick: 0, tickProgress: 0 },
                  impact: { position3D: { x: -1, y: 1.55, z: 0 } },
                },
              ]
            : []
          drawParticles(renderer, requests, selection.passes().gpuParticles, still, {
            pending,
            tick,
            tickProgress: 0,
            lookup: () => child,
          })
          const list = drawing.list(matrix, () => {})
          graph.draw(list, shot, { postSolid() {}, beforePresent() {} })
          const instances = list.solid.draws[0]?.instances
          return instances && instanceGeometry.get(instances)
        }
        async function capture(mode: string, file: Emitter | undefined, tick: number, still = false) {
          const geometry = render(file, tick, still)
          const bytes = await graph.readScreen()
          async function column(name: string) {
            const attr = geometry?.getAttribute(name)
            return attr
              ? Array.from(
                  new Float32Array(
                    await owner.renderer.getArrayBufferAsync(attr as import('three/webgpu').BufferAttribute),
                  ),
                )
              : []
          }
          const [x, y, z, pigment] = await Promise.all([
            column('columnX'),
            column('columnY'),
            column('columnZ'),
            column('pigment'),
          ])
          return {
            lighting,
            mode,
            presented: assetDigest(bytes),
            png: picture(bytes).png,
            x,
            y,
            z,
            pigment: pigment.slice(0, 3),
          }
        }
        async function samples() {
          const rows = [await capture('empty', undefined, 0)]
          async function collision(mode: 'height' | 'depth') {
            const file = fall(mode)
            render(undefined, 0)
            render(file, 0)
            render(file, 27)
            rows.push(await capture(mode, file, 30), await capture(mode + '-bounce', file, 36))
          }
          await collision('depth')
          await collision('height')
          rows.push(await capture('start', streak, 0))
          function advance() {
            for (let tick = 0; tick < 30; tick += 3) render(streak, tick)
          }
          advance()
          rows.push(await capture('trail', streak, 30), await capture('plain', spark, 30))
          advance()
          rows.push(
            await capture('replay', streak, 30),
            await capture('still', streak, 30, true),
            await capture('still-later', streak, 36, true),
          )
          rows.push(await capture('attract', field(9), 30), await capture('repel', field(-9), 30))
          rows.push(await capture('parent', { ...spark, life: 0.5, gpu: { ...gpu, child: child.id } }, 24))
          rows.push(await capture('birth', undefined, 30), await capture('child', undefined, 36))
          return rows
        }
        // oxlint-disable-next-line no-await-in-loop -- read back each look before replacing its targets.
        results.push(...(await samples()))
      }
    } finally {
      graph.controls.close()
    }
    await owner.destroy()
    return { api: owner.gpu.api, results, problems, released: owner.bytes() }
  })
