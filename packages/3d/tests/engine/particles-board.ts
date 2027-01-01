import { assetDigest, createSimulationHost, particlesAt3D, type Emitter } from '@automataframework/core'
import { withOwner, type Api } from '../../../core/tests/lib/shader-fixture.ts'
import { drawBox } from '../../src/draw/commands.ts'
import { drawing3D } from '../../src/draw/draw.ts'
import { batchStore3D } from '../../src/geometry/batches.ts'
import { modern, vintage } from '../../src/look.ts'
import { particleViews } from './particle-views.ts'
import { drawParticles } from '../../src/particles/draw.ts'
import { fixtureRenderer } from '../lib/renderer.ts'
import { courtyard, height, picture, width } from './courtyard.ts'

const sparks: Emitter = {
  kind: 'emitter',
  format: 1,
  id: 'sparks',
  seed: 31,
  count: 24,
  life: 1,
  size: 0.14,
  speed: { least: 1, most: 4 },
  direction: [0, 1, 0],
  spread: 75,
  gravity: -3,
  colours: ['#ff751c', '#11ccee', '#fcffad'],
  material: 'ember',
  fade: 'shrink',
  lessMotion: 'still',
  gpu: { count: 256, collide: 'none', bounce: 0.3 },
}
const time = { startTick: 7, tick: 31, tickProgress: 0.25 }
const origin = { x: 0, y: 1.25, z: 2 }

export const views = () => particleViews(sparks)

export const board = (api: Api) =>
  withOwner(api, async (owner) => {
    using host = createSimulationHost()
    const renderer = fixtureRenderer(host)
    const drawing = drawing3D(renderer, batchStore3D())
    const { graph, selection, matrix, shot, problems } = await courtyard(owner)
    const results = []
    graph.sync(selection, 'medium')
    try {
      graph.controls.resize(width, height)
      for (const lighting of ['physical', 'retro', 'painted'] as const) {
        const preset = lighting === 'physical' ? modern : vintage
        for (const mode of ['empty', 'boxes', 'cpu', 'still', 'gpu', 'repeat', 'frozen', 'hidden', 'idle']) {
          const enabled = ['gpu', 'repeat', 'frozen', 'hidden', 'idle'].includes(mode)
          const medium = {
            ...preset.passes.medium,
            antiAliasing: 'off' as const,
            exposure: 'off' as const,
            bloom: 0,
            ambientOcclusion: 'off' as const,
            gpuParticles: enabled ? 128 : 0,
          }
          selection.setLook3D({ ...preset, lighting, gridLines: 0, edges: false, passes: { ...preset.passes, medium } })
          drawing.begin()
          if (mode === 'boxes') {
            for (const { position3D, size, colour } of particlesAt3D(sparks, time)) {
              drawBox(renderer, {
                material: sparks.material,
                color: colour,
                scale3D: { x: size, y: size, z: size },
                position3D: { x: origin.x + position3D.x, y: origin.y + position3D.y, z: origin.z + position3D.z },
              })
            }
          } else if (mode !== 'empty' && mode !== 'idle') {
            const file = mode === 'hidden' ? { ...sparks, lessMotion: 'none' as const } : sparks
            drawParticles(
              renderer,
              [{ file, time, impact: { position3D: origin } }],
              selection.passes().gpuParticles,
              ['still', 'frozen', 'hidden'].includes(mode),
            )
          }
          const list = drawing.list(matrix, () => {})
          graph.draw(list, shot, { postSolid() {}, beforePresent() {} })
          // oxlint-disable-next-line no-await-in-loop -- Read the current target before drawing the next sample.
          const bytes = await graph.readScreen()
          const node = graph.trace().find((row) => row.node === 'particles')
          results.push({
            lighting,
            mode,
            presented: assetDigest(bytes),
            png: picture(bytes).png,
            draws: list.solid.draws.length,
            passes: node?.passes,
            reason: node?.reason,
            buffers: owner.bytes().buffers,
          })
        }
      }
    } finally {
      graph.controls.close()
    }
    return { api: owner.gpu.api, results, problems }
  })
